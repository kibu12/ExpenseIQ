import mongoose from 'mongoose'

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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
    limitPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'limitPaise must be a safe integer.',
      },
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2000,
      max: 2100,
    },
  },
  { timestamps: true },
)

budgetSchema.index(
  { userId: 1, category: 1, month: 1, year: 1 },
  { unique: true },
)

const Budget = mongoose.models.Budget || mongoose.model('Budget', budgetSchema)

export default Budget
