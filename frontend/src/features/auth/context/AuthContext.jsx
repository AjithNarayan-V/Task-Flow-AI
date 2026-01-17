import { createContext, useContext, useEffect, useState } from 'react'
import { authService } from '../services/auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    checkAuth()
  }, [])
  
  const checkAuth = async () => {
    if (authService.isAuthenticated()) {
      try {
        const userData = await authService.getProfile()
        setUser(userData)
      } catch (error) {
        console.error('Auth check failed:', error)
        authService.logout()
      }
    }
    setLoading(false)
  }
  
  const login = async (email, password) => {
    const { user } = await authService.login(email, password)
    setUser(user)
    return user
  }
  
  const register = async (email, username, password, passwordConfirm) => {
    const { user } = await authService.register(email, username, password, passwordConfirm)
    setUser(user)
    return user
  }
  
  const logout = () => {
    authService.logout()
    setUser(null)
  }
  
  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
