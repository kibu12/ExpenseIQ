import { api } from './client'

export const registerRequest = (payload) =>
  api.post('/auth/register', payload).then((response) => response.data.data)

export const loginRequest = (payload) =>
  api.post('/auth/login', payload).then((response) => response.data.data)

export const profileRequest = () =>
  api.get('/auth/me').then((response) => response.data.data)
