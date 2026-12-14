import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { getJwtConfig } from '../config/env.js'
import ApiError from '../utils/ApiError.js'

export default function requireAuth(req, _res, next) {
  const authorization = req.get('authorization')
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization || '')

  if (!match) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'A valid Bearer token is required.'))
  }

  try {
    const { secret } = getJwtConfig()
    const payload = jwt.verify(match[1], secret, { algorithms: ['HS256'] })
    if (
      typeof payload !== 'object' ||
      typeof payload.sub !== 'string' ||
      !mongoose.isObjectIdOrHexString(payload.sub)
    ) {
      throw new ApiError(401, 'UNAUTHORIZED', 'The authentication token is invalid.')
    }
    req.user = { id: payload.sub }
    return next()
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error)
    }
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return next(
        new ApiError(401, 'UNAUTHORIZED', 'The authentication token is invalid or expired.'),
      )
    }
    return next(error)
  }
}
