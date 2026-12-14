import { Router } from 'express'
import { getProfile, login, register } from '../controllers/auth.controller.js'
import requireAuth from '../middleware/auth.middleware.js'
import validateRequest from '../middleware/validate.middleware.js'
import { loginSchema, registerSchema } from '../validators/auth.schemas.js'

const router = Router()

router.post('/register', validateRequest({ body: registerSchema }), register)
router.post('/login', validateRequest({ body: loginSchema }), login)
router.get('/me', requireAuth, getProfile)

export default router
