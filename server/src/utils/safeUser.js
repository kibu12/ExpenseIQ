export default function safeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    currency: user.currency,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}
