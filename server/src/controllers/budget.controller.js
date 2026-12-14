import Budget from '../models/Budget.js'
import ApiError from '../utils/ApiError.js'

export async function createBudget(req, res) {
  const budget = await Budget.create({
    ...req.validated.body,
    userId: req.user.id,
  })
  res.status(201).json({ success: true, data: { budget } })
}

export async function listBudgets(req, res) {
  const filter = { userId: req.user.id }
  if (req.validated.query.month !== undefined) filter.month = req.validated.query.month
  if (req.validated.query.year !== undefined) filter.year = req.validated.query.year

  const budgets = await Budget.find(filter).sort({ year: -1, month: -1, category: 1 }).lean()
  res.status(200).json({ success: true, data: { budgets } })
}

export async function getBudget(req, res) {
  const budget = await Budget.findOne({
    _id: req.validated.params.id,
    userId: req.user.id,
  }).lean()
  if (!budget) {
    throw new ApiError(404, 'NOT_FOUND', 'The requested budget was not found.')
  }
  res.status(200).json({ success: true, data: { budget } })
}

export async function updateBudget(req, res) {
  const budget = await Budget.findOneAndUpdate(
    { _id: req.validated.params.id, userId: req.user.id },
    { $set: req.validated.body },
    { returnDocument: 'after', runValidators: true },
  ).lean()
  if (!budget) {
    throw new ApiError(404, 'NOT_FOUND', 'The requested budget was not found.')
  }
  res.status(200).json({ success: true, data: { budget } })
}

export async function deleteBudget(req, res) {
  const budget = await Budget.findOneAndDelete({
    _id: req.validated.params.id,
    userId: req.user.id,
  }).lean()
  if (!budget) {
    throw new ApiError(404, 'NOT_FOUND', 'The requested budget was not found.')
  }
  res.status(200).json({ success: true, data: { budget } })
}
