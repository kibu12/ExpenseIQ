import { z } from 'zod'

const category = z.string().trim().min(1).max(60).transform((value) => value.toLowerCase())
const limitPaise = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
const month = z.number().int().min(1).max(12)
const year = z.number().int().min(2000).max(2100)

export const createBudgetSchema = z
  .object({ category, limitPaise, month, year })
  .strict()

export const updateBudgetSchema = z
  .object({ category, limitPaise, month, year })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one supported field must be provided.',
  })

export const budgetIdSchema = z
  .object({
    id: z.string().regex(/^[a-f\d]{24}$/i, 'A valid budget ID is required.'),
  })
  .strict()

export const listBudgetsSchema = z
  .object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
  })
  .strict()
