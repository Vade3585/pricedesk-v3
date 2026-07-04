import type { Customer } from '@/types'
import { useAuthStore } from '@/stores/auth-store'
import { MOCK_CUSTOMERS, persistMockCustomers } from '@/lib/mock-data'
import { apiClient } from '@/lib/api-client'

export async function fetchCustomers(): Promise<Customer[]> {
  if (useAuthStore.getState().isDemo) {
    return [...MOCK_CUSTOMERS]
  }
  return apiClient.get<Customer[]>('/customers')
}

export async function saveCustomer(customer: Customer): Promise<Customer> {
  if (useAuthStore.getState().isDemo) {
    const idx = MOCK_CUSTOMERS.findIndex(c => c.id === customer.id)
    if (idx !== -1) {
      MOCK_CUSTOMERS[idx] = customer
    } else {
      MOCK_CUSTOMERS.push(customer)
    }
    persistMockCustomers()
    return customer
  }
  
  return apiClient.post<Customer>('/customers', {
    name: customer.name
  })
}

export async function deleteCustomer(id: string): Promise<void> {
  if (useAuthStore.getState().isDemo) {
    const idx = MOCK_CUSTOMERS.findIndex(c => c.id === id)
    if (idx !== -1) {
      MOCK_CUSTOMERS.splice(idx, 1)
    }
    persistMockCustomers()
    return
  }
  
  await apiClient.delete<void>(`/customers/${id}`)
}
