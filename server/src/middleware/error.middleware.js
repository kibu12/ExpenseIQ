import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import ApiError from '../utils/ApiError.js'

export default function errorHandler(error, _req, res, _next) {
  let status = 500
  let code = 'INTERNAL_SERVER_ERROR'
  let message = 'An unexpected error occurred.'
  let details

  if (error instanceof ApiError) {
    status = error.status
    code = error.code
    message = error.message
    details = error.details
  } else if (error?.code === 11000) {
    status = 409
    code = 'DUPLICATE_RESOURCE'
    message = 'A record with these values already exists.'
  } else if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError
  ) {
    status = 400
    code = 'VALIDATION_ERROR'
    message = 'Request validation failed.'
  } else if (
    error instanceof jwt.JsonWebTokenError ||
    error instanceof jwt.TokenExpiredError
  ) {
    status = 401
    code = 'UNAUTHORIZED'
    message = 'The authentication token is invalid or expired.'
  } else if (error?.type === 'entity.parse.failed') {
    status = 400
    code = 'INVALID_JSON'
    message = 'Request body must contain valid JSON.'
  } else if (error?.type === 'entity.too.large') {
    status = 413
    code = 'PAYLOAD_TOO_LARGE'
    message = 'Request body exceeds the allowed size.'
  } else {
    console.error(`API request failed (${error?.name || 'Error'}).`)
  }

  const response = {
    success: false,
    error: { code, message },
  }
  if (details) {
    response.error.details = details
  }

  res.status(status).json(response)
}
