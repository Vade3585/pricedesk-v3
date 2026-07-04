import type { User } from '@/types'
import { DEMO_USERS } from '@/lib/mock-data'
import { useAuthStore } from '@/stores/auth-store'
import { apiClient } from '@/lib/api-client'

export async function fetchUsers(): Promise<User[]> {
  if (useAuthStore.getState().isDemo) {
    return Object.values(DEMO_USERS)
  }
  return apiClient.get<User[]>('/users')
}

export async function updateUserRole(
  userId: string,
  role: User['role']
): Promise<void> {
  if (useAuthStore.getState().isDemo) {
    const entry = Object.entries(DEMO_USERS).find(([, u]) => u.id === userId)
    if (entry) {
      DEMO_USERS[entry[0]] = { ...entry[1], role }
    }
    return
  }
  await apiClient.patch<void>(`/users/${userId}/role`, { role })
}

export async function deleteUser(userId: string): Promise<void> {
  if (useAuthStore.getState().isDemo) {
    const entry = Object.entries(DEMO_USERS).find(([, u]) => u.id === userId)
    if (entry) {
      delete DEMO_USERS[entry[0]]
    }
    return
  }
  await apiClient.delete<void>(`/users/${userId}`)
}

export async function createUserAccount(userData: {
  full_name: string
  email: string
  password?: string
  role: User['role']
  department?: string
}): Promise<User> {
  if (useAuthStore.getState().isDemo) {
    const id = `user-${Date.now()}`
    const newUser: User = {
      id,
      email: userData.email.trim().toLowerCase(),
      full_name: userData.full_name,
      role: userData.role,
      department: userData.department || null,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    DEMO_USERS[newUser.email] = newUser
    return newUser
  }

  return apiClient.post<User>('/users', {
    email: userData.email,
    password: userData.password,
    full_name: userData.full_name,
    role: userData.role,
    department: userData.department
  })
}
