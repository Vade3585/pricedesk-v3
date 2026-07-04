import { create } from 'zustand'
import type { Notification } from '@/types'
import { MOCK_NOTIFICATIONS, persistMockNotifications } from '@/lib/mock-data'
import { useAuthStore } from '@/stores/auth-store'
import { apiClient } from '@/lib/api-client'

interface NotificationState {
  notifications: Notification[]
  isLoading: boolean
  fetchNotifications: (userId: string) => Promise<void>
  markAsRead: (id: string) => Promise<void>
  markAllRead: (userId: string) => Promise<void>
  unreadCount: () => number
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  isLoading: false,

  unreadCount: () => get().notifications.filter((n) => !n.is_read).length,

  fetchNotifications: async (userId) => {
    set({ isLoading: true })
    
    if (useAuthStore.getState().isDemo) {
      set({
        notifications: MOCK_NOTIFICATIONS.filter((n) => n.user_id === userId),
        isLoading: false,
      })
      return
    }

    try {
      const list = await apiClient.get<Notification[]>('/notifications')
      set({ notifications: list, isLoading: false })
    } catch (e) {
      console.error('Failed to fetch notifications:', e)
      set({ isLoading: false })
    }
  },

  markAsRead: async (id) => {
    set({
      notifications: get().notifications.filter((n) => n.id !== id),
    })

    if (useAuthStore.getState().isDemo) {
      const idx = MOCK_NOTIFICATIONS.findIndex((x) => x.id === id)
      if (idx !== -1) {
        MOCK_NOTIFICATIONS.splice(idx, 1)
        persistMockNotifications()
      }
      return
    }

    try {
      await apiClient.delete<void>(`/notifications/${id}`)
    } catch (e) {
      console.error('Failed to delete notification:', e)
    }
  },

  markAllRead: async (userId) => {
    set({
      notifications: [],
    })

    if (useAuthStore.getState().isDemo) {
      for (let i = MOCK_NOTIFICATIONS.length - 1; i >= 0; i--) {
        if (MOCK_NOTIFICATIONS[i].user_id === userId) {
          MOCK_NOTIFICATIONS.splice(i, 1)
        }
      }
      persistMockNotifications()
      return
    }

    try {
      await apiClient.delete<void>('/notifications')
    } catch (e) {
      console.error('Failed to delete all notifications:', e)
    }
  },
}))
