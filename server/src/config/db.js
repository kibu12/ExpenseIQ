import mongoose from 'mongoose'
import Budget from '../models/Budget.js'
import Transaction from '../models/Transaction.js'
import User from '../models/User.js'

export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri || !/^mongodb(?:\+srv)?:\/\//i.test(uri)) {
    throw new Error('MONGODB_URI must be configured with a MongoDB connection URI.')
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 })
    await Promise.all([User.init(), Transaction.init(), Budget.init()])
  } catch {
    if (mongoose.connection.readyState !== 0) {
      try {
        await mongoose.disconnect()
      } catch (cleanupError) {
        console.error(`MongoDB cleanup failed (${cleanupError.name || 'Error'}).`)
      }
    }
    throw new Error(
      'MongoDB connection or index initialization failed. Check database availability, MONGODB_URI, and existing records.',
    )
  }

  return mongoose.connection
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}
