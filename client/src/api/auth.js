import { api } from './client'

export const registerRequest = (payload) =>
  api.post('/auth/register', payload, { skipSession: true }).then((response) => response.data.data)

export const loginRequest = (payload) =>
  api.post('/auth/login', payload, { skipSession: true }).then((response) => response.data.data)

export const profileRequest = () =>
  api.get('/auth/me').then((response) => response.data.data)
