import Transaction from '../models/Transaction.js'
import ApiError from '../utils/ApiError.js'

export async function createTransaction(req, res) {
  const transaction = await Transaction.create({
    ...req.validated.body,
    userId: req.user.id,
  })
  res.status(201).json({ success: true, data: { transaction } })
}

export async function listTransactions(req, res) {
  const { page, limit, type, category, startDate, endDate } = req.validated.query
  const filter = { userId: req.user.id }
  if (type) filter.type = type
  if (category) filter.category = category
  if (startDate || endDate) {
    filter.transactionDate = {}
    if (startDate) filter.transactionDate.$gte = startDate
    if (endDate) filter.transactionDate.$lte = endDate
  }

  const [transactions, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ transactionDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Transaction.countDocuments(filter),
  ])

  res.status(200).json({
    success: true,
    data: {
      transactions,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    },
  })
}

export async function getTransaction(req, res) {
  const transaction = await Transaction.findOne({
    _id: req.validated.params.id,
    userId: req.user.id,
  }).lean()
  if (!transaction) {
    throw new ApiError(404, 'NOT_FOUND', 'The requested transaction was not found.')
  }
  res.status(200).json({ success: true, data: { transaction } })
}

export async function updateTransaction(req, res) {
  const transaction = await Transaction.findOneAndUpdate(
    { _id: req.validated.params.id, userId: req.user.id },
    { $set: req.validated.body },
    { returnDocument: 'after', runValidators: true },
  ).lean()
  if (!transaction) {
    throw new ApiError(404, 'NOT_FOUND', 'The requested transaction was not found.')
  }
  res.status(200).json({ success: true, data: { transaction } })
}

export async function deleteTransaction(req, res) {
  const transaction = await Transaction.findOneAndDelete({
    _id: req.validated.params.id,
    userId: req.user.id,
  }).lean()
  if (!transaction) {
    throw new ApiError(404, 'NOT_FOUND', 'The requested transaction was not found.')
  }
  res.status(200).json({ success: true, data: { transaction } })
}
