import type { Deal, DealAudit, DealItem, DealOverhead, DealStatus, UserRole } from '@/types'
import { calculateMargins } from '@/lib/margins'
import { getNextStatus } from '@/lib/workflow'
import { DEMO_USERS, MOCK_AUDIT_LOG, MOCK_DEALS, addMockDeal, appendMockAudit, updateMockDeal, appendMockNotification, MOCK_QUOTES, addMockQuote, updateMockQuote } from '@/lib/mock-data'
import type { AuditAction } from '@/types'
import { useAuthStore } from '@/stores/auth-store'
import { apiClient } from '@/lib/api-client'

function filterDealsByRole(deals: Deal[], role: UserRole, userId: string): Deal[] {
  switch (role) {
    case 'sales_rep':
      return deals.filter((d) => d.created_by === userId)
    case 'technical':
      return deals.filter(
        (d) =>
          d.requires_technical &&
          d.status !== 'draft'
      )
    case 'finance':
      return deals.filter(
        (d) =>
          d.status !== 'draft' &&
          (!d.requires_technical || d.status !== 'pending_technical')
      )
    case 'sales_head':
      return deals.filter((d) =>
        ['pending_sales_head', 'approved', 'rejected'].includes(d.status)
      )
    case 'admin':
      return deals
    default:
      return deals
  }
}

export async function fetchDeals(role: UserRole, userId: string): Promise<Deal[]> {
  if (useAuthStore.getState().isDemo) {
    return filterDealsByRole([...MOCK_DEALS], role, userId)
  }
  return apiClient.get<Deal[]>('/deals')
}

export async function fetchQuotes(role: UserRole, userId: string): Promise<Deal[]> {
  if (useAuthStore.getState().isDemo) {
    return filterDealsByRole([...MOCK_QUOTES], role, userId)
  }
  return apiClient.get<Deal[]>('/deals/quotes')
}

export async function fetchDealById(id: string): Promise<Deal | null> {
  if (useAuthStore.getState().isDemo) {
    const deal = MOCK_DEALS.find((d) => d.id === id)
    if (deal) return deal
    const quote = MOCK_QUOTES.find((q) => q.id === id)
    return quote ?? null
  }
  return apiClient.get<Deal>(`/deals/${id}`)
}

export async function fetchDealAudit(dealId: string): Promise<DealAudit[]> {
  if (useAuthStore.getState().isDemo) {
    return MOCK_AUDIT_LOG.filter((a) => a.deal_id === dealId)
  }
  return apiClient.get<DealAudit[]>(`/deals/${dealId}/audit`)
}

export async function saveDeal(
  deal: Partial<Deal> & {
    items: DealItem[]
    overheads: DealOverhead[]
    _isApprovedResubmit?: boolean
    _versionNumber?: number
  },
  userId: string
): Promise<Deal> {
  const isApprovedResubmit = deal._isApprovedResubmit ?? false
  const versionNumber = deal._versionNumber ?? 1
  const margins = calculateMargins(deal.items ?? [], deal.overheads ?? [])
  
  let totalRevenue = margins.totalRevenue
  if (deal.is_quote_only) {
    const discPct = deal.discount_pct ?? 0
    const discountAmt = totalRevenue * (discPct / 100)
    const shipping = deal.shipping_charge ?? 0
    const taxableAmt = totalRevenue - discountAmt + shipping
    const taxPct = (deal.cgst_pct ?? 0) + (deal.sgst_pct ?? 0) + (deal.igst_pct ?? 0)
    const taxAmt = taxableAmt * (taxPct / 100)
    totalRevenue = taxableAmt + taxAmt
  }
  
  if (useAuthStore.getState().isDemo) {
    const id = deal.id ?? `deal-${Date.now()}`
    const creatorUser = Object.values(DEMO_USERS).find((u) => u.id === userId)
    const saved: Deal = {
      id,
      deal_number:
        deal.deal_number ??
        `PD-2026-${String(Math.floor(Math.random() * 999999)).padStart(6, '0')}`,
      title: deal.title ?? 'Untitled Deal',
      customer_name: deal.customer_name ?? '',
      customer_id: deal.customer_id,
      description: deal.description,
      status: deal.status ?? 'draft',
      created_by: userId,
      currency: deal.currency ?? 'INR',
      requires_technical: deal.requires_technical ?? false,
      oem: deal.oem ?? null,
      quote_number: deal.quote_number ?? null,
      is_quote_only: deal.is_quote_only ?? false,
      total_revenue: totalRevenue,
      total_cost: margins.totalCost,
      gross_margin_pct: margins.grossMarginPct,
      net_margin_pct: margins.netMarginPct,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      items: deal.items,
      overheads: deal.overheads,
      creator: creatorUser,
      previous_versions: deal.previous_versions ?? [],
      rejection_reason: deal.rejection_reason,
    }
    if (deal.id) {
      if (saved.is_quote_only) {
        updateMockQuote(id, saved)
      } else {
        updateMockDeal(id, saved)
      }

      if (isApprovedResubmit) {
        const versionLabel = `v${versionNumber}`

        appendMockAudit({
          deal_id: id,
          user_id: userId,
          action: 'resubmitted',
          to_status: saved.status,
          comment: `Revised deal (${versionLabel}) re-submitted for approval. Previous approved version saved as snapshot.`,
          user: creatorUser,
        })

        if (saved.status === 'pending_technical') {
          appendMockNotification({
            user_id: 'demo-technical',
            deal_id: id,
            title: `Revised Deal Re-submitted for Technical Review 🔄`,
            message: `${saved.deal_number} (${versionLabel}) — "${saved.title}" is a revised version and requires fresh Technical Review.`,
            type: 'approval',
          })
        } else if (saved.status === 'pending_finance') {
          appendMockNotification({
            user_id: 'demo-finance',
            deal_id: id,
            title: `Revised Deal Re-submitted for Finance Review 🔄`,
            message: `${saved.deal_number} (${versionLabel}) — "${saved.title}" is a revised version and requires fresh Finance Review.`,
            type: 'approval',
          })
        }
      }
    } else {
      if (saved.is_quote_only) {
        addMockQuote(saved)
      } else {
        addMockDeal(saved)
      }
      appendMockAudit({
        deal_id: id,
        user_id: userId,
        action: (['pending_finance', 'pending_technical'].includes(deal.status ?? '') ? 'submitted' : 'created') as any,
        to_status: deal.status ?? 'draft',
        user: creatorUser,
      })
    }
    return saved
  }

  // Live backend API call
  const payload = {
    ...deal,
    total_revenue: totalRevenue,
    total_cost: margins.totalCost,
    gross_margin_pct: margins.grossMarginPct,
    net_margin_pct: margins.netMarginPct
  }

  if (deal.id) {
    return apiClient.put<Deal>(`/deals/${deal.id}`, payload)
  } else {
    return apiClient.post<Deal>('/deals', payload)
  }
}

export async function submitDealForApproval(dealId: string, userId: string, comment?: string): Promise<Deal> {
  if (useAuthStore.getState().isDemo) {
    const deal = await fetchDealById(dealId)
    if (!deal) throw new Error('Deal not found')
    const toStatus = deal.requires_technical ? 'pending_technical' : 'pending_finance'
    return transitionDealMock(dealId, toStatus, 'submitted', userId, comment || 'Submitted for approval')
  }

  const deal = await fetchDealById(dealId)
  if (!deal) throw new Error('Deal not found')
  const toStatus = deal.requires_technical ? 'pending_technical' : 'pending_finance'
  
  return apiClient.post<Deal>(`/deals/${dealId}/transition`, {
    toStatus,
    action: 'submitted',
    comment: comment || 'Submitted for approval'
  })
}

export async function approveDeal(
  dealId: string,
  userId: string,
  currentStatus: DealStatus,
  requiresTechnical: boolean,
  comment?: string
): Promise<Deal> {
  const next = getNextStatus(currentStatus, requiresTechnical)
  if (!next) throw new Error('Cannot approve from current status')

  if (useAuthStore.getState().isDemo) {
    return transitionDealMock(dealId, next, 'approved', userId, comment || 'Approved')
  }

  return apiClient.post<Deal>(`/deals/${dealId}/transition`, {
    toStatus: next,
    action: 'approved',
    comment: comment || 'Approved'
  })
}

export async function rejectDeal(
  dealId: string,
  userId: string,
  comment: string
): Promise<Deal> {
  if (useAuthStore.getState().isDemo) {
    return transitionDealMock(dealId, 'rejected', 'rejected', userId, comment)
  }

  return apiClient.post<Deal>(`/deals/${dealId}/transition`, {
    toStatus: 'rejected',
    action: 'rejected',
    comment
  })
}

export async function requestChanges(
  dealId: string,
  userId: string,
  comment: string
): Promise<Deal> {
  if (useAuthStore.getState().isDemo) {
    return transitionDealMock(dealId, 'draft', 'changes_requested', userId, comment)
  }

  return apiClient.post<Deal>(`/deals/${dealId}/transition`, {
    toStatus: 'draft',
    action: 'changes_requested',
    comment
  })
}

// Mock transition logic for demo mode
function transitionDealMock(
  dealId: string,
  toStatus: DealStatus,
  action: string,
  userId: string,
  comment: string
): Deal {
  const deal = MOCK_DEALS.find((d) => d.id === dealId)
  if (!deal) throw new Error('Deal not found')
  const fromStatus = deal.status
  const updated = {
    ...deal,
    status: toStatus,
    updated_at: new Date().toISOString(),
    ...(toStatus === 'approved' ? { approved_at: new Date().toISOString() } : {}),
    ...(action === 'rejected' || action === 'changes_requested' ? { rejection_reason: comment } : {}),
  }
  const actorUser = Object.values(DEMO_USERS).find((u) => u.id === userId)
  updateMockDeal(dealId, updated)
  appendMockAudit({
    deal_id: dealId,
    user_id: userId,
    action: action as AuditAction,
    from_status: fromStatus,
    to_status: toStatus,
    comment: comment || undefined,
    user: actorUser,
  })
  return updated
}
