import api from '@/lib/api';

export const authService = {
  async login(email, password) {
    const response = await api.post('/auth/login/', { email, password })
    const { access, refresh, user } = response.data

    localStorage.setItem('accessToken', access)
    localStorage.setItem('refreshToken', refresh)

    return { user, tokens: { access, refresh } }
  },

  async register(email, username, password, passwordConfirm) {
    const response = await api.post('/auth/register/', {
      email,
      username,
      password,
      password_confirm: passwordConfirm,
    })

    const { user, tokens } = response.data
    localStorage.setItem('accessToken', tokens.access)
    localStorage.setItem('refreshToken', tokens.refresh)

    return { user, tokens }
  },

  async getProfile() {
    const response = await api.get('/auth/profile/')
    return response.data
  },

  logout() {
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
  },

  isAuthenticated() {
    return !!localStorage.getItem('accessToken')
  },
}
