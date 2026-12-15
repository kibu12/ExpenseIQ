import assert from 'node:assert/strict'
import test from 'node:test'
import { addSafePaise, calculateBudgetUtilisation } from '../src/utils/budget.js'

const zeroUtilisation = { totalAllocatedPaise: 0, actualPaise: 0, percentage: 0 }

test('totals allocations and counts only expenses in budgeted categories', () => {
  const budgets = [
    { category: ' Food ', limitPaise: 12_000 },
    { category: 'Travel', limitPaise: 8_000 },
  ]
  const expenses = [
    { type: 'expense', category: 'FOOD', amountPaise: 3_000 },
    { type: 'expense', category: ' travel ', amountPaise: 2_000 },
    { type: 'expense', category: 'Entertainment', amountPaise: 7_000 },
    { type: 'income', category: 'Food', amountPaise: 4_000 },
    { type: 'expense', amountPaise: 1_000 },
  ]

  assert.deepEqual(calculateBudgetUtilisation(expenses, budgets), {
    totalAllocatedPaise: 20_000,
    actualPaise: 5_000,
    percentage: 25,
  })
})

test('returns zero when inputs are absent or no budgets are configured', () => {
  const budgets = [{ category: 'Food', limitPaise: 10_000 }]
  const expenses = [{ type: 'expense', category: 'Food', amountPaise: 2_500 }]

  assert.deepEqual(calculateBudgetUtilisation(undefined, budgets), zeroUtilisation)
  assert.deepEqual(calculateBudgetUtilisation(expenses, null), zeroUtilisation)
  assert.deepEqual(calculateBudgetUtilisation(expenses, []), zeroUtilisation)
})

test('preserves the allocation when there are no expenses', () => {
  const budgets = [{ category: 'Food', limitPaise: 10_000 }]

  assert.deepEqual(calculateBudgetUtilisation([], budgets), {
    totalAllocatedPaise: 10_000,
    actualPaise: 0,
    percentage: 0,
  })
})

test('ignores amounts that are not positive safe integers', () => {
  const invalidAmounts = [0, -1, 0.5, '1', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]
  const invalidBudgets = invalidAmounts.map((limitPaise) => ({ category: 'Food', limitPaise }))
  const invalidExpenses = invalidAmounts.map((amountPaise) => ({
    type: 'expense', category: 'Food', amountPaise,
  }))
  const expenses = [...invalidExpenses, { type: 'expense', category: 'Food', amountPaise: 2_500 }]
  const budgets = [...invalidBudgets, { category: 'Food', limitPaise: 10_000 }]

  assert.deepEqual(calculateBudgetUtilisation(expenses, budgets), {
    totalAllocatedPaise: 10_000,
    actualPaise: 2_500,
    percentage: 25,
  })
  assert.deepEqual(calculateBudgetUtilisation(expenses, invalidBudgets), zeroUtilisation)
})

test('reports fractional utilisation above 100 percent', () => {
  const budgets = [{ category: 'Food', limitPaise: 10_000 }]
  const expenses = [{ type: 'expense', category: 'Food', amountPaise: 11_250 }]

  assert.deepEqual(calculateBudgetUtilisation(expenses, budgets), {
    totalAllocatedPaise: 10_000,
    actualPaise: 11_250,
    percentage: 112.5,
  })
})

test('fails explicitly when allocations overflow, including later valid entries', () => {
  const budgets = [
    { category: 'Food', limitPaise: Number.MAX_SAFE_INTEGER },
    { category: 'Travel', limitPaise: 1 },
    { category: 'Travel', limitPaise: 1 },
  ]

  assert.throws(
    () => calculateBudgetUtilisation([], budgets),
    { name: 'RangeError', message: 'Financial totals exceed the safe integer range.' },
  )
})

test('fails explicitly when actual spending overflows, including later valid entries', () => {
  const budgets = [{ category: 'Food', limitPaise: Number.MAX_SAFE_INTEGER }]
  const expenses = [
    { type: 'expense', category: 'Food', amountPaise: Number.MAX_SAFE_INTEGER },
    { type: 'expense', category: 'Food', amountPaise: 1 },
    { type: 'expense', category: 'Food', amountPaise: 1 },
  ]

  assert.throws(
    () => calculateBudgetUtilisation(expenses, budgets),
    { name: 'RangeError', message: 'Financial totals exceed the safe integer range.' },
  )
})

test('checked paise addition accepts the safe boundary and rejects overflow', () => {
  assert.equal([Number.MAX_SAFE_INTEGER].reduce(addSafePaise, 0), Number.MAX_SAFE_INTEGER)
  assert.throws(
    () => [Number.MAX_SAFE_INTEGER, 1, 1].reduce(addSafePaise, 0),
    { name: 'RangeError', message: 'Financial totals exceed the safe integer range.' },
  )
})
