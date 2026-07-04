import { useAuthStore } from '@/stores/auth-store';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

interface RequestOptions extends RequestInit {
  body?: any;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = useAuthStore.getState().session?.access_token;
  
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (!response.ok) {
    let errorMessage = 'An error occurred while making the request';
    try {
      const errorData = await response.json();
      errorMessage = errorData.error || errorMessage;
    } catch {
      // JSON parsing failed, use status text
      errorMessage = response.statusText || errorMessage;
    }
    
    if (response.status === 401 || response.status === 403) {
      // Clear session on authentication failure if not in demo mode
      if (!useAuthStore.getState().isDemo) {
        useAuthStore.getState().logout();
      }
    }
    
    throw new Error(errorMessage);
  }

  // Handle empty responses
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return response.json() as Promise<T>;
  }
  
  return {} as Promise<T>;
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => 
    apiFetch<T>(path, { ...options, method: 'GET' }),
    
  post: <T>(path: string, body?: any, options?: RequestOptions) => 
    apiFetch<T>(path, { ...options, method: 'POST', body }),
    
  put: <T>(path: string, body?: any, options?: RequestOptions) => 
    apiFetch<T>(path, { ...options, method: 'PUT', body }),
    
  patch: <T>(path: string, body?: any, options?: RequestOptions) => 
    apiFetch<T>(path, { ...options, method: 'PATCH', body }),
    
  delete: <T>(path: string, options?: RequestOptions) => 
    apiFetch<T>(path, { ...options, method: 'DELETE' })
};
