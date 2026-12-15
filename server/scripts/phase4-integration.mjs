import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { access, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { createServer as createViteServer } from 'vite'

const loopback = '127.0.0.1'
const databaseName = 'expenseiq_phase4_integration'
const clientRoot = fileURLToPath(new URL('../../client/', import.meta.url))
const serverEntry = fileURLToPath(new URL('../src/server.js', import.meta.url))
const cacheRoot = fileURLToPath(new URL('../../node_modules/.cache/', import.meta.url))

async function waitFor(label, probe) {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    const result = await probe()
    if (result) return result
    await delay(100)
  }
  throw new Error(`Timed out waiting for ${label}.`)
}

async function availablePort() {
  const listener = createServer()
  listener.listen(0, loopback)
  await once(listener, 'listening')
  const { port } = listener.address()
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()))
  return port
}

function launch(executable, args, options) {
  const child = spawn(executable, args, { windowsHide: true, stdio: 'ignore', ...options })
  let failure
  let exited = false
  const closed = new Promise((resolve) => {
    child.once('error', (error) => { failure = error })
    child.once('close', () => {
      exited = true
      resolve()
    })
  })
  return {
    check(label) {
      if (failure) throw new Error(`${label} could not start (${failure.code}).`)
      if (exited) throw new Error(`${label} exited early (${child.exitCode ?? child.signalCode}).`)
    },
    async stop() {
      if (!exited) child.kill()
      await closed
    },
  }
}

async function findBrowser() {
  const candidates = process.platform === 'win32'
    ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).flatMap((root) => [
      join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    ])
    : ['/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']

  for (const path of [process.env.EXPENSEIQ_TEST_BROWSER, ...candidates].filter(Boolean)) {
    if (await access(path).then(() => true, () => false)) return path
  }
  throw new Error('Install Chrome/Chromium/Edge or set EXPENSEIQ_TEST_BROWSER to its executable path.')
}

async function connectBrowser(browser, profilePath, clientOrigin) {
  const port = await waitFor('the isolated browser', async () => {
    browser.check('Browser')
    const file = await readFile(join(profilePath, 'DevToolsActivePort'), 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error
      return ''
    })
    return Number(file.split('\n')[0]) || null
  })
  const target = await waitFor('the application browser tab', async () => {
    browser.check('Browser')
    const targets = await fetch(`http://${loopback}:${port}/json/list`).then((response) => response.json())
    return targets.find(({ type, url }) => type === 'page' && url.startsWith(`${clientOrigin}/`))
  })
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })

  let nextId = 0
  let defaultContext
  const pending = new Map()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.method === 'Runtime.executionContextCreated' && message.params.context.auxData?.isDefault) {
      defaultContext = message.params.context.uniqueId
    }
    if (message.method === 'Runtime.executionContextsCleared'
      || (message.method === 'Runtime.executionContextDestroyed'
        && message.params.executionContextUniqueId === defaultContext)) {
      defaultContext = undefined
    }
    pending.get(message.id)?.(message)
  })

  async function command(method, params = {}) {
    const id = ++nextId
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error(`Browser command timed out (${method}).`))
      }, 30_000)
      pending.set(id, ({ result, error }) => {
        clearTimeout(timer)
        pending.delete(id)
        if (error) reject(new Error(`Browser command failed (${method}, ${error.code}): ${error.message}`))
        else resolve(result)
      })
      socket.send(JSON.stringify({ id, method, params }))
    })
  }

  await command('Runtime.enable')

  return {
    command,
    hasContext: () => Boolean(defaultContext),
    async evaluate(expression, { awaitPromise = false } = {}) {
      const { result, exceptionDetails } = await command('Runtime.evaluate', {
        expression, awaitPromise, returnByValue: true, uniqueContextId: defaultContext,
      })
      if (exceptionDetails) throw new Error(`Browser expression failed (${exceptionDetails.text}).`)
      return result.value
    },
    close: () => socket.close(),
  }
}

function browserActions(page) {
  const evaluate = (fn, ...args) => page.evaluate(`(${fn})(${args.map((arg) => JSON.stringify(arg)).join(',')})`, {
    awaitPromise: true,
  })
  return {
    evaluate,
    waitText: (expected) => waitFor(`browser text ${expected}`, async () => {
      if (!page.hasContext()) return false
      try {
        return await evaluate((text) => document.body?.innerText.includes(text), expected)
      } catch (error) {
        if (/Cannot find .*context|Execution context was destroyed/i.test(error.message)) return false
        throw error
      }
    }),
    click: (label) => evaluate((text) => {
      const control = [...document.querySelectorAll('button, a')].find((item) => item.textContent.trim() === text)
      if (!control) throw new Error('Control unavailable')
      control.click()
    }, label),
    fill: (selector, value) => evaluate((inputSelector, text) => {
      const input = document.querySelector(inputSelector)
      if (!input) throw new Error('Input unavailable')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, selector, value),
  }
}

async function verifyAuthentication(page, database, apiOrigin, jwtSecret) {
  const ui = browserActions(page)
  const email = 'owner@example.test'
  const password = 'isolated-phase4-test-password'
  const profile = async (token) => fetch(`${apiOrigin}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
  })
  const fillCredentials = async (address, secret) => {
    await ui.fill('#email', address)
    await ui.fill('#password', secret)
  }
  const signIn = async () => {
    await fillCredentials(email, password)
    await ui.click('Sign in')
    await ui.waitText('Phase Four Owner')
  }
  const assertSignedOut = async () => {
    await ui.waitText('Welcome back')
    assert.equal(await ui.evaluate(() => Boolean(sessionStorage.getItem('expenseiq_token')
      || sessionStorage.getItem('expenseiq_user'))), false, 'Session storage must be cleared')
  }

  await ui.click('Create an account')
  await ui.waitText('Create your account')
  await ui.fill('#name', 'Phase Four Owner')
  await fillCredentials('OWNER@example.test', password)
  await ui.evaluate(() => {
    document.querySelector('form').requestSubmit()
    document.querySelector('form').requestSubmit()
  })
  await ui.waitText('Phase Four Owner')
  const user = await database.collection('users').findOne({ email })
  assert.ok(user?._id, 'Browser registration must persist a normalized user')
  assert.match(user.passwordHash, /^\$2[aby]\$/)
  assert.equal(await database.collection('users').countDocuments({ email }), 1)

  const token = await ui.evaluate(() => sessionStorage.getItem('expenseiq_token'))
  assert.ok(token, 'Browser must store the issued JWT')
  const profileResponse = await profile(token)
  assert.equal(profileResponse.status, 200)
  const body = await profileResponse.json()
  assert.equal(body.success, true)
  assert.equal(body.data.user.id, String(user._id))
  assert.equal(Object.hasOwn(body.data.user, 'passwordHash'), false)
  assert.equal(Object.hasOwn(body.data.user, 'password'), false)

  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('Phase Four Owner')
  await ui.click('Log out')
  await assertSignedOut()

  await ui.click('Create an account')
  await ui.waitText('Create your account')
  await ui.fill('#name', 'Duplicate Owner')
  await fillCredentials('OWNER@example.test', password)
  await ui.click('Create account')
  await ui.waitText('A record with these values already exists.')
  assert.equal(await database.collection('users').countDocuments({ email }), 1)
  await ui.click('Sign in')
  await ui.waitText('Welcome back')
  await fillCredentials(email, 'incorrect-password')
  await ui.click('Sign in')
  await ui.waitText('Email or password is incorrect.')
  await assertSignedOut()
  await signIn()

  const expired = jwt.sign({ sub: String(user._id) }, jwtSecret, { expiresIn: -1, algorithm: 'HS256' })
  for (const badToken of [expired, 'invalid-phase4-token']) {
    assert.equal((await profile(badToken)).status, 401)
    await ui.evaluate((value) => sessionStorage.setItem('expenseiq_token', value), badToken)
    await page.command('Page.reload', { ignoreCache: true })
    await assertSignedOut()
  }

  await signIn()
  assert.equal(await ui.evaluate(async () => {
    const { api } = await import('/src/api/client.js')
    const current = sessionStorage.getItem('expenseiq_token')
    const request = api.get('/auth/me', {
      adapter: (config) => {
        sessionStorage.setItem('expenseiq_token', 'replacement-test-session')
        return Promise.reject(Object.assign(new Error('Test unauthorized response'), {
          config, response: { status: 401 },
        }))
      },
    })
    await request.catch(() => {})
    const preserved = sessionStorage.getItem('expenseiq_token') === 'replacement-test-session'
    sessionStorage.setItem('expenseiq_token', current)
    return preserved
  }), true, 'A late 401 for an old token must preserve a replacement session')
  console.log('Auth: browser registration, duplicate and bad-password messages, login, profile restore, logout, expired/invalid token cleanup, and stale 401 protection passed. MongoDB persisted one normalized owner with a bcrypt hash.')
}

async function run() {
  await mkdir(cacheRoot, { recursive: true })
  const scratch = await mkdtemp(join(cacheRoot, 'expenseiq-phase4-'))
  const profilePath = join(scratch, 'browser')
  const mongoPath = join(scratch, 'mongo')
  let mongo, api, vite, database, browser, page

  try {
    const browserExe = await findBrowser()
    const apiPort = await availablePort()
    const apiOrigin = `http://${loopback}:${apiPort}`
    const jwtSecret = randomBytes(64).toString('hex')
    await mkdir(mongoPath)
    mongo = await MongoMemoryServer.create({
      instance: { dbName: databaseName, ip: loopback, dbPath: mongoPath },
    })
    const uri = mongo.getUri(databaseName)
    vite = await createViteServer({
      root: clientRoot,
      envDir: false,
      define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(`${apiOrigin}/api`) },
      server: { host: loopback, port: 0 },
    })
    await vite.listen()
    const clientOrigin = `http://${loopback}:${vite.httpServer.address().port}`
    api = launch(process.execPath, [serverEntry], {
      cwd: scratch,
      env: {
        ...process.env,
        DOTENV_CONFIG_PATH: join(scratch, '.env'),
        HOST: loopback,
        PORT: String(apiPort),
        NODE_ENV: 'test',
        MONGODB_URI: uri,
        JWT_SECRET: jwtSecret,
        JWT_EXPIRES_IN: '1h',
        CLIENT_URL: clientOrigin,
      },
    })
    const health = await waitFor('Express health', async () => {
      api.check('Express')
      const response = await fetch(`${apiOrigin}/api/health`, {
        headers: { Origin: clientOrigin },
        signal: AbortSignal.timeout(1500),
      }).catch(() => null)
      return response?.ok && response
    })
    assert.deepEqual(await health.json(), { success: true, message: 'ExpenseIQ API is running' })
    assert.equal(health.headers.get('access-control-allow-origin'), clientOrigin)
    database = mongoose.createConnection(uri, { autoCreate: false, autoIndex: false })
    await database.asPromise()
    assert.equal(database.name, databaseName)
    assert.equal(await database.collection('users').countDocuments(), 0)
    console.log('Stack: Express health 200, expected CORS origin, isolated MongoDB connected with zero users.')

    const root = await fetch(clientOrigin, { signal: AbortSignal.timeout(10_000) })
    assert.equal(root.status, 200)
    assert.match(await root.text(), /id="root"/)
    console.log('Vite: application HTML returned HTTP 200.')

    browser = launch(browserExe, [
      '--headless', '--disable-gpu', '--disable-background-networking', '--no-first-run',
      '--no-default-browser-check', '--remote-debugging-port=0',
      `--user-data-dir=${profilePath}`, clientOrigin,
    ])
    page = await connectBrowser(browser, profilePath, clientOrigin)
    await waitFor('the React login page', async () => {
      if (!page.hasContext()) return false
      try {
        return await page.evaluate(
          "location.pathname === '/login' && document.body?.innerText.includes('Welcome back')",
        )
      } catch (error) {
        if (/Cannot find (?:context|default execution context)|Execution context was destroyed|Cannot find unique context/i.test(error.message)) return false
        throw error
      }
    })
    console.log('Browser: Vite rendered React and redirected anonymous navigation to /login.')
    await verifyAuthentication(page, database, apiOrigin, jwtSecret)
  } finally {
    page?.close()
    const stopped = await Promise.allSettled([
      browser?.stop(), vite?.close(), api?.stop(), database?.close(),
    ])
    try {
      await mongo?.stop()
    } finally {
      await rm(scratch, { recursive: true, force: true, maxRetries: 5 })
    }
    if (stopped.some(({ status }) => status === 'rejected')) {
      throw new Error('An integration process could not be stopped cleanly.')
    }
  }
}

try {
  await run()
} catch (error) {
  console.error(`Phase 4 integration failed: ${error.message}`)
  process.exitCode = 1
}
