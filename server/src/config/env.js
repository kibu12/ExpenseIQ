const isSafeJwtSecret = (secret) =>
  typeof secret === 'string' &&
  Buffer.byteLength(secret, 'utf8') >= 32 &&
  !/^(.)\1+$/.test(secret) &&
  !/(replace_with|change_me|your_secret|placeholder|example_secret)/i.test(secret)

export function getJwtConfig(env = process.env) {
  const secret = env.JWT_SECRET
  if (!isSafeJwtSecret(secret)) {
    throw new Error('JWT_SECRET must be a non-placeholder value of at least 32 bytes.')
  }

  const expiresIn = env.JWT_EXPIRES_IN || '1d'
  if (!/^[1-9]\d*(s|m|h|d|w|y)?$/i.test(expiresIn)) {
    throw new Error('JWT_EXPIRES_IN must be a positive duration such as 1d or 15m.')
  }

  return { secret, expiresIn }
}

export function validateEnvironment(env = process.env) {
  if (!env.MONGODB_URI || !/^mongodb(?:\+srv)?:\/\//i.test(env.MONGODB_URI)) {
    throw new Error('MONGODB_URI must be configured with a MongoDB connection URI.')
  }

  const port = Number(env.PORT || 5000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.')
  }

  const clientUrl = env.CLIENT_URL || 'http://localhost:5173'
  let parsedClientUrl
  try {
    parsedClientUrl = new URL(clientUrl)
  } catch {
    throw new Error('CLIENT_URL must be a valid HTTP or HTTPS origin.')
  }
  if (
    !['http:', 'https:'].includes(parsedClientUrl.protocol) ||
    parsedClientUrl.origin !== clientUrl
  ) {
    throw new Error('CLIENT_URL must be a valid HTTP or HTTPS origin.')
  }

  const jwt = getJwtConfig(env)
  return { port, mongodbUri: env.MONGODB_URI, clientUrl, ...jwt }
}
