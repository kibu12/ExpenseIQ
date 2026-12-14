import { Router } from 'express'
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
} from '../controllers/transaction.controller.js'
import requireAuth from '../middleware/auth.middleware.js'
import validateRequest from '../middleware/validate.middleware.js'
import {
  createTransactionSchema,
  listTransactionsSchema,
  transactionIdSchema,
  updateTransactionSchema,
} from '../validators/transaction.schemas.js'

const router = Router()

router.use(requireAuth)
router
  .route('/')
  .post(validateRequest({ body: createTransactionSchema }), createTransaction)
  .get(validateRequest({ query: listTransactionsSchema }), listTransactions)
router
  .route('/:id')
  .get(validateRequest({ params: transactionIdSchema }), getTransaction)
  .patch(
    validateRequest({ params: transactionIdSchema, body: updateTransactionSchema }),
    updateTransaction,
  )
  .delete(validateRequest({ params: transactionIdSchema }), deleteTransaction)

export default router
