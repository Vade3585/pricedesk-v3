import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  FileText,
  Percent,
  Plus,
  Package,
  Truck,
  ArrowRight,
} from 'lucide-react'
import { useDispatch, useSelector } from 'react-redux'
import { toast } from 'sonner'
import { StatCard } from '@/components/shared/stat-card'
import { DealsTable } from '@/components/deals/deals-table'
import { DashboardCharts, getQueueDeals } from '@/components/dashboard/charts'
import { useAuthStore } from '@/stores/auth-store'
import { setDeals, setLoading } from '@/store/deals-slice'
import { fetchDeals } from '@/services/deals-service'
import { fetchOrders } from '@/services/orders-service'
import { formatCurrency, getMarginColor } from '@/lib/utils'
import type { RootState } from '@/store'
import type { Order } from '@/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export function DashboardPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)!
  const dispatch = useDispatch()
  const { deals, isLoading } = useSelector((s: RootState) => s.deals)
  const [orders, setOrders] = useState<Order[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)

  const actualDeals = useMemo(() => {
    return deals.filter((d) => !d.is_quote_only)
  }, [deals])

  useEffect(() => {
    const load = async () => {
      dispatch(setLoading(true))
      try {
        const data = await fetchDeals(user.role, user.id)
        dispatch(setDeals(data))
      } catch (err: any) {
        console.error('Failed to load dashboard deals:', err)
        toast.error(err.message || 'Failed to load dashboard deals')
      } finally {
        dispatch(setLoading(false))
      }
    }
    load()
  }, [user, dispatch])

  useEffect(() => {
    const loadOrders = async () => {
      setOrdersLoading(true)
      try {
        const data = await fetchOrders(user.role, user.id)
        setOrders(data)
      } catch (err: any) {
        console.error('Failed to load orders:', err)
      } finally {
        setOrdersLoading(false)
      }
    }
    loadOrders()
  }, [user])

  const pending = actualDeals.filter((d) =>
    ['pending_finance', 'pending_technical', 'pending_sales_head'].includes(d.status)
  ).length
  const totalRevenue = actualDeals.reduce((s, d) => s + d.total_revenue, 0)
  const avgMargin =
    actualDeals.length > 0
      ? actualDeals.reduce((s, d) => s + d.net_margin_pct, 0) / actualDeals.length
      : 0

  const queueHref =
    user.role === 'finance'
      ? '/queue/finance'
      : user.role === 'technical'
        ? '/queue/technical'
        : user.role === 'sales_head'
          ? '/queue/sales-head'
          : null

  const queueCount =
    user.role === 'finance'
      ? getQueueDeals(actualDeals, 'finance').length
      : user.role === 'technical'
        ? getQueueDeals(actualDeals, 'technical').length
        : user.role === 'sales_head'
          ? getQueueDeals(actualDeals, 'sales_head').length
          : 0

  return (
    <div className="space-y-6">
      {/* Salesforce Workspace Header Banner */}
      <div className="bg-card border border-border rounded-lg p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center font-bold text-xl text-primary font-display border border-primary/20 shrink-0">
              {user.full_name.split(' ').map(n => n[0]).join('').toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Welcome back</span>
                <Badge variant="outline" className="font-semibold text-[10px] py-0.5 px-2 bg-primary/5 text-primary border-primary/20">
                  {user.role === 'sales_rep' ? 'Sales Representative' : user.role === 'admin' ? 'Admin' : `${user.role.replace('_', ' ')} Reviewer`}
                </Badge>
              </div>
              <h1 className="text-2xl font-bold font-display tracking-tight text-foreground mt-1">
                Good {getGreeting()}, {user.full_name}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            {user.role === 'sales_rep' && (
              <Button onClick={() => navigate('/deals/new')} size="sm" className="h-9 px-4 text-xs font-semibold">
                <Plus className="h-4 w-4 mr-1.5" />
                Create New Deal
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Deals"
          value={String(deals.length)}
          change={12}
          icon={FileText}
          loading={isLoading}
        />
        <StatCard
          title="Pending Approval"
          value={String(pending)}
          icon={Clock}
          loading={isLoading}
        />
        <StatCard
          title="Pipeline Revenue"
          value={formatCurrency(totalRevenue)}
          change={8}
          icon={IndianRupee}
          loading={isLoading}
        />
        <StatCard
          title="Avg Net Margin"
          value={`${avgMargin.toFixed(1)}%`}
          icon={Percent}
          loading={isLoading}
          valueColor={getMarginColor(avgMargin)}
        />
      </div>

      {/* Review Queue Alerts block */}
      {queueHref && queueCount > 0 && (
        <div className="bg-primary/5 border border-primary/30 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-foreground text-sm">Action Required: Pending Approvals</p>
              <p className="text-xs text-muted-foreground mt-0.5">You have {queueCount} pricing deal{queueCount !== 1 ? 's' : ''} awaiting your review in the approval queue.</p>
            </div>
          </div>
          <Button onClick={() => navigate(queueHref)} size="sm" className="h-8 text-xs font-semibold px-4">
            Go to Review Queue
          </Button>
        </div>
      )}

      {(user.role === 'admin' || user.role === 'sales_head') && <DashboardCharts deals={actualDeals} />}

      {/* Orders Summary Section */}
      {user.role !== 'technical' && (
        <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-border/60 pb-2">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            <h2 className="text-lg font-bold font-display text-foreground">Orders Overview</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/orders')} className="h-8 text-xs font-semibold">
              My Orders
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/orders/dispatch')} className="h-8 text-xs font-semibold">
              <Truck className="h-3.5 w-3.5 mr-1.5" />
              Dispatch Details
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
          </div>
        </div>

        {ordersLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-card border border-border rounded-lg animate-pulse shadow-sm" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-card border border-border rounded-lg p-8 text-center shadow-sm">
            <Package className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
            <p className="text-xs text-muted-foreground font-medium">No active orders found. Orders are created from fully approved deals.</p>
            {(user.role === 'sales_rep' || user.role === 'finance') && (
              <Button onClick={() => navigate('/orders/new')} size="sm" className="mt-3 h-8 text-xs">
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                New Order
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {/* Total Orders */}
              <div className="bg-card border border-border rounded-lg p-4 shadow-sm">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Orders</p>
                <p className="text-2xl font-bold text-foreground mt-1">{orders.length}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Active records</p>
              </div>
              {/* Awaiting Execution */}
              <div className="bg-card border border-border rounded-lg p-4 shadow-sm">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Checklist Pending</p>
                <p className="text-2xl font-bold text-amber-600 mt-1">
                  {orders.filter((o) => {
                    const cl = o.checklist
                    const salesDone = [cl.customer_po_received_sales, cl.commercials_validated_sales, cl.supplier_quote_approved_sales, cl.supplier_po_released_sales, cl.advance_payment_made_sales, cl.order_acknowledged_sales].filter(Boolean).length
                    const finDone = [cl.customer_po_received_finance, cl.commercials_validated_finance, cl.supplier_quote_approved_finance, cl.supplier_po_released_finance, cl.advance_payment_made_finance, cl.order_acknowledged_finance].filter(Boolean).length
                    return salesDone < 6 || finDone < 6
                  }).length}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Awaiting full sign-off</p>
              </div>
              {/* In Dispatch */}
              <div className="bg-card border border-border rounded-lg p-4 shadow-sm">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">In Dispatch</p>
                <p className="text-2xl font-bold text-sky-600 mt-1">
                  {orders.filter((o) => {
                    const d = o.dispatch
                    const dispatched = [d.material_dispatched_sales || d.material_dispatched_finance, d.material_received_sales || d.material_received_finance, d.installation_completed_sales || d.installation_completed_finance, d.customer_acceptance_sales || d.customer_acceptance_finance, d.invoice_raised_sales || d.invoice_raised_finance, d.payment_received_sales || d.payment_received_finance].filter(Boolean).length
                    return dispatched > 0 && dispatched < 6
                  }).length}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Shipments in progress</p>
              </div>
              {/* Fully Completed */}
              <div className="bg-card border border-border rounded-lg p-4 shadow-sm">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Completed</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  {orders.filter((o) => {
                    const d = o.dispatch
                    return [d.material_dispatched_sales || d.material_dispatched_finance, d.material_received_sales || d.material_received_finance, d.installation_completed_sales || d.installation_completed_finance, d.customer_acceptance_sales || d.customer_acceptance_finance, d.invoice_raised_sales || d.invoice_raised_finance, d.payment_received_sales || d.payment_received_finance].filter(Boolean).length === 6
                  }).length}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Fully delivered</p>
              </div>
            </div>

            {/* Recent Orders mini-table */}
            <div className="bg-card border border-border rounded-lg shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-border/50 flex items-center justify-between">
                <span className="text-xs font-bold text-foreground uppercase tracking-wider">Recent Orders</span>
                <Button variant="ghost" size="sm" onClick={() => navigate('/orders')} className="h-7 text-xs text-muted-foreground hover:text-primary">
                  View all <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-muted/30 border-b border-border/40 text-[10px] font-bold text-muted-foreground uppercase">
                      <th className="p-3">Order #</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">OEM</th>
                      <th className="p-3">Checklist</th>
                      <th className="p-3">Dispatch Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30 text-xs">
                    {orders.slice(0, 5).map((order) => {
                      const cl = order.checklist
                      const salesDone = [cl.customer_po_received_sales, cl.commercials_validated_sales, cl.supplier_quote_approved_sales, cl.supplier_po_released_sales, cl.advance_payment_made_sales, cl.order_acknowledged_sales].filter(Boolean).length
                      const finDone = [cl.customer_po_received_finance, cl.commercials_validated_finance, cl.supplier_quote_approved_finance, cl.supplier_po_released_finance, cl.advance_payment_made_finance, cl.order_acknowledged_finance].filter(Boolean).length
                      const d = order.dispatch
                      const dispatchDone = [d.material_dispatched_sales || d.material_dispatched_finance, d.material_received_sales || d.material_received_finance, d.installation_completed_sales || d.installation_completed_finance, d.customer_acceptance_sales || d.customer_acceptance_finance, d.invoice_raised_sales || d.invoice_raised_finance, d.payment_received_sales || d.payment_received_finance].filter(Boolean).length
                      return (
                        <tr key={order.id} onClick={() => navigate(`/orders/${order.id}`)} className="hover:bg-muted/20 cursor-pointer transition-colors">
                          <td className="p-3 font-bold text-foreground">{order.order_number}</td>
                          <td className="p-3 text-muted-foreground">{order.customer_name}</td>
                          <td className="p-3">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                              {order.oem || 'N/A'}
                            </span>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[10px] font-bold ${salesDone === 6 ? 'text-emerald-600' : 'text-amber-600'}`}>S:{salesDone}/6</span>
                              <span className="text-slate-300">|</span>
                              <span className={`text-[10px] font-bold ${finDone === 6 ? 'text-emerald-600' : 'text-amber-600'}`}>F:{finDone}/6</span>
                            </div>
                          </td>
                          <td className="p-3">
                            {dispatchDone === 6 ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">Complete</span>
                            ) : dispatchDone > 0 ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-100">{dispatchDone}/6 stages</span>
                            ) : (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-500 border border-slate-200">Not Started</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
      )}

      {(user.role === 'sales_rep' || user.role === 'admin' || user.role === 'sales_head') && (
        <div className="flex items-center justify-between border-b border-border/60 pb-2">
          <h2 className="text-lg font-bold font-display text-foreground">Recent Pricing Deals</h2>
        </div>
      )}

      <DealsTable deals={actualDeals.slice(0, (user.role === 'admin' || user.role === 'sales_head') ? 20 : 10)} showCreator={user.role !== 'sales_rep'} />

      {user.role === 'sales_rep' && actualDeals.length === 0 && !isLoading && (
        <Card className="border border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">No active deals found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Get started by creating your first B2B pricing approval workflow deal.
            </p>
            <Button onClick={() => navigate('/deals/new')} size="sm">Create First Deal</Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'morning'
  if (h < 17) return 'afternoon'
  return 'evening'
}
