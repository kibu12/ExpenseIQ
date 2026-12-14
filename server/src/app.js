import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import authRoutes from './routes/auth.routes.js'
import budgetRoutes from './routes/budget.routes.js'
import transactionRoutes from './routes/transaction.routes.js'
import errorHandler from './middleware/error.middleware.js'
import notFound from './middleware/not-found.middleware.js'

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  }),
)
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'ExpenseIQ API is running',
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/budgets', budgetRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
