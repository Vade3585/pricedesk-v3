import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, UserRole } from '@/types'
import { apiClient } from '@/lib/api-client'

interface AuthState {
  user: User | null
  session: { access_token: string } | null
  isLoading: boolean
  isDemo: boolean
  setUser: (user: User | null) => void
  setLoading: (loading: boolean) => void
  login: (email: string, password: string, role?: UserRole) => Promise<{ redirectWarning?: string } | void>
  signup: (email: string, password: string, fullName: string, role?: UserRole, token?: string) => Promise<void>
  loginDemo: (role: UserRole) => void
  logout: () => Promise<void>
  initialize: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      session: null,
      isLoading: true,
      isDemo: false,

      setUser: (user) => set({ user }),
      setLoading: (isLoading) => set({ isLoading }),

      loginDemo: (role) => {
        const DEMO_PROFILES: Record<UserRole, User> = {
          sales_rep: {
            id: 'demo-sales',
            email: 'arjun.mehta@pricedesk.in',
            full_name: 'Arjun Mehta',
            role: 'sales_rep',
            department: 'Enterprise Sales',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          finance: {
            id: 'demo-finance',
            email: 'priya.sharma@pricedesk.in',
            full_name: 'Priya Sharma',
            role: 'finance',
            department: 'Finance',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          technical: {
            id: 'demo-technical',
            email: 'vikram.patel@pricedesk.in',
            full_name: 'Vikram Patel',
            role: 'technical',
            department: 'Solutions Engineering',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          sales_head: {
            id: 'demo-head',
            email: 'ananya.iyer@pricedesk.in',
            full_name: 'Ananya Iyer',
            role: 'sales_head',
            department: 'Sales Leadership',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          admin: {
            id: 'demo-admin',
            email: 'admin@pricedesk.in',
            full_name: 'Rahul Kapoor',
            role: 'admin',
            department: 'IT Administration',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        }
        set({
          user: DEMO_PROFILES[role],
          session: { access_token: `demo-token-${role}` },
          isDemo: true,
          isLoading: false,
        })
      },

      login: async (email, password, role) => {
        set({ isLoading: true })
        try {
          const res = await apiClient.post<{ token: string; user: User }>('/auth/login', { email, password })
          const profile = res.user
          const token = res.token

          let redirectWarning = undefined
          if (role && profile.role !== role) {
            const roleLabels: Record<string, string> = {
              admin: 'Admin',
              sales_rep: 'Sales Representative',
              finance: 'Finance Reviewer',
              technical: 'Tech Reviewer',
              sales_head: 'Sales Head',
            }
            const expectedLabel = roleLabels[profile.role] || profile.role
            const requestedLabel = roleLabels[role] || role
            redirectWarning = `Redirected to assigned role: Your account is registered as a ${expectedLabel}, not a ${requestedLabel}.`
          }

          set({
            user: profile,
            session: { access_token: token },
            isDemo: false,
            isLoading: false,
          })

          if (redirectWarning) {
            return { redirectWarning }
          }
        } catch (err: any) {
          set({ isLoading: false })
          throw new Error(err.message || 'Invalid email or password. Please check your credentials.')
        }
      },

      signup: async (_email, password, fullName, _role = 'sales_rep', token = '') => {
        set({ isLoading: true })
        try {
          // In the custom backend, signup is done by accepting the invite token
          const res = await apiClient.post<{ token: string; user: User }>('/auth/register', {
            token,
            fullName,
            password
          })

          set({
            user: res.user,
            session: { access_token: res.token },
            isDemo: false,
            isLoading: false,
          })
        } catch (err: any) {
          set({ isLoading: false })
          throw new Error(err.message || 'Registration failed.')
        }
      },

      logout: async () => {
        set({ user: null, session: null, isDemo: false })
      },

      initialize: async () => {
        // If we are in demo mode, keep the user as-is
        if (get().isDemo) {
          set({ isLoading: false })
          return
        }

        const token = get().session?.access_token
        if (!token) {
          set({ user: null, session: null, isLoading: false })
          return
        }

        try {
          // Fetch current user details from JWT token
          const profile = await apiClient.get<User>('/auth/me')
          set({
            user: profile,
            isLoading: false,
          })
        } catch (err) {
          console.error('Failed to load user profile during initialization:', err)
          // If profile fetch fails (e.g. token expired), reset session
          set({ user: null, session: null, isLoading: false })
        }
      },
    }),
    {
      name: 'pricedesk-auth',
      partialize: (state) => ({
        user: state.user,
        session: state.session,
        isDemo: state.isDemo,
      }),
    }
  )
)
