import { z } from 'zod'

const password = (minimumLength) =>
  z
    .string()
    .min(minimumLength)
    .max(128)
    .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
      message: 'Password must not exceed 72 UTF-8 bytes.',
    })

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
    password: password(8),
  })
  .strict()

export const loginSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
    password: password(1),
  })
  .strict()
