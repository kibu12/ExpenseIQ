import mongoose from 'mongoose'

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'amountPaise must be a safe integer.',
      },
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 1,
      maxlength: 60,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    transactionDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { timestamps: true },
)

transactionSchema.index({ userId: 1, transactionDate: -1, createdAt: -1 })
transactionSchema.index({ userId: 1, type: 1, transactionDate: -1 })

const Transaction =
  mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema)

export default Transaction
