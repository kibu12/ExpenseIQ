import { api } from './client'

export async function listTransactions(params) {
  const response = await api.get('/transactions', { params })
  return response.data.data
}

export async function createTransaction(payload) {
  const response = await api.post('/transactions', payload)
  return response.data.data.transaction
}

export async function updateTransaction(id, payload) {
  const response = await api.patch(`/transactions/${id}`, payload)
  return response.data.data.transaction
}

export async function deleteTransaction(id) {
  await api.delete(`/transactions/${id}`)
}
