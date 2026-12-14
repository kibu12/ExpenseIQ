import { z } from 'zod'

const safePaise = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
const dateTime = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value))
const category = z.string().trim().min(1).max(60).transform((value) => value.toLowerCase())

const transactionFields = {
  title: z.string().trim().min(1).max(120),
  amountPaise: safePaise,
  type: z.enum(['income', 'expense']),
  category,
  description: z.string().trim().max(500).optional(),
  transactionDate: dateTime.optional(),
}

export const createTransactionSchema = z
  .object(transactionFields)
  .strict()

export const updateTransactionSchema = z
  .object(transactionFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one supported field must be provided.',
  })

export const transactionIdSchema = z
  .object({
    id: z.string().regex(/^[a-f\d]{24}$/i, 'A valid transaction ID is required.'),
  })
  .strict()

export const listTransactionsSchema = z
  .object({
    page: z.coerce.number().int().min(1).max(1_000_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    type: z.enum(['income', 'expense']).optional(),
    category: category.optional(),
    startDate: dateTime.optional(),
    endDate: dateTime.optional(),
  })
  .strict()
  .superRefine((query, context) => {
    if (query.startDate && query.endDate && query.startDate > query.endDate) {
      context.addIssue({
        code: 'custom',
        path: ['startDate'],
        message: 'startDate must be on or before endDate.',
      })
    }
  })
