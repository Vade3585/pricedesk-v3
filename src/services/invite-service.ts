import { ROLE_LABELS, type Invite, type InvitePreview, type UserRole } from '@/types'
import { DEMO_USERS } from '@/lib/mock-data'
import { useAuthStore } from '@/stores/auth-store'
import emailjs from '@emailjs/browser'
import { apiClient } from '@/lib/api-client'

export let MOCK_INVITES: Invite[] = []

function generateToken(): string {
  return crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '')
}

export function buildInviteUrl(token: string): string {
  return `${window.location.origin}/#/accept-invite/${token}`
}

export async function fetchInvites(): Promise<Invite[]> {
  if (useAuthStore.getState().isDemo) {
    return [...MOCK_INVITES].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )
  }
  return apiClient.get<Invite[]>('/invites')
}

export async function createInvite(params: {
  email: string
  role: UserRole
  invitedBy: string
  department?: string
}): Promise<{ invite: Invite; inviteUrl: string; emailSent: boolean }> {
  const email = params.email.trim().toLowerCase()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  const token = generateToken()

  if (useAuthStore.getState().isDemo) {
    MOCK_INVITES = MOCK_INVITES.filter(
      (i) => !(i.email.toLowerCase() === email && !i.accepted_at)
    )

    const invite: Invite = {
      id: `invite-${Date.now()}`,
      email,
      role: params.role,
      invited_by: params.invitedBy,
      token,
      department: params.department ?? null,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
      inviter: DEMO_USERS.admin,
    }
    MOCK_INVITES = [invite, ...MOCK_INVITES]
    return { invite, inviteUrl: buildInviteUrl(token), emailSent: false }
  }

  const invite = await apiClient.post<Invite>('/invites', {
    email: params.email,
    role: params.role,
    department: params.department
  })

  return { invite, inviteUrl: buildInviteUrl(invite.token), emailSent: false }
}

export async function sendInviteEmail(params: {
  email: string
  inviteUrl: string
  role: UserRole
  department?: string | null
}): Promise<boolean> {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY

  if (!serviceId || !templateId || !publicKey) {
    console.warn('⚠️ EmailJS credentials missing for invite email.')
    return false
  }

  const roleLabel = ROLE_LABELS[params.role] || params.role
  await emailjs.send(
    serviceId,
    templateId,
    {
      to_email: params.email,
      email: params.email,
      subject: `Invitation to join PriceDesk as ${roleLabel}`,
      invite_url: params.inviteUrl,
      action_url: params.inviteUrl,
      link: params.inviteUrl,
      invite_link: params.inviteUrl,
      url: params.inviteUrl,
      message: `You have been invited to join PriceDesk as a ${roleLabel}. Please set up your account by clicking the link: ${params.inviteUrl}`,
      role_label: roleLabel,
      department_label: params.department || 'General',
    },
    publicKey
  )
  return true
}

export async function revokeInvite(inviteId: string): Promise<void> {
  if (useAuthStore.getState().isDemo) {
    MOCK_INVITES = MOCK_INVITES.filter((i) => i.id !== inviteId)
    return
  }
  await apiClient.delete<void>(`/invites/${inviteId}`)
}

export async function getInviteByToken(token: string): Promise<InvitePreview | null> {
  const cleanToken = token.replace(/[^a-zA-Z0-9]/g, '').trim()
  
  if (useAuthStore.getState().isDemo) {
    const invite = MOCK_INVITES.find((i) => i.token === cleanToken)
    if (!invite) return null
    const is_valid =
      !invite.accepted_at && new Date(invite.expires_at) > new Date()
    return {
      email: invite.email,
      role: invite.role,
      department: invite.department,
      expires_at: invite.expires_at,
      is_valid,
    }
  }

  return apiClient.get<InvitePreview>(`/invites/validate/${cleanToken}`)
}

export async function acceptInviteSignup(
  token: string,
  email: string,
  password: string,
  fullName: string
): Promise<void> {
  const cleanToken = token.replace(/[^a-zA-Z0-9]/g, '').trim()
  
  if (useAuthStore.getState().isDemo) {
    const invite = MOCK_INVITES.find((i) => i.token === cleanToken)
    if (!invite) throw new Error('Invite not found')
    invite.accepted_at = new Date().toISOString()
    invite.accepted_by = `user-${Date.now()}`

    const user = {
      id: invite.accepted_by!,
      email: invite.email,
      full_name: fullName,
      role: invite.role,
      department: invite.department ?? undefined,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    useAuthStore.setState({
      user,
      session: { access_token: 'demo-invite-token' },
      isDemo: true,
    })
    return
  }

  // Directly perform signup with the custom authStore signup method
  await useAuthStore.getState().signup(email, password, fullName, undefined, cleanToken)
}
