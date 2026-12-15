import assert from 'node:assert/strict'
import test from 'node:test'
import { formatCurrency, paiseToRupees, rupeesToPaise } from '../src/utils/money.js'

test('converts rupees to integer paise without accepting fractional paise', () => {
  assert.equal(rupeesToPaise('125.5'), 12_550)
  assert.equal(rupeesToPaise('0.01'), 1)
  assert.equal(rupeesToPaise('0'), null)
  assert.equal(rupeesToPaise('1.001'), null)
  assert.equal(rupeesToPaise('1e2'), null)
})

test('accepts only values whose paise total is a safe integer', () => {
  assert.equal(rupeesToPaise('90071992547409.91'), Number.MAX_SAFE_INTEGER)
  assert.equal(rupeesToPaise('90071992547409.92'), null)
})

test('formats integer paise and rejects unsafe amounts', () => {
  assert.equal(paiseToRupees(12_550), '125.50')
  assert.equal(formatCurrency(12_550), '₹125.50')
  assert.throws(
    () => formatCurrency(Number.MAX_SAFE_INTEGER + 1),
    { name: 'RangeError', message: 'Paise amount must be a safe integer.' },
  )
})
