import ApiError from '../utils/ApiError.js'

export default function validateRequest(schemas) {
  return (req, _res, next) => {
    const validated = {}

    for (const [location, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[location])
      if (!result.success) {
        const details = result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }))
        return next(new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed.', details))
      }
      validated[location] = result.data
    }

    req.validated = { ...req.validated, ...validated }
    return next()
  }
}
