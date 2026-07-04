import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  FileText,
  Plus,
  Trash2,
  ChevronDown,
  ArrowLeft,
  Rocket,
  Zap,
  ClipboardList,
  MessageSquare,
  FileCheck2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth-store'
import { fetchCustomers } from '@/services/customers-service'
import { saveDeal } from '@/services/deals-service'
import { useDispatch } from 'react-redux'
import { addDeal } from '@/store/deals-slice'
import type { Customer } from '@/lib/mock-data'

// ─── Types ────────────────────────────────────────────────────────────────────

interface LineItem {
  id: string
  description: string
  hsnSac: string
  quantity: number
  unitPrice: number
}

const TAX_PRESETS = [
  { label: 'IN - GST (CGST: 9%, SGST: 9%, IGST: 0%)', cgst: 9, sgst: 9, igst: 0 },
  { label: 'IN - GST (CGST: 0%, SGST: 0%, IGST: 18%)', cgst: 0, sgst: 0, igst: 18 },
  { label: 'IN - GST (CGST: 6%, SGST: 6%, IGST: 0%)', cgst: 6, sgst: 6, igst: 0 },
  { label: 'Export / Zero-rated (0%)', cgst: 0, sgst: 0, igst: 0 },
]

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED']

function newLineItem(): LineItem {
  return { id: `li-${Date.now()}-${Math.random()}`, description: '', hsnSac: '', quantity: 1, unitPrice: 0 }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, currency: string) {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency === 'AED' ? 'د.إ' : '₹'
  return `${symbol}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionCard({ icon, title, iconBg, children }: {
  icon: React.ReactNode
  title: string
  iconBg: string
  children: React.ReactNode
}) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-border rounded-2xl shadow-sm overflow-hidden">
      <div className="flex items-center gap-3 p-5 border-b border-border bg-slate-50/60 dark:bg-slate-800/40">
        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shadow-sm ${iconBg}`}>
          {icon}
        </div>
        <span className="font-bold text-base text-foreground">{title}</span>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
      {children}
      {required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  )
}

function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full h-11 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all placeholder:text-muted-foreground ${className}`}
    />
  )
}

function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full px-3 py-2.5 text-sm border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all placeholder:text-muted-foreground resize-none ${className}`}
    />
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function QuoteNewPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)!
  const dispatch = useDispatch()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [clientId, setClientId] = useState('')
  const [clientSearch, setClientSearch] = useState('')
  const [currency, setCurrency] = useState('INR')
  const [validityDays, setValidityDays] = useState(30)
  const [lineItems, setLineItems] = useState<LineItem[]>([newLineItem()])
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState(
    'Payment Terms: Net 30 days\nDelivery: 7-10 business days\nWarranty: 1 year manufacturer warranty'
  )

  const [selectedPreset, setSelectedPreset] = useState(0)
  const [cgst, setCgst] = useState(9)
  const [sgst, setSgst] = useState(9)
  const [igst, setIgst] = useState(0)
  const [discount, setDiscount] = useState(0)
  const [shipping, setShipping] = useState(0)

  const [saving, setSaving] = useState(false)
  const [clientOpen, setClientOpen] = useState(false)
  const [presetOpen, setPresetOpen] = useState(false)
  const [currencyOpen, setCurrencyOpen] = useState(false)
  const clientRef = useRef<HTMLDivElement>(null)
  const presetRef = useRef<HTMLDivElement>(null)
  const currencyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchCustomers().then(setCustomers).catch(console.error)
  }, [])

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (clientRef.current && !clientRef.current.contains(e.target as Node)) setClientOpen(false)
      if (presetRef.current && !presetRef.current.contains(e.target as Node)) setPresetOpen(false)
      if (currencyRef.current && !currencyRef.current.contains(e.target as Node)) setCurrencyOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Apply tax preset
  const applyPreset = (idx: number) => {
    const p = TAX_PRESETS[idx]
    setSelectedPreset(idx)
    setCgst(p.cgst)
    setSgst(p.sgst)
    setIgst(p.igst)
    setPresetOpen(false)
  }

  // Line item helpers
  const updateItem = (id: string, field: keyof LineItem, value: string | number) => {
    setLineItems(prev => prev.map(li => li.id === id ? { ...li, [field]: value } : li))
  }
  const removeItem = (id: string) => {
    setLineItems(prev => prev.length > 1 ? prev.filter(li => li.id !== id) : prev)
  }

  // Calculations
  const subtotal = lineItems.reduce((s, li) => s + li.quantity * li.unitPrice, 0)
  const discountAmt = subtotal * (discount / 100)
  const taxableAmt = subtotal - discountAmt + shipping
  const taxAmt = taxableAmt * ((cgst + sgst + igst) / 100)
  const total = taxableAmt + taxAmt

  const selectedClient = customers.find(c => c.id === clientId)

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleCreate = async () => {
    const finalClientName = clientSearch.trim()
    if (!finalClientName) { toast.error('Please select or type a client'); return }
    if (lineItems.some(li => !li.description)) { toast.error('All line items need a description'); return }

    const matched = customers.find(c => c.name.toLowerCase() === finalClientName.toLowerCase())
    const finalClientId = matched ? matched.id : `CUST-${Math.floor(1000 + Math.random() * 9000)}`

    setSaving(true)
    try {
      const qNum = `QT-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 999999)).padStart(6, '0')}`
      const deal = await saveDeal(
        {
          title: `Quote for ${finalClientName}`,
          customer_name: finalClientName,
          customer_id: finalClientId,
          currency,
          quote_number: qNum,
          requires_technical: false,
          status: 'draft',
          description: notes,
          is_quote_only: true,
          discount_pct: discount,
          cgst_pct: cgst,
          sgst_pct: sgst,
          igst_pct: igst,
          shipping_charge: shipping,
          notes: notes,
          terms_conditions: terms,
          validity_period: validityDays,
          items: lineItems.map((li, i) => ({
            sku: li.hsnSac || `ITEM-${i + 1}`,
            product_name: li.description,
            quantity: li.quantity,
            unit_of_measure: 'EA',
            transfer_price: 0, // Not applicable for customer quotes – vendor cost entered separately in Deal Builder
            quoted_price: li.unitPrice,
          })),
          overheads: [
            ...(discount !== 0 ? [{ label: 'Discount', amount: 0, is_percentage: true, percentage_value: -discount }] : []),
            ...(shipping > 0 ? [{ label: 'Shipping Charges', amount: shipping, is_percentage: false }] : []),
          ],
        },
        user.id
      )
      dispatch(addDeal(deal))
      toast.success(`Quote ${qNum} created successfully!`)
      navigate('/quotes')
    } catch (err) {
      console.error(err)
      toast.error('Failed to create quote')
    } finally {
      setSaving(false)
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">

      {/* ── Page Header ── */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Quote Management</span>
            <h1 className="text-xl font-bold font-display text-foreground mt-0.5">Create New Quote</h1>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/quotes')} className="h-9 text-xs">
          <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
          Back to Quotes
        </Button>
      </div>

      {/* ── Two-column layout ── */}
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">

        {/* ══ LEFT COLUMN ════════════════════════════════════════════════════ */}
        <div className="space-y-5">

          {/* Basic Information */}
          <SectionCard
            iconBg="bg-indigo-600"
            icon={<FileText className="h-5 w-5 text-white" />}
            title="Basic Information"
          >
            <div className="space-y-4">

              {/* Client */}
              <div>
                <Label required>Client</Label>
                <div className="relative" ref={clientRef}>
                  <Input
                    placeholder="Select or type client name..."
                    value={clientSearch}
                    onChange={(e) => {
                      setClientSearch(e.target.value)
                      setClientId('')
                      setClientOpen(true)
                    }}
                    onFocus={() => setClientOpen(true)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      setClientOpen(o => !o)
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${clientOpen ? 'transform rotate-180' : ''}`} />
                  </button>
                  {clientOpen && (
                    <div className="absolute z-50 mt-1 w-full bg-white dark:bg-slate-900 border border-border rounded-xl shadow-xl overflow-hidden max-h-60 overflow-y-auto">
                      {customers.filter(c => !clientSearch || c.name.toLowerCase().includes(clientSearch.toLowerCase())).length === 0 ? (
                        <p className="px-4 py-3 text-xs text-muted-foreground">No matching clients (will create new)</p>
                      ) : (
                        customers
                          .filter(c => !clientSearch || c.name.toLowerCase().includes(clientSearch.toLowerCase()))
                          .map(c => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setClientId(c.id)
                                setClientSearch(c.name)
                                setClientOpen(false)
                              }}
                              className={`w-full text-left px-4 py-2.5 text-sm hover:bg-primary/5 transition-colors ${c.id === clientId ? 'text-primary font-semibold bg-primary/5' : 'text-foreground'}`}
                            >
                              {c.name}
                            </button>
                          ))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Currency + Validity */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label required>Currency</Label>
                  <div className="relative" ref={currencyRef}>
                    <button
                      type="button"
                      onClick={() => setCurrencyOpen(o => !o)}
                      className="w-full h-11 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 shadow-sm flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                    >
                      <span className="text-foreground font-medium">{currency}</span>
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    </button>
                    {currencyOpen && (
                      <div className="absolute z-50 mt-1 w-full bg-white dark:bg-slate-900 border border-border rounded-xl shadow-xl overflow-hidden">
                        {CURRENCIES.map(c => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => { setCurrency(c); setCurrencyOpen(false) }}
                            className={`w-full text-left px-4 py-2.5 text-sm hover:bg-primary/5 transition-colors ${c === currency ? 'text-primary font-semibold bg-primary/5' : 'text-foreground'}`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <Label required>Validity Period (days)</Label>
                  <Input
                    type="number"
                    value={validityDays}
                    min={1}
                    onChange={e => setValidityDays(Number(e.target.value))}
                  />
                </div>
              </div>

              {/* Reference + Attention removed */}
            </div>
          </SectionCard>

          {/* Line Items */}
          <SectionCard
            iconBg="bg-blue-600"
            icon={<ClipboardList className="h-5 w-5 text-white" />}
            title="Line Items"
          >
            <div className="space-y-4">
              {lineItems.map((li, idx) => (
                <div
                  key={li.id}
                  className="relative border border-slate-200 dark:border-slate-700 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/40 hover:border-primary/30 hover:shadow-md transition-all duration-200"
                >
                  {/* Remove button */}
                  {lineItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(li.id)}
                      className="absolute top-3 right-3 h-7 w-7 flex items-center justify-center rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {/* Description */}
                  <div className="mb-3">
                    <Label required>Description</Label>
                    <Textarea
                      rows={3}
                      placeholder="Enter detailed item description..."
                      value={li.description}
                      onChange={e => updateItem(li.id, 'description', e.target.value)}
                    />
                  </div>

                  {/* HSN / Qty / Price / Subtotal */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <Label>HSN/SAC Code</Label>
                      <Input
                        placeholder="e.g., 8471"
                        value={li.hsnSac}
                        maxLength={10}
                        onChange={e => updateItem(li.id, 'hsnSac', e.target.value)}
                      />
                    </div>
                    <div>
                      <Label required>Quantity</Label>
                      <Input
                        type="number"
                        min={1}
                        value={li.quantity}
                        onChange={e => updateItem(li.id, 'quantity', Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <Label required>Unit Price</Label>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        value={li.unitPrice}
                        onChange={e => updateItem(li.id, 'unitPrice', Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <Label>Subtotal</Label>
                      <div className="h-11 flex items-center px-4 rounded-xl border border-primary/30 bg-primary/5 dark:bg-primary/10 text-primary font-bold text-sm">
                        {fmt(li.quantity * li.unitPrice, currency)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setLineItems(prev => [...prev, newLineItem()])}
                className="w-full flex items-center justify-center gap-2 h-11 border-2 border-dashed border-primary/30 rounded-xl text-primary text-sm font-semibold hover:border-primary/60 hover:bg-primary/5 transition-all"
              >
                <Plus className="h-4 w-4" />
                Add Item
              </button>
            </div>
          </SectionCard>

          {/* Additional Information */}
          <SectionCard
            iconBg="bg-violet-600"
            icon={<MessageSquare className="h-5 w-5 text-white" />}
            title="Additional Information"
          >
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/50">
                <Label>
                  <span className="flex items-center gap-1.5 text-blue-900 dark:text-blue-200">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Internal Notes
                  </span>
                </Label>
                <Textarea
                  rows={4}
                  placeholder="Add any additional notes..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="border-blue-300 dark:border-blue-700 mt-1"
                />
              </div>

              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50">
                <Label>
                  <span className="flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
                    <FileCheck2 className="h-3.5 w-3.5" />
                    Terms &amp; Conditions
                  </span>
                </Label>
                <Textarea
                  rows={5}
                  placeholder="Enter terms and conditions..."
                  value={terms}
                  onChange={e => setTerms(e.target.value)}
                  className="border-amber-300 dark:border-amber-700 mt-1"
                />
              </div>
            </div>
          </SectionCard>
        </div>

        {/* ══ RIGHT COLUMN — Pricing & Taxes ════════════════════════════════ */}
        <div className="lg:sticky lg:top-6 space-y-4 h-fit">
          <div className="bg-white dark:bg-slate-900 border border-border rounded-2xl shadow-sm overflow-hidden">

            {/* Header */}
            <div className="flex items-center gap-3 p-5 border-b border-border bg-emerald-50 dark:bg-emerald-950/30">
              <div className="h-10 w-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm">
                <Zap className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold text-base text-foreground">Pricing &amp; Taxes</span>
            </div>

            <div className="p-5 space-y-5">

              {/* Quick Apply Tax Rate */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                  <Zap className="h-4 w-4 text-amber-500" />
                  Quick Apply Tax Rate
                </div>
                <div className="relative" ref={presetRef}>
                  <button
                    type="button"
                    onClick={() => setPresetOpen(o => !o)}
                    className="w-full h-10 px-3 text-xs border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                  >
                    <span className="text-foreground truncate">{TAX_PRESETS[selectedPreset].label}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0 ml-1" />
                  </button>
                  {presetOpen && (
                    <div className="absolute z-50 mt-1 w-full bg-white dark:bg-slate-900 border border-border rounded-xl shadow-xl overflow-hidden">
                      {TAX_PRESETS.map((p, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => applyPreset(i)}
                          className={`w-full text-left px-4 py-2.5 text-xs hover:bg-primary/5 transition-colors ${i === selectedPreset ? 'text-primary font-semibold bg-primary/5' : 'text-foreground'}`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">Select a pre-configured tax rate or enter manually below</p>
              </div>

              {/* Discount */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Discount (%) <span className="text-muted-foreground font-normal text-xs">(negative for surcharge)</span>
                </label>
                <input
                  type="number"
                  value={discount}
                  step={0.1}
                  onChange={e => setDiscount(Number(e.target.value))}
                  className="w-full h-11 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                />
              </div>

              {/* Manual tax inputs */}
              <div>
                <div className="relative flex items-center my-1">
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
                  <span className="mx-3 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">or enter manually</span>
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-700" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">CGST (%)</label>
                  <input type="number" value={cgst} min={0} max={100} step={0.5}
                    onChange={e => setCgst(Number(e.target.value))}
                    className="w-full h-10 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">SGST (%)</label>
                  <input type="number" value={sgst} min={0} max={100} step={0.5}
                    onChange={e => setSgst(Number(e.target.value))}
                    className="w-full h-10 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">IGST (%)</label>
                <input type="number" value={igst} min={0} max={100} step={0.5}
                  onChange={e => setIgst(Number(e.target.value))}
                  className="w-full h-10 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                />
              </div>

              {/* Shipping */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Shipping Charges</label>
                <input type="number" value={shipping} min={0} step={1}
                  onChange={e => setShipping(Number(e.target.value))}
                  className="w-full h-11 px-3 text-sm border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                />
              </div>

              {/* Price Summary */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-foreground">{fmt(subtotal, currency)}</span>
                </div>
                {discount !== 0 && (
                  <div className="flex items-center justify-between text-sm bg-red-50 dark:bg-red-950/30 px-3 py-1.5 rounded-lg">
                    <span className="text-red-600">Discount:</span>
                    <span className="font-semibold text-red-600">-{fmt(discountAmt, currency)}</span>
                  </div>
                )}
                {shipping > 0 && (
                  <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                    <span>Shipping:</span>
                    <span className="font-semibold text-foreground">{fmt(shipping, currency)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sm bg-blue-50 dark:bg-blue-950/30 px-3 py-1.5 rounded-lg">
                  <span className="text-blue-700 dark:text-blue-300">Taxable Amount:</span>
                  <span className="font-semibold text-blue-700 dark:text-blue-300">{fmt(taxableAmt, currency)}</span>
                </div>
                {taxAmt > 0 && (
                  <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                    <span>Tax ({cgst + sgst + igst}%):</span>
                    <span className="font-semibold text-foreground">{fmt(taxAmt, currency)}</span>
                  </div>
                )}
              </div>

              {/* Total */}
              <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
                <span className="text-base font-bold text-emerald-800 dark:text-emerald-200">Total:</span>
                <span className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{fmt(total, currency)}</span>
              </div>

              {/* Create Quote button */}
              <button
                type="button"
                onClick={handleCreate}
                disabled={saving}
                className="w-full h-12 flex items-center justify-center gap-2.5 rounded-xl font-bold text-sm text-white bg-slate-800 hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600 shadow-md hover:shadow-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Rocket className="h-4.5 w-4.5" />
                {saving ? 'Creating Quote...' : '🚀 Create Quote'}
              </button>

              {/* Save draft link */}
              <p className="text-center text-[11px] text-muted-foreground">
                Quote will be saved as a <strong>draft</strong> — you can submit it for approval later.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
