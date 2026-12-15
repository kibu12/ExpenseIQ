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
  let contextGeneration = 0
  const pending = new Map()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    if (message.method === 'Runtime.executionContextCreated' && message.params.context.auxData?.isDefault) {
      defaultContext = message.params.context.uniqueId
      contextGeneration += 1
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
    contextGeneration: () => contextGeneration,
    async evaluate(expression, { awaitPromise = false } = {}) {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
          const { result, exceptionDetails } = await command('Runtime.evaluate', {
            expression, awaitPromise, returnByValue: true, uniqueContextId: defaultContext,
          })
          if (exceptionDetails) {
            const detail = exceptionDetails.exception?.description || exceptionDetails.text
            throw new Error(`Browser expression failed (${detail}).`)
          }
          return result.value
        } catch (error) {
          if (!/uniqueContextId not found/i.test(error.message) || attempt === 19) throw error
          await delay(25)
        }
      }
      throw new Error('Browser execution context could not be restored.')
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
    waitText: async (expected) => {
      try {
        return await waitFor(`browser text ${expected}`, async () => {
          if (!page.hasContext()) return false
          try {
            return await evaluate((text) => document.body?.innerText.includes(text), expected)
          } catch (error) {
            if (/Cannot find .*context|Execution context was destroyed|uniqueContextId not found/i.test(error.message)) return false
            throw error
          }
        })
      } catch (error) {
        if (page.hasContext()) {
          const text = await evaluate(() => document.body?.innerText || '').catch(() => '')
          throw new Error(`${error.message} Current page text: ${text}`)
        }
        throw error
      }
    },
    click: async (label) => waitFor(`browser control ${label}`, async () => {
      if (!page.hasContext()) return false
      try {
        return await evaluate((text) => {
          const control = [...document.querySelectorAll('button, a')]
            .find((item) => item.textContent.trim() === text)
          if (!control) return false
          control.click()
          return true
        }, label)
      } catch (error) {
        if (/Cannot find .*context|Execution context was destroyed|uniqueContextId not found/i.test(error.message)) return false
        throw error
      }
    }),
    fill: (selector, value) => evaluate((inputSelector, text) => {
      const input = document.querySelector(inputSelector)
      if (!input) throw new Error('Input unavailable')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, selector, value),
    fillLabel: (labelText, value, inForm = false) => evaluate((text, nextValue, scopeForm) => {
      const labels = [...document.querySelectorAll(scopeForm ? 'form label' : 'main label')]
      const label = labels.find((item) => item.innerText.split('\n')[0].trim() === text)
      const control = label?.querySelector('input, select, textarea')
      if (!control) throw new Error(`Field unavailable: ${text}`)
      const prototype = control instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : control instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(control, nextValue)
      control.dispatchEvent(new Event('input', { bubbles: true }))
      control.dispatchEvent(new Event('change', { bubbles: true }))
    }, labelText, value, inForm),
    clickAria: async (label) => waitFor(`accessible browser control ${label}`, async () => {
      if (!page.hasContext()) return false
      try {
        return await evaluate((text) => {
          const control = [...document.querySelectorAll('button[aria-label]')]
            .find((item) => item.getAttribute('aria-label') === text)
          if (!control) return false
          control.click()
          return true
        }, label)
      } catch (error) {
        if (/Cannot find .*context|Execution context was destroyed|uniqueContextId not found/i.test(error.message)) return false
        throw error
      }
    }),
    acceptConfirmations: () => evaluate(() => { window.confirm = () => true }),
  }
}

async function apiRequest(apiOrigin, path, token, { method = 'GET', body } = {}) {
  const response = await fetch(`${apiOrigin}/api${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(5000),
  })
  return { response, data: await response.json() }
}

async function createTransactionInBrowser(ui, transaction, { checkValidation = false, doubleSubmit = false } = {}) {
  await ui.click('Add transaction')
  await waitFor('the transaction form', () => ui.evaluate(() => Boolean(document.querySelector('form label'))))
  if (checkValidation) {
    await ui.click('Save')
    await ui.waitText('Enter a transaction title.')
    await ui.fillLabel('Title', transaction.title, true)
    await ui.click('Save')
    await ui.waitText('Enter a positive amount with at most two decimal places.')
  }
  for (const [label, value] of Object.entries({
    Title: transaction.title,
    'Amount (₹)': transaction.amount,
    Type: transaction.type,
    Category: transaction.category,
    Date: transaction.date,
  })) {
    await ui.fillLabel(label, value, true)
  }
  if (doubleSubmit) {
    await ui.evaluate(() => {
      document.querySelector('form').requestSubmit()
      document.querySelector('form').requestSubmit()
    })
  } else {
    await ui.click('Save')
  }
  await ui.waitText(transaction.title)
}

async function verifyTransactions(page, database, apiOrigin, ownerId, token) {
  const ui = browserActions(page)
  const userId = new mongoose.Types.ObjectId(ownerId)
  const today = new Date().toISOString().slice(0, 10)

  await ui.click('Transactions')
  await ui.waitText('Transactions')
  await createTransactionInBrowser(ui, {
    title: 'Phase4 salary',
    amount: '1200.00',
    type: 'income',
    category: 'Salary',
    date: today,
  }, { checkValidation: true, doubleSubmit: true })
  await createTransactionInBrowser(ui, {
    title: 'Phase4 groceries',
    amount: '250.50',
    type: 'expense',
    category: 'Groceries',
    date: today,
  })

  const income = await database.collection('transactions').findOne({
    userId, title: 'Phase4 salary',
  })
  const expense = await database.collection('transactions').findOne({
    userId, title: 'Phase4 groceries',
  })
  assert.equal(income?.type, 'income')
  assert.equal(income?.amountPaise, 120_000)
  assert.equal(await database.collection('transactions').countDocuments({
    userId, title: 'Phase4 salary',
  }), 1, 'Rapid duplicate form submissions must create only one transaction')
  assert.equal(expense?.type, 'expense')
  assert.equal(expense?.category, 'groceries')
  assert.equal(expense?.amountPaise, 25_050)
  console.log('Transactions: browser-created income and expense persisted to the isolated MongoDB database.')

  await ui.clickAria('Edit Phase4 groceries')
  await ui.fillLabel('Amount (₹)', '350.75', true)
  await ui.click('Save')
  await ui.waitText('₹350.75')
  const edited = await waitFor('the edited MongoDB transaction', () =>
    database.collection('transactions').findOne({ _id: expense._id, userId }))
  assert.equal(edited.amountPaise, 35_075)
  assert.equal(edited.title, 'Phase4 groceries')

  await ui.fillLabel('Type', 'expense')
  await ui.fillLabel('Category', 'groceries')
  await waitFor('the filtered transaction row', () =>
    ui.evaluate(() => document.querySelectorAll('main .divide-y > div').length === 1))
  const filtered = await ui.evaluate(() => document.querySelector('main .divide-y')?.innerText || '')
  assert.match(filtered, /Phase4 groceries/)
  assert.doesNotMatch(filtered, /Phase4 salary/)
  console.log('Transactions: amount edit persisted; combined type/category filters returned only the matching expense.')

  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('Phase4 salary')
  await ui.fillLabel('Type', 'expense')
  await ui.fillLabel('Category', 'groceries')
  await waitFor('the persisted filtered transaction', () =>
    ui.evaluate(() => document.querySelectorAll('main .divide-y > div').length === 1))
  assert.match(await ui.evaluate(() => document.querySelector('main .divide-y')?.innerText || ''), /₹350.75/)

  await ui.acceptConfirmations()
  await ui.clickAria('Delete Phase4 groceries')
  await ui.click('Delete transaction')
  await ui.waitText('No transactions match these filters')
  assert.equal(await database.collection('transactions').findOne({ _id: expense._id, userId }), null)
  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('Phase4 salary')
  assert.doesNotMatch(await ui.evaluate(() => document.querySelector('main')?.innerText || ''), /Phase4 groceries/)
  assert.ok(await database.collection('transactions').findOne({ _id: income._id, userId }))
  console.log('Transactions: delete persisted; reload retained income and confirmed the deleted expense stays absent.')

  for (let index = 1; index <= 20; index += 1) {
    const { response } = await apiRequest(apiOrigin, '/transactions', token, {
      method: 'POST',
      body: {
        title: `Phase4 pagination ${index}`,
        amountPaise: 100 + index,
        type: index % 2 ? 'expense' : 'income',
        category: 'pagination',
        transactionDate: new Date(Date.now() + index * 1000).toISOString(),
      },
    })
    assert.equal(response.status, 201)
  }
  await ui.fillLabel('Type', '')
  await ui.fillLabel('Category', '')
  await ui.waitText('21 records')
  await ui.click('Next')
  await ui.waitText('Page 2 of 2')
  assert.equal(await ui.evaluate(() => document.querySelectorAll('main .divide-y > div').length), 1)
  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('21 records')
  assert.ok(await database.collection('transactions').findOne({
    userId, title: 'Phase4 pagination 20',
  }))
  console.log('Transactions: pagination displayed 21 persisted records across two pages; reload retained the records.')
}

async function verifyBudgets(page, database, ownerId) {
  const ui = browserActions(page)
  const userId = new mongoose.Types.ObjectId(ownerId)
  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()

  await ui.click('Budgets')
  await ui.waitText('Budgets')
  await ui.click('Add budget')
  await ui.click('Save')
  await ui.waitText('Enter a category.')
  await ui.fillLabel('Category', 'Groceries', true)
  await ui.fillLabel('Monthly limit (₹)', '500.00', true)
  await ui.click('Save')
  await ui.waitText('Limit ₹500.00')

  const budget = await waitFor('the MongoDB budget', () =>
    database.collection('budgets').findOne({ userId, category: 'groceries', month, year }))
  assert.equal(budget.limitPaise, 50_000)

  await ui.click('Add budget')
  await ui.fillLabel('Category', 'Groceries', true)
  await ui.fillLabel('Monthly limit (₹)', '700.00', true)
  await ui.click('Save')
  await ui.waitText('A budget already exists for this category and month.')
  assert.equal(await database.collection('budgets').countDocuments({
    userId, category: 'groceries', month, year,
  }), 1)

  await ui.clickAria('Edit groceries budget')
  await ui.fillLabel('Monthly limit (₹)', '600.00', true)
  await ui.click('Save')
  await ui.waitText('Limit ₹600.00')
  const updated = await database.collection('budgets').findOne({ _id: budget._id, userId })
  assert.equal(updated.limitPaise, 60_000)

  const overflowExpenseIds = ['Phase5 budget overflow one', 'Phase5 budget overflow two']
  await database.collection('transactions').insertMany([
    {
      userId, title: overflowExpenseIds[0], amountPaise: Number.MAX_SAFE_INTEGER,
      type: 'expense', category: 'groceries', transactionDate: now, createdAt: now, updatedAt: now,
    },
    {
      userId, title: overflowExpenseIds[1], amountPaise: 1,
      type: 'expense', category: 'groceries', transactionDate: now, createdAt: now, updatedAt: now,
    },
  ])
  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('Budget totals exceed the safe integer range and cannot be displayed.')
  const overflowText = await ui.evaluate(() => document.querySelector('main')?.innerText || '')
  assert.doesNotMatch(overflowText, /Actual\s+₹0\.00/)
  await database.collection('transactions').deleteMany({ userId, title: { $in: overflowExpenseIds } })
  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('Limit ₹600.00')

  await ui.acceptConfirmations()
  await ui.clickAria('Delete groceries budget')
  await ui.click('Delete budget')
  await ui.waitText('No budgets for')
  assert.equal(await database.collection('budgets').findOne({ _id: budget._id, userId }), null)
  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('No budgets for')
  assert.equal(await database.collection('budgets').countDocuments({ userId, month, year }), 0)
  console.log('Budgets: monthly budget create/update/delete persisted; duplicate category/month was rejected; reload showed the database state.')
}

async function verifyDashboard(page, database, apiOrigin, ownerId, token) {
  const ui = browserActions(page)
  const userId = new mongoose.Types.ObjectId(ownerId)
  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()

  await database.collection('transactions').deleteMany({ userId })
  await database.collection('budgets').deleteMany({ userId })
  const fixtures = [
    { title: 'Phase4 dashboard income', amountPaise: 150_000, type: 'income', category: 'salary' },
    { title: 'Phase4 dashboard food', amountPaise: 40_000, type: 'expense', category: 'food' },
    { title: 'Phase4 dashboard transport', amountPaise: 10_000, type: 'expense', category: 'transport' },
    { title: 'Phase4 dashboard reserved category', amountPaise: 1, type: 'expense', category: 'constructor' },
  ]
  for (const fixture of fixtures) {
    const { response } = await apiRequest(apiOrigin, '/transactions', token, {
      method: 'POST',
      body: { ...fixture, transactionDate: now.toISOString() },
    })
    assert.equal(response.status, 201)
  }
  const budgetResponse = await apiRequest(apiOrigin, '/budgets', token, {
    method: 'POST',
    body: { category: 'food', limitPaise: 100_000, month, year },
  })
  assert.equal(budgetResponse.response.status, 201)
  for (const fixture of fixtures) {
    assert.ok(await database.collection('transactions').findOne({ userId, title: fixture.title }))
  }
  assert.ok(await database.collection('budgets').findOne({
    userId, category: 'food', month, year, limitPaise: 100_000,
  }))

  const verifyVisibleDashboard = async (label) => {
    await waitFor(`${label} dashboard summary`, async () => {
      if (!page.hasContext()) return false
      try {
        return await ui.evaluate(() => {
          const content = document.querySelector('main')?.innerText || ''
          return /Income\s+₹1,500\.00/.test(content)
            && /Expenses\s+₹500\.01/.test(content)
            && /Net balance\s+₹999\.99/.test(content)
        })
      } catch (error) {
        if (/Cannot find .*context|Execution context was destroyed|uniqueContextId not found/i.test(error.message)) return false
        throw error
      }
    })
    const content = await ui.evaluate(() => document.querySelector('main')?.innerText || '')
    assert.match(content, /Income\s+₹1,500\.00/, `${label} dashboard income`)
    assert.match(content, /Expenses\s+₹500\.01/)
    assert.match(content, /Net balance\s+₹999\.99/)
    assert.match(content, /Budget utilisation\s+40%/)
    const categoryBreakdown = await ui.evaluate(() =>
      document.querySelector('[aria-label="Category spending breakdown"]')?.textContent || '')
    assert.match(categoryBreakdown, /food: ₹400\.00/)
    assert.match(categoryBreakdown, /transport: ₹100\.00/)
    assert.match(categoryBreakdown, /constructor: ₹0\.01/)
    assert.match(content, /₹400\.00 \/ ₹1,000\.00/)
  }

  await ui.click('Dashboard')
  await verifyVisibleDashboard('initial')
  const previousContext = page.contextGeneration()
  await page.command('Page.reload', { ignoreCache: true })
  await waitFor('reloaded dashboard execution context', () =>
    page.hasContext() && page.contextGeneration() > previousContext)
  await verifyVisibleDashboard('reloaded')
  for (const width of [375, 768, 1280]) {
    await page.command('Emulation.setDeviceMetricsOverride', {
      width, height: 900, deviceScaleFactor: 1, mobile: width === 375,
    })
    await waitFor(`dashboard chart resize at ${width}px`, async () => {
      if (!page.hasContext()) return false
      return ui.evaluate((expectedWidth) => {
        const chart = document.querySelector('.recharts-wrapper')
        return chart && chart.getBoundingClientRect().width > 0
          && chart.getBoundingClientRect().width <= expectedWidth
      }, width)
    })
    const dimensions = await ui.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      overflowers: [...document.querySelectorAll('body *')]
        .map((element) => {
          const rect = element.getBoundingClientRect()
          return {
            tag: element.tagName,
            className: typeof element.className === 'string' ? element.className : '',
            text: element.textContent.trim().slice(0, 40),
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
          }
        })
        .filter((element) => element.width > 0 && (element.left < 0 || element.right > document.documentElement.clientWidth + 1))
        .slice(0, 8),
    }))
    assert.ok(
      dimensions.document <= dimensions.viewport,
      `Dashboard overflows horizontally at ${width}px (${dimensions.document}px document): ${JSON.stringify(dimensions.overflowers)}`,
    )
  }
  await page.command('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 900, deviceScaleFactor: 1, mobile: false,
  })
  console.log('Dashboard: persisted fixtures produced income ₹1,500.00, expenses ₹500.01, net ₹999.99, food ₹400.00, transport ₹100.00, constructor ₹0.01, and 40% food-budget utilisation before and after reload.')
  console.log('Responsive layout: dashboard showed no horizontal overflow at 375px, 768px, or 1280px.')

  await database.collection('budgets').updateOne(
    { userId, category: 'food', month, year },
    { $set: { limitPaise: Number.MAX_SAFE_INTEGER } },
  )
  await database.collection('budgets').insertOne({
    userId, category: 'transport', limitPaise: 1, month, year,
    createdAt: now, updatedAt: now,
  })
  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('Dashboard totals exceed the safe integer range and cannot be displayed.')
  const overflowContent = await ui.evaluate(() => document.querySelector('main')?.innerText || '')
  assert.doesNotMatch(overflowContent, /Net balance|Budget utilisation|₹1,500\.00/)

  await database.collection('budgets').updateOne(
    { userId, category: 'food', month, year },
    { $set: { limitPaise: 100_000 } },
  )
  await database.collection('budgets').deleteOne({ userId, category: 'transport', month, year })
  await database.collection('transactions').insertMany([
    {
      userId, title: 'Phase4 dashboard overflow one', amountPaise: Number.MAX_SAFE_INTEGER,
      type: 'expense', category: 'unbudgeted', transactionDate: now, createdAt: now, updatedAt: now,
    },
    {
      userId, title: 'Phase4 dashboard overflow two', amountPaise: 1,
      type: 'expense', category: 'unbudgeted', transactionDate: now, createdAt: now, updatedAt: now,
    },
  ])
  await page.command('Page.reload', { ignoreCache: true })
  await ui.waitText('Dashboard totals exceed the safe integer range and cannot be displayed.')
  const summaryOverflowContent = await ui.evaluate(() => document.querySelector('main')?.innerText || '')
  assert.doesNotMatch(summaryOverflowContent, /Net balance|Budget utilisation|₹1,500\.00/)

  await ui.click('Transactions')
  await ui.waitText('Transactions')
  await ui.evaluate(async () => {
    const { api } = await import('/src/api/client.js')
    window.__expenseIqOriginalAdapter = api.defaults.adapter
    api.defaults.adapter = (config) =>
      Promise.reject(Object.assign(new Error('Simulated network failure'), { config }))
  })
  await ui.click('Dashboard')
  await ui.waitText('Unable to load dashboard data.')
  const failureContent = await ui.evaluate(() => document.querySelector('main')?.innerText || '')
  assert.doesNotMatch(failureContent, /Net balance|Budget utilisation|₹1,500\.00/)
  await ui.evaluate(async () => {
    const { api } = await import('/src/api/client.js')
    api.defaults.adapter = window.__expenseIqOriginalAdapter
    delete window.__expenseIqOriginalAdapter
  })
  console.log('Dashboard: allocation and overall expense overflows withheld all totals; simulated API failure showed an error without stale financial summaries.')
}

async function verifyMobileNavigation(page) {
  const ui = browserActions(page)
  await page.command('Emulation.setDeviceMetricsOverride', {
    width: 375, height: 812, deviceScaleFactor: 1, mobile: true,
  })
  await ui.clickAria('Open menu')
  assert.equal(await ui.evaluate(() => Boolean(document.querySelector('[aria-label="Mobile navigation"]'))), true)
  for (const [label, expectedText] of [['Transactions', 'Transactions'], ['Budgets', 'Budgets']]) {
    await ui.evaluate((route) => {
      const menu = document.querySelector('[aria-label="Mobile navigation"]')
      const link = [...menu.querySelectorAll('a')].find((item) => item.textContent.trim() === route)
      if (!link) throw new Error(`Mobile navigation link unavailable: ${route}`)
      link.click()
    }, label)
    await ui.waitText(expectedText)
    const dimensions = await ui.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
    }))
    assert.ok(dimensions.document <= dimensions.viewport, `${label} overflows horizontally on mobile.`)
    if (expectedText === 'Transactions') await ui.clickAria('Open menu')
  }
  console.log('Responsive navigation: mobile menu navigated to Transactions and Budgets without horizontal overflow.')
}

async function verifyAuthorisation(database, apiOrigin, ownerId, ownerToken) {
  const password = 'isolated-phase4-secondary-password'
  const registration = await fetch(`${apiOrigin}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Phase Four Secondary',
      email: 'secondary@example.test',
      password,
    }),
    signal: AbortSignal.timeout(5000),
  })
  assert.equal(registration.status, 201)
  const { data: secondaryAuth } = await registration.json()
  const secondary = await database.collection('users').findOne({ email: 'secondary@example.test' })
  assert.ok(secondary?._id)
  assert.notEqual(String(secondary._id), ownerId)

  const transactionResponse = await apiRequest(apiOrigin, '/transactions', secondaryAuth.token, {
    method: 'POST',
    body: {
      title: 'Private secondary transaction',
      amountPaise: 12_345,
      type: 'expense',
      category: 'private',
      transactionDate: new Date().toISOString(),
    },
  })
  assert.equal(transactionResponse.response.status, 201)
  const secondaryTransaction = transactionResponse.data.data.transaction
  const budgetResponse = await apiRequest(apiOrigin, '/budgets', secondaryAuth.token, {
    method: 'POST',
    body: {
      category: 'private',
      limitPaise: 45_678,
      month: new Date().getMonth() + 1,
      year: new Date().getFullYear(),
    },
  })
  assert.equal(budgetResponse.response.status, 201)
  const secondaryBudget = budgetResponse.data.data.budget

  for (const [path, patch] of [
    [`/transactions/${secondaryTransaction._id}`, { title: 'Hijacked transaction' }],
    [`/budgets/${secondaryBudget._id}`, { limitPaise: 1 }],
  ]) {
    const read = await apiRequest(apiOrigin, path, ownerToken)
    const update = await apiRequest(apiOrigin, path, ownerToken, { method: 'PATCH', body: patch })
    const remove = await apiRequest(apiOrigin, path, ownerToken, { method: 'DELETE' })
    assert.equal(read.response.status, 404)
    assert.equal(update.response.status, 404)
    assert.equal(remove.response.status, 404)
  }

  const storedTransaction = await database.collection('transactions').findOne({
    _id: new mongoose.Types.ObjectId(secondaryTransaction._id),
  })
  const storedBudget = await database.collection('budgets').findOne({
    _id: new mongoose.Types.ObjectId(secondaryBudget._id),
  })
  assert.equal(String(storedTransaction.userId), String(secondary._id))
  assert.equal(storedTransaction.title, 'Private secondary transaction')
  assert.equal(storedBudget.limitPaise, 45_678)
  assert.equal(String(storedBudget.userId), String(secondary._id))

  const ownerTransactions = await apiRequest(apiOrigin, '/transactions?category=private', ownerToken)
  const ownerBudgets = await apiRequest(apiOrigin, `/budgets?month=${new Date().getMonth() + 1}&year=${new Date().getFullYear()}`, ownerToken)
  assert.equal(ownerTransactions.response.status, 200)
  assert.equal(ownerTransactions.data.data.transactions.some((item) => item._id === secondaryTransaction._id), false)
  assert.equal(ownerBudgets.response.status, 200)
  assert.equal(ownerBudgets.data.data.budgets.some((item) => item._id === secondaryBudget._id), false)
  console.log('Authorisation: two users were isolated; User A received 404 for User B transaction/budget read, update, and delete attempts; B records remained unchanged and absent from A lists.')
}

async function verifyAuthRateLimiting(database, apiOrigin) {
  let blocked
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const response = await fetch(`${apiOrigin}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@example.test', password: 'wrong-password' }),
      signal: AbortSignal.timeout(5000),
    })
    const data = await response.json()
    if (response.status === 429) {
      blocked = data
      break
    }
    assert.equal(response.status, 401)
  }
  assert.equal(blocked?.error?.code, 'RATE_LIMITED')

  let registrationBlocked
  for (let attempt = 0; attempt < 7; attempt += 1) {
    const response = await fetch(`${apiOrigin}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'registration-throttle@example.test' }),
      signal: AbortSignal.timeout(5000),
    })
    const data = await response.json()
    if (response.status === 429) {
      registrationBlocked = data
      break
    }
    assert.equal(response.status, 400)
  }
  assert.equal(registrationBlocked?.error?.code, 'RATE_LIMITED')
  assert.equal(await database.collection('users').countDocuments({
    email: 'registration-throttle@example.test',
  }), 0)
  console.log('Authentication throttling: repeated normalized-account login failures and registration requests were limited with HTTP 429.')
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
    await ui.waitText('Dashboard')
  }
  const assertSignedOut = async () => {
    await ui.waitText('Welcome back')
    assert.equal(await ui.evaluate(() => Boolean(sessionStorage.getItem('expenseiq_token')
      || sessionStorage.getItem('expenseiq_user'))), false, 'Session storage must be cleared')
  }

  await ui.click('Create an account')
  await ui.waitText('Create your account')
  await ui.click('Create account')
  await ui.waitText('Name must be at least 2 characters.')
  assert.equal(await database.collection('users').countDocuments(), 0)
  await ui.fill('#name', 'Phase Four Owner')
  await fillCredentials('OWNER@example.test', password)
  await ui.evaluate(() => {
    document.querySelector('form').requestSubmit()
    document.querySelector('form').requestSubmit()
  })
  await ui.waitText('Dashboard')
  await ui.waitText('No transactions this month')
  const emptyDashboard = await ui.evaluate(() => document.querySelector('main')?.innerText || '')
  assert.match(emptyDashboard, /Income\s+₹0\.00/)
  assert.match(emptyDashboard, /Expenses\s+₹0\.00/)
  assert.match(emptyDashboard, /Net balance\s+₹0\.00/)
  assert.match(emptyDashboard, /Budget utilisation\s+No budget/)
  assert.match(emptyDashboard, /No budgets this month/)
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
  await ui.waitText('Dashboard')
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
  console.log('Auth/dashboard empty state: registration, duplicate and bad-password messages, login, profile restore, logout, expired/invalid token cleanup, stale 401 protection, and zero-value dashboard state passed. MongoDB persisted one normalized owner with a bcrypt hash.')
  return { ownerId: String(user._id), token }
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
    await page.command('Emulation.setDeviceMetricsOverride', {
      width: 1280, height: 900, deviceScaleFactor: 1, mobile: false,
    })
    await waitFor('the React login page', async () => {
      if (!page.hasContext()) return false
      try {
        return await page.evaluate(
          "location.pathname === '/login' && document.body?.innerText.includes('Welcome back')",
        )
      } catch (error) {
        if (/Cannot find (?:context|default execution context)|Execution context was destroyed|Cannot find unique context|uniqueContextId not found/i.test(error.message)) return false
        throw error
      }
    })
    console.log('Browser: Vite rendered React and redirected anonymous navigation to /login.')
    const owner = await verifyAuthentication(page, database, apiOrigin, jwtSecret)
    await verifyTransactions(page, database, apiOrigin, owner.ownerId, owner.token)
    await verifyBudgets(page, database, owner.ownerId)
    await verifyDashboard(page, database, apiOrigin, owner.ownerId, owner.token)
    await verifyMobileNavigation(page)
    await verifyAuthorisation(database, apiOrigin, owner.ownerId, owner.token)
    await verifyAuthRateLimiting(database, apiOrigin)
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
