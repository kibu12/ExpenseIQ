import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { getJwtConfig } from '../config/env.js'
import ApiError from '../utils/ApiError.js'
import safeUser from '../utils/safeUser.js'

const passwordRounds = 12

function createToken(userId) {
  const { secret, expiresIn } = getJwtConfig()
  return jwt.sign({ sub: userId }, secret, { expiresIn, algorithm: 'HS256' })
}

export async function register(req, res) {
  const { name, email, password } = req.validated.body
  const passwordHash = await bcrypt.hash(password, passwordRounds)
  const user = await User.create({ name, email, passwordHash })

  res.status(201).json({
    success: true,
    data: { user: safeUser(user), token: createToken(user._id.toString()) },
  })
}

export async function login(req, res) {
  const { email, password } = req.validated.body
  const user = await User.findOne({ email }).select('+passwordHash')

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
  }

  res.status(200).json({
    success: true,
    data: { user: safeUser(user), token: createToken(user._id.toString()) },
  })
}

export async function getProfile(req, res) {
  const user = await User.findById(req.user.id)
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'The account for this token no longer exists.')
  }

  res.status(200).json({ success: true, data: { user: safeUser(user) } })
}
