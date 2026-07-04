import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-store'
import { apiClient } from '@/lib/api-client'

export function AdminToolsPage() {
  const [email, setEmail] = useState('')
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<null | { authMethods: string[]; hasProfile: boolean }>(null)

  const onCheck = async () => {
    if (!email) return toast.error('Enter an email to check')
    setChecking(true)
    const e = email.trim().toLowerCase()
    
    if (useAuthStore.getState().isDemo) {
      toast.success('Inspection complete (Demo Mode).')
      setResult({ authMethods: ['Demo Account'], hasProfile: true })
      setChecking(false)
      return
    }

    try {
      const res = await apiClient.get<{ exists: boolean; user: any }>(`/users/inspect?email=${encodeURIComponent(e)}`)

      const hasProfile = res.exists
      const methods = res.exists ? ['Password'] : []

      setResult({ authMethods: methods, hasProfile })
      if (hasProfile) {
        toast.success('User account profile found in database!')
      } else {
        toast.error('No account profile found for this email in PostgreSQL database.')
      }
    } catch (err: any) {
      toast.error(err?.message || 'Unable to check email status')
    } finally {
      setChecking(false)
    }
  }

  const createCommand = () => {
    const safeEmail = email.trim().toLowerCase()
    const suggested = `node server/scripts/create-admin.js --email="${safeEmail}" --password="TempPass123!" --fullname="Admin User"`
    return suggested
  }

  return (
    <div className="p-6 max-w-2xl">
      <h2 className="text-2xl font-semibold mb-4">Admin Tools</h2>
      <div className="space-y-3">
        <div>
          <Label htmlFor="check-email">Email to inspect</Label>
          <Input id="check-email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@example.com" />
        </div>

        <div className="flex gap-2">
          <Button onClick={onCheck} disabled={checking}>{checking ? 'Checking...' : 'Check Email'}</Button>
        </div>

        {result && (
          <div className="mt-4 rounded-md border p-3 bg-white">
            <p className="text-sm">Auth sign-in methods: <strong>{result.authMethods.length ? result.authMethods.join(', ') : 'None'}</strong></p>
            <p className="text-sm">Database profile: <strong>{result.hasProfile ? 'Found' : 'Not found'}</strong></p>
          </div>
        )}

        <div className="mt-4 rounded-md border p-3 bg-slate-50">
          <p className="text-sm mb-2">If no database account exists you can create one locally using this script (run on your dev machine):</p>
          <pre className="bg-white p-3 rounded text-sm overflow-auto">{createCommand()}</pre>
          <p className="text-xs text-slate-500 mt-2">After running, ask the user to request a password reset from the app.</p>
        </div>
      </div>
    </div>
  )
}

export default AdminToolsPage
