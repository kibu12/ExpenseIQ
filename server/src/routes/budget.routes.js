import { Router } from 'express'
import {
  createBudget,
  deleteBudget,
  getBudget,
  listBudgets,
  updateBudget,
} from '../controllers/budget.controller.js'
import requireAuth from '../middleware/auth.middleware.js'
import validateRequest from '../middleware/validate.middleware.js'
import {
  budgetIdSchema,
  createBudgetSchema,
  listBudgetsSchema,
  updateBudgetSchema,
} from '../validators/budget.schemas.js'

const router = Router()

router.use(requireAuth)
router
  .route('/')
  .post(validateRequest({ body: createBudgetSchema }), createBudget)
  .get(validateRequest({ query: listBudgetsSchema }), listBudgets)
router
  .route('/:id')
  .get(validateRequest({ params: budgetIdSchema }), getBudget)
  .patch(
    validateRequest({ params: budgetIdSchema, body: updateBudgetSchema }),
    updateBudget,
  )
  .delete(validateRequest({ params: budgetIdSchema }), deleteBudget)

export default router
