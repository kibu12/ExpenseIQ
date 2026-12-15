export function addSafePaise(sum, amount) {
  const next = sum + amount
  if (
    !Number.isSafeInteger(sum)
    || !Number.isSafeInteger(amount)
    || !Number.isSafeInteger(next)
  ) {
    throw new RangeError('Financial totals exceed the safe integer range.')
  }
  return next
}

export function calculateBudgetUtilisation(expenses, budgets) {
  if (!Array.isArray(expenses) || !Array.isArray(budgets) || budgets.length === 0) {
    return { totalAllocatedPaise: 0, actualPaise: 0, percentage: 0 }
  }

  const budgetedCategories = new Set(
    budgets
      .map((budget) => budget.category?.trim().toLowerCase())
      .filter(Boolean),
  )
  const totalAllocatedPaise = budgets.reduce((sum, budget) => {
    if (!Number.isSafeInteger(budget.limitPaise) || budget.limitPaise <= 0) return sum
    return addSafePaise(sum, budget.limitPaise)
  }, 0)
  const actualPaise = expenses.reduce((sum, transaction) => {
    if (
      transaction.type !== 'expense'
      || !budgetedCategories.has(transaction.category?.trim().toLowerCase())
      || !Number.isSafeInteger(transaction.amountPaise)
      || transaction.amountPaise <= 0
    ) {
      return sum
    }
    return addSafePaise(sum, transaction.amountPaise)
  }, 0)

  if (!Number.isSafeInteger(totalAllocatedPaise) || totalAllocatedPaise <= 0) {
    return { totalAllocatedPaise: 0, actualPaise: 0, percentage: 0 }
  }

  const percentage = (actualPaise / totalAllocatedPaise) * 100
  return {
    totalAllocatedPaise,
    actualPaise,
    percentage: Number.isFinite(percentage) ? percentage : 0,
  }
}
