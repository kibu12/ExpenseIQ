import 'dotenv/config'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import express from 'express'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import jwt from 'jsonwebtoken'
import { createServer } from 'node:net'
import { after, afterEach, before, test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { MongoMemoryServer } from 'mongodb-memory-server'
import request from 'supertest'
import { createAuthRateLimiters } from '../src/middleware/auth-rate-limit.middleware.js'

process.env.JWT_SECRET = randomBytes(64).toString('hex')
process.env.JWT_EXPIRES_IN = '1h'
process.env.CLIENT_URL = 'http://localhost:5173'

const [{ default: app }, database, userModel, transactionModel, budgetModel, envConfig] =
  await Promise.all([
    import('../src/app.js'),
    import('../src/config/db.js'),
    import('../src/models/User.js'),
    import('../src/models/Transaction.js'),
    import('../src/models/Budget.js'),
    import('../src/config/env.js'),
  ])
const { connectDB, disconnectDB } = database
const { default: User } = userModel
const { default: Transaction } = transactionModel
const { default: Budget } = budgetModel
const { validateEnvironment } = envConfig

let mongo

async function registerUser(overrides = {}) {
  const response = await request(app).post('/api/auth/register').send({
    name: 'Test User',
    email: 'person@example.test',
    password: 'a-safe-test-password',
    ...overrides,
  })
  return response
}

async function createAuthenticatedUser(email) {
  const response = await registerUser({ email })
  assert.equal(response.status, 201)
  return response.body.data
}

function auth(token) {
  return { Authorization: `Bearer ${token}` }
}

async function getAvailablePort() {
  const listener = createServer()
  await new Promise((resolve, reject) => {
    listener.once('error', reject)
    listener.listen(0, '127.0.0.1', resolve)
  })
  const { port } = listener.address()
  await new Promise((resolve, reject) => listener.close((error) => (error ? reject(error) : resolve())))
  return port
}

before(async () => {
  mongo = await MongoMemoryServer.create({
    instance: { dbName: 'expenseiq_phase2_test' },
  })
  await connectDB(mongo.getUri())
  await Promise.all([User.init(), Transaction.init(), Budget.init()])
})

afterEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Transaction.deleteMany({}),
    Budget.deleteMany({}),
  ])
})

after(async () => {
  await disconnectDB()
  await mongo?.stop()
})

test('server connects to MongoDB before listening and serves health', async () => {
  const port = await getAvailablePort()
  const serverDirectory = fileURLToPath(new URL('..', import.meta.url))
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      MONGODB_URI: mongo.getUri('expenseiq_server_boot_test'),
      JWT_SECRET: process.env.JWT_SECRET,
      JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
      CLIENT_URL: process.env.CLIENT_URL,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const output = []
  child.stdout.on('data', (chunk) => output.push(chunk.toString()))
  child.stderr.on('data', (chunk) => output.push(chunk.toString()))
  const exited = once(child, 'exit').then(([code, signal]) => ({ code, signal }))

  try {
    const deadline = Date.now() + 15000
    let response
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`Server exited before listening: ${output.join('')}`)
      }
      try {
        response = await fetch(`http://127.0.0.1:${port}/api/health`)
        if (response.status === 200) break
      } catch {
        await delay(100)
      }
    }

    assert.equal(response?.status, 200, output.join(''))
    assert.deepEqual(await response.json(), {
      success: true,
      message: 'ExpenseIQ API is running',
    })
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM')
      const shutdown = await Promise.race([
        exited,
        delay(5000).then(() => null),
      ])
      if (shutdown === null && child.exitCode === null) {
        child.kill('SIGKILL')
        await exited
      }
    }
  }
})

test('server fails closed when MongoDB is unavailable', async () => {
  const port = await getAvailablePort()
  const serverDirectory = fileURLToPath(new URL('..', import.meta.url))
  const uri = 'mongodb://127.0.0.1:1/expenseiq_unavailable_test'
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      MONGODB_URI: uri,
      JWT_SECRET: process.env.JWT_SECRET,
      JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
      CLIENT_URL: process.env.CLIENT_URL,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const output = []
  child.stdout.on('data', (chunk) => output.push(chunk.toString()))
  child.stderr.on('data', (chunk) => output.push(chunk.toString()))
  const exited = once(child, 'exit')
  const result = await Promise.race([exited, delay(15_000).then(() => null)])

  if (result === null) {
    child.kill('SIGKILL')
    await exited
    assert.fail('Server did not exit after MongoDB connection failure.')
  }

  assert.equal(result[0], 1)
  assert.match(output.join(''), /MongoDB connection or index initialization failed/)
  assert.equal(output.join('').includes(uri), false)
})

test('server rejects an unsafe JWT secret before accepting requests', async () => {
  const port = await getAvailablePort()
  const serverDirectory = fileURLToPath(new URL('..', import.meta.url))
  const unsafeSecret = 'replace_with_a_generated_secret_at_least_32_bytes'
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      MONGODB_URI: mongo.getUri('expenseiq_invalid_config_test'),
      JWT_SECRET: unsafeSecret,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const output = []
  child.stdout.on('data', (chunk) => output.push(chunk.toString()))
  child.stderr.on('data', (chunk) => output.push(chunk.toString()))
  const [exitCode] = await once(child, 'exit')
  const logs = output.join('')

  assert.equal(exitCode, 1)
  assert.match(logs, /JWT_SECRET must be a non-placeholder value/)
  assert.equal(logs.includes(unsafeSecret), false)
})

test('environment validation rejects missing or unsafe JWT secrets', () => {
  const base = {
    PORT: '5000',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/expenseiq_test',
    CLIENT_URL: 'http://localhost:5173',
    JWT_EXPIRES_IN: '1d',
  }

  assert.throws(() => validateEnvironment(base), /JWT_SECRET/)
  assert.throws(
    () => validateEnvironment({ ...base, JWT_SECRET: 'replace_with_a_generated_secret_at_least_32_bytes' }),
    /JWT_SECRET/,
  )
  assert.equal(
    validateEnvironment({
      ...base,
      JWT_SECRET: 'a-distinct-test-signing-key-that-is-at-least-32-bytes',
    }).port,
    5000,
  )
})

test('health keeps the Phase 1 response and configured security headers', async () => {
  const response = await request(app)
    .get('/api/health')
    .set('Origin', process.env.CLIENT_URL)

  assert.equal(response.status, 200)
  assert.deepEqual(response.body, {
    success: true,
    message: 'ExpenseIQ API is running',
  })
  assert.equal(response.headers['access-control-allow-origin'], process.env.CLIENT_URL)
  assert.equal(response.headers['x-content-type-options'], 'nosniff')
})

test('registration normalizes email, stores a hash, and returns a safe user', async () => {
  const response = await registerUser({ email: '  PERSON@EXAMPLE.TEST  ' })

  assert.equal(response.status, 201)
  assert.equal(response.body.success, true)
  assert.equal(response.body.data.user.email, 'person@example.test')
  assert.equal(response.body.data.user.currency, 'INR')
  assert.ok(response.body.data.token)
  assert.equal('passwordHash' in response.body.data.user, false)
  assert.equal('password' in response.body.data.user, false)

  const storedUser = await User.findOne({ email: 'person@example.test' }).select('+passwordHash')
  assert.ok(storedUser.passwordHash)
  assert.notEqual(storedUser.passwordHash, 'a-safe-test-password')
  assert.equal(await bcrypt.compare('a-safe-test-password', storedUser.passwordHash), true)
  const defaultProjection = await User.findById(storedUser._id)
  assert.equal(defaultProjection.passwordHash, undefined)
})

test('duplicate registration returns conflict without exposing database details', async () => {
  assert.equal((await registerUser()).status, 201)
  const duplicate = await registerUser({ email: 'PERSON@example.test' })

  assert.equal(duplicate.status, 409)
  assert.equal(duplicate.body.success, false)
  assert.equal(duplicate.body.error.code, 'DUPLICATE_RESOURCE')
})

test('registration rejects passwords longer than bcrypt can safely process', async () => {
  const response = await registerUser({
    email: 'long-password@example.test',
    password: 'a'.repeat(73),
  })

  assert.equal(response.status, 400)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  assert.equal(await User.countDocuments(), 0)
})

test('login returns a token and invalid credentials use a generic response', async () => {
  await registerUser()
  const valid = await request(app)
    .post('/api/auth/login')
    .send({ email: 'PERSON@example.test', password: 'a-safe-test-password' })
  const invalid = await request(app)
    .post('/api/auth/login')
    .send({ email: 'person@example.test', password: 'wrong-password' })
  const unknown = await request(app)
    .post('/api/auth/login')
    .send({ email: 'unknown@example.test', password: 'wrong-password' })

  assert.equal(valid.status, 200)
  assert.ok(valid.body.data.token)
  assert.equal(invalid.status, 401)
  assert.equal(invalid.body.error.message, unknown.body.error.message)
})

test('authentication rate limits account/source attempts with a retry response', async () => {
  const accountApp = express()
  accountApp.use(express.json())
  accountApp.post(
    '/auth',
    createAuthRateLimiters({ ipLimit: 100, accountLimit: 2, windowMs: 60_000 }),
    (_req, res) => res.status(401).json({ success: false }),
  )

  const attempt = (email) => request(accountApp).post('/auth').send({ email })
  assert.equal((await attempt('OWNER@example.test')).status, 401)
  assert.equal((await attempt('owner@example.test')).status, 401)
  const accountBlocked = await attempt('owner@example.test')
  assert.equal(accountBlocked.status, 429)
  assert.equal(accountBlocked.body.error.code, 'RATE_LIMITED')
  assert.ok(Number(accountBlocked.headers['retry-after']) > 0)

  const ipApp = express()
  ipApp.use(express.json())
  ipApp.post(
    '/auth',
    createAuthRateLimiters({ ipLimit: 2, accountLimit: 100, windowMs: 60_000 }),
    (_req, res) => res.status(401).json({ success: false }),
  )
  const ipAttempt = (email) => request(ipApp).post('/auth').send({ email })
  assert.equal((await ipAttempt('first@example.test')).status, 401)
  assert.equal((await ipAttempt('second@example.test')).status, 401)
  const ipBlocked = await ipAttempt('third@example.test')
  assert.equal(ipBlocked.status, 429)
  assert.equal(ipBlocked.body.error.code, 'RATE_LIMITED')
  assert.ok(Number(ipBlocked.headers['retry-after']) > 0)
})

test('profile requires a valid unexpired token and returns the safe user', async () => {
  const { user, token } = await createAuthenticatedUser('profile@example.test')
  const profile = await request(app).get('/api/auth/me').set(auth(token))

  assert.equal(profile.status, 200)
  assert.equal(profile.body.data.user.id, user.id)
  assert.equal('passwordHash' in profile.body.data.user, false)
  assert.equal((await request(app).get('/api/auth/me')).status, 401)
  assert.equal(
    (await request(app).get('/api/auth/me').set(auth('not-a-jwt'))).status,
    401,
  )
  const expired = jwt.sign(
    { sub: user.id, exp: Math.floor(Date.now() / 1000) - 1 },
    process.env.JWT_SECRET,
  )
  assert.equal((await request(app).get('/api/auth/me').set(auth(expired))).status, 401)
  const invalidSubject = jwt.sign({ sub: 'not-an-object-id' }, process.env.JWT_SECRET)
  assert.equal(
    (await request(app).get('/api/auth/me').set(auth(invalidSubject))).status,
    401,
  )
})

test('transaction CRUD, filters, pagination, validation, and ownership are enforced', async () => {
  const owner = await createAuthenticatedUser('owner@example.test')
  const other = await createAuthenticatedUser('other@example.test')
  const create = (overrides = {}) =>
    request(app)
      .post('/api/transactions')
      .set(auth(owner.token))
      .send({
        title: 'Coffee',
        amountPaise: 12550,
        type: 'expense',
        category: 'Food',
        transactionDate: '2026-03-10T12:00:00.000Z',
        ...overrides,
      })

  const created = await create()
  assert.equal(created.status, 201)
  const transaction = created.body.data.transaction
  assert.equal(transaction.userId, owner.user.id)
  assert.equal(transaction.amountPaise, 12550)
  assert.equal(transaction.category, 'food')

  const second = await create({
    title: 'Salary',
    amountPaise: 800000,
    type: 'income',
    category: 'Work',
    transactionDate: '2026-03-12T12:00:00.000Z',
  })
  assert.equal(second.status, 201)

  const filtered = await request(app)
    .get('/api/transactions?page=1&limit=1&type=expense&category=FOOD')
    .set(auth(owner.token))
  assert.equal(filtered.status, 200)
  assert.equal(filtered.body.data.transactions.length, 1)
  assert.equal(filtered.body.data.pagination.total, 1)
  assert.equal(filtered.body.data.pagination.totalPages, 1)

  const sorted = await request(app).get('/api/transactions').set(auth(owner.token))
  assert.equal(sorted.status, 200)
  assert.equal(sorted.body.data.pagination.total, 2)
  assert.equal(sorted.body.data.transactions[0].title, 'Salary')

  const dateFiltered = await request(app)
    .get('/api/transactions?startDate=2026-03-11T00:00:00.000Z&endDate=2026-03-13T00:00:00.000Z')
    .set(auth(owner.token))
  assert.equal(dateFiltered.status, 200)
  assert.equal(dateFiltered.body.data.transactions.length, 1)
  assert.equal(dateFiltered.body.data.transactions[0].title, 'Salary')

  const reversedDates = await request(app)
    .get('/api/transactions?startDate=2026-03-20T00:00:00.000Z&endDate=2026-03-01T00:00:00.000Z')
    .set(auth(owner.token))
  assert.equal(reversedDates.status, 400)

  const read = await request(app)
    .get(`/api/transactions/${transaction._id}`)
    .set(auth(owner.token))
  assert.equal(read.status, 200)

  const hidden = await request(app)
    .get(`/api/transactions/${transaction._id}`)
    .set(auth(other.token))
  assert.equal(hidden.status, 404)
  const otherList = await request(app).get('/api/transactions').set(auth(other.token))
  assert.equal(otherList.status, 200, JSON.stringify(otherList.body))
  assert.equal(otherList.body.data.pagination.total, 0)

  const tamperedUpdate = await request(app)
    .patch(`/api/transactions/${transaction._id}`)
    .set(auth(owner.token))
    .send({ userId: other.user.id })
  assert.equal(tamperedUpdate.status, 400)

  const updated = await request(app)
    .patch(`/api/transactions/${transaction._id}`)
    .set(auth(owner.token))
    .send({ title: 'Coffee and tea', amountPaise: 13000 })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.data.transaction.title, 'Coffee and tea')
  assert.equal(updated.body.data.transaction.userId, owner.user.id)

  const deniedUpdate = await request(app)
    .patch(`/api/transactions/${transaction._id}`)
    .set(auth(other.token))
    .send({ title: 'Not mine' })
  assert.equal(deniedUpdate.status, 404)

  const deniedDelete = await request(app)
    .delete(`/api/transactions/${transaction._id}`)
    .set(auth(other.token))
  assert.equal(deniedDelete.status, 404)

  assert.equal(
    (await request(app)
      .delete(`/api/transactions/${transaction._id}`)
      .set(auth(owner.token))).status,
    200,
  )
  assert.equal(
    (await request(app)
      .get(`/api/transactions/${transaction._id}`)
      .set(auth(owner.token))).status,
    404,
  )
  assert.equal(
    (await request(app).get('/api/transactions/not-an-id').set(auth(owner.token))).status,
    400,
  )
  assert.equal(
    (await request(app)
      .get('/api/transactions?page=1000001')
      .set(auth(owner.token))).status,
    400,
  )
  assert.equal(
    (await request(app)
      .post('/api/transactions')
      .set(auth(owner.token))
      .send({ title: 'Invalid money', amountPaise: 1.5, type: 'expense', category: 'food' })).status,
    400,
  )
})

test('transaction API rejects malformed fields, queries, and unsafe amounts', async () => {
  const owner = await createAuthenticatedUser('transaction-validation@example.test')
  const valid = {
    title: 'Boundary amount',
    amountPaise: 1,
    type: 'expense',
    category: 'food',
    transactionDate: '2026-03-10T12:00:00.000Z',
  }
  const create = (overrides = {}) =>
    request(app)
      .post('/api/transactions')
      .set(auth(owner.token))
      .send({ ...valid, ...overrides })

  for (const amountPaise of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal((await create({ amountPaise })).status, 400)
  }
  assert.equal((await create({ type: 'transfer' })).status, 400)
  assert.equal((await create({ transactionDate: 'not-a-date' })).status, 400)
  assert.equal((await create({ title: '' })).status, 400)
  assert.equal((await create({ $where: 'this.type === "income"' })).status, 400)
  assert.equal(
    (await request(app)
      .get('/api/transactions?type%5B%24ne%5D=expense')
      .set(auth(owner.token))).status,
    400,
  )
  assert.equal(
    (await request(app)
      .get('/api/transactions?page=not-a-number')
      .set(auth(owner.token))).status,
    400,
  )

  const boundary = await create({ amountPaise: Number.MAX_SAFE_INTEGER })
  assert.equal(boundary.status, 201)
  assert.equal(boundary.body.data.transaction.amountPaise, Number.MAX_SAFE_INTEGER)
})

test('budgets support owned CRUD, normalized uniqueness, and validation', async () => {
  const owner = await createAuthenticatedUser('budget-owner@example.test')
  const other = await createAuthenticatedUser('budget-other@example.test')
  const create = (overrides = {}) =>
    request(app)
      .post('/api/budgets')
      .set(auth(owner.token))
      .send({ category: 'Food', limitPaise: 250000, month: 3, year: 2026, ...overrides })

  const created = await create()
  assert.equal(created.status, 201)
  const budget = created.body.data.budget
  assert.equal(budget.userId, owner.user.id)
  assert.equal(budget.category, 'food')
  assert.equal(budget.limitPaise, 250000)

  const duplicate = await create({ category: ' FOOD ' })
  assert.equal(duplicate.status, 409)
  for (const limitPaise of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal((await create({ category: 'Transport', limitPaise })).status, 400)
  }
  assert.equal((await create({ category: '' })).status, 400)
  assert.equal((await create({ year: 2101 })).status, 400)

  const listed = await request(app)
    .get('/api/budgets?month=3&year=2026')
    .set(auth(owner.token))
  assert.equal(listed.status, 200)
  assert.equal(listed.body.data.budgets.length, 1)
  const otherList = await request(app).get('/api/budgets').set(auth(other.token))
  assert.equal(otherList.status, 200)
  assert.equal(otherList.body.data.budgets.length, 0)

  assert.equal(
    (await request(app)
      .get(`/api/budgets/${budget._id}`)
      .set(auth(other.token))).status,
    404,
  )
  assert.equal(
    (await request(app)
      .patch(`/api/budgets/${budget._id}`)
      .set(auth(other.token))
      .send({ limitPaise: 1 })).status,
    404,
  )
  assert.equal(
    (await request(app)
      .delete(`/api/budgets/${budget._id}`)
      .set(auth(other.token))).status,
    404,
  )
  assert.equal(
    (await request(app)
      .patch(`/api/budgets/${budget._id}`)
      .set(auth(owner.token))
      .send({ userId: other.user.id })).status,
    400,
  )

  const updated = await request(app)
    .patch(`/api/budgets/${budget._id}`)
    .set(auth(owner.token))
    .send({ limitPaise: 300000 })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.data.budget.limitPaise, 300000)

  assert.equal((await create({ category: 'Transport', month: 13 })).status, 400)
  assert.equal((await create({ category: 'Transport', limitPaise: 0 })).status, 400)
  assert.equal(
    (await request(app).get('/api/budgets/not-an-id').set(auth(owner.token))).status,
    400,
  )
  assert.equal(
    (await request(app)
      .delete(`/api/budgets/${budget._id}`)
      .set(auth(owner.token))).status,
    200,
  )
  assert.equal(
    (await request(app)
      .get(`/api/budgets/${budget._id}`)
      .set(auth(owner.token))).status,
    404,
  )
})

test('API returns consistent errors for malformed JSON, unknown routes, and absent resources', async () => {
  const { token } = await createAuthenticatedUser('errors@example.test')
  const malformedJson = await request(app)
    .post('/api/auth/register')
    .set('Content-Type', 'application/json')
    .send('{')
  const unknownRoute = await request(app).get('/api/not-a-route')
  const absentTransaction = await request(app)
    .get('/api/transactions/000000000000000000000001')
    .set(auth(token))

  assert.equal(malformedJson.status, 400)
  assert.equal(malformedJson.body.error.code, 'INVALID_JSON')
  assert.equal(unknownRoute.status, 404)
  assert.equal(unknownRoute.body.error.code, 'NOT_FOUND')
  assert.equal(absentTransaction.status, 404)
})
