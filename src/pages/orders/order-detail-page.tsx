import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuthStore } from '@/stores/auth-store'
import { fetchOrderById, saveOrder } from '@/services/orders-service'
import type { Order, OrderChecklist } from '@/types'
import { formatCurrency } from '@/lib/utils'
import { toast } from 'sonner'
import {
  ShieldAlert,
  ClipboardCheck,
  FileSpreadsheet,
  Package,
  ArrowLeft,
  FileText,
  Upload,
  Download,
  Trash2,
  Printer,
  Eye,
  CheckCircle2,
  Clock,
  ExternalLink,
  Calendar,
  Plus,
  Truck
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

const VENDOR_DETAILS = [
  {
    name: 'REDINGTON LIMITED',
    contactPerson: 'Procurement Desk',
    email: 'procurement@redington.co.in',
    phone: '+91 99000 12345',
    address: 'Redington Tower, Plot No 95, Chennai, Tamil Nadu 600032'
  },
  {
    name: 'India Electronics Corp',
    contactPerson: 'Amit Sharma',
    email: 'amit@indiaelections.com',
    phone: '+91 98765 43210',
    address: '12, MG Road, Industrial Area, Bangalore, Karnataka 560001'
  },
  {
    name: 'Dell Technologies',
    contactPerson: 'Dell Commercial Support',
    email: 'sales@dell.com',
    phone: '+91 80 2510 8000',
    address: 'Dell Campus, Divyasree Greens, Bangalore, Karnataka 560071'
  },
  {
    name: 'HP Enterprise',
    contactPerson: 'HPE Sales Desk',
    email: 'hpe.sales@hpe.com',
    phone: '+91 80 4333 4000',
    address: 'HPE India, 24th Main Rd, HSR Layout, Bangalore, Karnataka 560102'
  },
  {
    name: 'Ingram Micro',
    contactPerson: 'Ingram Order Desk',
    email: 'order.in@ingrammicro.com',
    phone: '+91 22 5556 6000',
    address: 'Ingram Micro India, Godrej Coliseum, Mumbai, Maharashtra 400022'
  }
]

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)!
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)

  const [searchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const initialTab = (tabParam as 'commercials' | 'checklist') || 'commercials'

  const [activeTab, setActiveTab] = useState<'commercials' | 'checklist'>(initialTab)
  const [saving, setSaving] = useState(false)
  const [viewingVendorPo, setViewingVendorPo] = useState(false)
  const [viewingCustomerPo, setViewingCustomerPo] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Generate Vendor PO Dialog & Form States
  const [isGeneratePoOpen, setIsGeneratePoOpen] = useState(false)

  const handlePrintPo = () => {
    const el = document.getElementById('printable-po')
    if (!el) return
    const printWindow = window.open('', '_blank', 'width=900,height=700')
    if (!printWindow) return
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Purchase Order</title>
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body { font-family: Inter, system-ui, sans-serif; font-size: 11px; background: white; color: black; padding: 24px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { padding: 8px 12px; }
            thead tr { border-bottom: 2px solid #1e1b4b; background: rgba(238,242,255,0.3); color: #1e1b4b; font-weight: 700; }
            tbody tr { border-bottom: 1px solid #f1f5f9; }
            .border-b { border-bottom: 1px solid #e2e8f0; padding-bottom: 24px; margin-bottom: 24px; }
            .border-t-2 { border-top: 2px solid #1e1b4b; padding-top: 16px; margin-top: 16px; }
            .border-t { border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 16px; }
            .flex { display: flex; }
            .justify-between { justify-content: space-between; }
            .justify-end { justify-content: flex-end; }
            .items-start { align-items: flex-start; }
            .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
            .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
            .space-y > * + * { margin-top: 8px; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .text-indigo { color: #3730a3; }
            .text-muted { color: #64748b; }
            .font-bold { font-weight: 700; }
            .font-semibold { font-weight: 600; }
            .text-xl { font-size: 18px; }
            .text-sm { font-size: 13px; }
            .text-xs { font-size: 11px; }
            .text-xxs { font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; }
            .bg-highlight { background: rgba(238,242,255,0.4); padding: 8px; border-radius: 4px; }
            .bg-details { background: rgba(248,250,252,0.5); padding: 16px; border-radius: 8px; }
            .sig-line { border-bottom: 1px solid #94a3b8; width: 192px; height: 48px; margin: 0 auto 8px; display: flex; align-items: flex-end; justify-content: center; color: #94a3b8; font-style: italic; font-size: 9px; }
            .sig-block { text-align: center; }
            .pre-wrap { white-space: pre-wrap; }
            .mt-1 { margin-top: 4px; }
            .mt-8 { margin-top: 32px; }
          </style>
        </head>
        <body>${el.innerHTML}</body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => { printWindow.print() }, 400)
  }

  const [selectedVendorIdx, setSelectedVendorIdx] = useState('')
  const [formSupplierName, setFormSupplierName] = useState('')
  const [formContactPerson, setFormContactPerson] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formOem, setFormOem] = useState('')
  const [formPaymentTerms, setFormPaymentTerms] = useState('')
  const [formExpectedDeliveryDate, setFormExpectedDeliveryDate] = useState('')
  const [formVendorAddress, setFormVendorAddress] = useState('')
  const [formItems, setFormItems] = useState<Array<{ product_name: string, quantity: number, transfer_price: number }>>([])
  const [formDiscountPct, setFormDiscountPct] = useState(0)
  const [formCgstPct, setFormCgstPct] = useState(9)
  const [formSgstPct, setFormSgstPct] = useState(9)
  const [formIgstPct, setFormIgstPct] = useState(0)
  const [formShipping, setFormShipping] = useState(0)
  const [formNotes, setFormNotes] = useState('')
  const [formTerms, setFormTerms] = useState('')

  const handleFormItemChange = (index: number, field: string, value: any) => {
    const updated = [...formItems]
    updated[index] = {
      ...updated[index],
      [field]: field === 'product_name' ? value : Number(value) || 0
    }
    setFormItems(updated)
  }

  const handleFormAddItem = () => {
    setFormItems([...formItems, { product_name: '', quantity: 1, transfer_price: 0 }])
  }

  const handleFormRemoveItem = (index: number) => {
    if (formItems.length === 1) {
      toast.error('At least one item is required.')
      return
    }
    setFormItems(formItems.filter((_, i) => i !== index))
  }

  const formSubtotal = formItems.reduce((sum, item) => sum + (item.quantity * item.transfer_price), 0)
  const formDiscountAmount = formSubtotal * (formDiscountPct / 100)
  const formDiscountedSubtotal = formSubtotal - formDiscountAmount
  const formCgstAmount = formDiscountedSubtotal * (formCgstPct / 100)
  const formSgstAmount = formDiscountedSubtotal * (formSgstPct / 100)
  const formIgstAmount = formDiscountedSubtotal * (formIgstPct / 100)
  const formTotal = formDiscountedSubtotal + formCgstAmount + formSgstAmount + formIgstAmount + Number(formShipping)

  // Local state for editing checklist
  const [checklist, setChecklist] = useState<OrderChecklist>({
    customer_po_received_sales: false,
    customer_po_received_finance: false,
    customer_po_received_remarks: '',

    commercials_validated_sales: false,
    commercials_validated_finance: false,
    commercials_validated_remarks: '',

    supplier_quote_approved_sales: false,
    supplier_quote_approved_finance: false,
    supplier_quote_approved_remarks: '',

    supplier_po_released_sales: false,
    supplier_po_released_finance: false,
    supplier_po_released_remarks: '',

    advance_payment_made_sales: false,
    advance_payment_made_finance: false,
    advance_payment_made_remarks: '',

    order_acknowledged_sales: false,
    order_acknowledged_finance: false,
    order_acknowledged_remarks: '',
  })

  useEffect(() => {
    const loadOrder = async () => {
      if (!id) return
      setLoading(true)
      try {
        const data = await fetchOrderById(id)
        if (data) {
          setOrder(data)
          setChecklist(data.checklist)
        } else {
          toast.error('Order not found')
          navigate('/orders')
        }
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    loadOrder()
  }, [id, navigate])

  const handleSaveChecklist = async () => {
    if (!order) return
    setSaving(true)
    const toastId = toast.loading('Saving checklist changes...')
    try {
      const updated = await saveOrder({
        ...order,
        checklist
      }, user.id)
      setOrder(updated)
      toast.success('Pre-execution checklist updated successfully.', { id: toastId })
      navigate('/orders/dispatch')
    } catch (e: any) {
      console.error(e)
      toast.error('Failed to save checklist.', { id: toastId })
    } finally {
      setSaving(false)
    }
  }



  const handleVendorSelectChange = (idxStr: string) => {
    setSelectedVendorIdx(idxStr)
    if (idxStr === '') {
      return
    }
    const idx = Number(idxStr)
    const vendor = VENDOR_DETAILS[idx]
    if (vendor) {
      setFormSupplierName(vendor.name)
      setFormContactPerson(vendor.contactPerson)
      setFormEmail(vendor.email)
      setFormPhone(vendor.phone)
      setFormVendorAddress(vendor.address)
      if (vendor.name.includes('REDINGTON')) setFormOem('Generic')
      else if (vendor.name.includes('India Electronics')) setFormOem('Generic')
      else if (vendor.name.includes('Dell')) setFormOem('Dell')
      else if (vendor.name.includes('HP')) setFormOem('HPE')
      else if (vendor.name.includes('Ingram')) setFormOem('Generic')
    }
  }

  const openGeneratePoDialog = () => {
    if (!order) return
    setFormSupplierName(order.supplier_name || '')
    setFormContactPerson(order.contact_person || '')
    setFormEmail(order.email || '')
    setFormPhone(order.phone || '')
    setFormOem(order.oem || '')
    setFormPaymentTerms(order.payment_terms || '')
    setFormExpectedDeliveryDate(order.expected_delivery_date || '')

    // Auto-fill address if empty and supplier matches a pre-defined vendor
    let matchedAddress = order.vendor_address || ''
    if (!matchedAddress && order.supplier_name) {
      const found = VENDOR_DETAILS.find(v => v.name.toLowerCase() === order.supplier_name.toLowerCase())
      if (found) {
        matchedAddress = found.address
      }
    }
    setFormVendorAddress(matchedAddress)

    // Set selected vendor index if exists
    const idx = VENDOR_DETAILS.findIndex(v => v.name.toLowerCase() === order.supplier_name.toLowerCase())
    setSelectedVendorIdx(idx !== -1 ? String(idx) : '')

    // Initialize items, calculations, notes, terms
    setFormItems(order.items ? order.items.map(item => ({
      product_name: item.product_name,
      quantity: item.quantity,
      transfer_price: item.transfer_price
    })) : [])
    setFormDiscountPct(order.discount_pct || 0)
    setFormCgstPct(order.cgst_pct || 9)
    setFormSgstPct(order.sgst_pct || 9)
    setFormIgstPct(order.igst_pct || 0)
    setFormShipping(order.shipping_charge || 0)
    setFormNotes(order.notes || '')
    setFormTerms(order.terms_conditions || "Payment Terms: Net 30 days\nDelivery: 7-10 business days\nWarranty: 1 year manufacturer warranty")

    setIsGeneratePoOpen(true)
  }

  const handleGenerateVendorPoSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!order) return
    if (!formSupplierName.trim()) {
      toast.error('Please enter supplier/vendor name.')
      return
    }
    if (formItems.some(item => !item.product_name.trim())) {
      toast.error('Please enter product description for all items.')
      return
    }
    if (formItems.some(item => item.quantity <= 0 || item.transfer_price <= 0)) {
      toast.error('Quantity and Unit Price must be greater than 0.')
      return
    }

    setSaving(true)
    const toastId = toast.loading('Generating Vendor PO...')
    const poNum = `PO-${order.order_number.replace('ORD-', '')}`
    try {
      const updated = await saveOrder({
        ...order,
        supplier_name: formSupplierName,
        contact_person: formContactPerson,
        email: formEmail,
        phone: formPhone,
        oem: formOem,
        payment_terms: formPaymentTerms,
        expected_delivery_date: formExpectedDeliveryDate,
        vendor_address: formVendorAddress,
        vendor_po_generated_at: new Date().toISOString(),
        vendor_po_number: poNum,
        items: formItems,
        discount_pct: formDiscountPct,
        cgst_pct: formCgstPct,
        sgst_pct: formSgstPct,
        igst_pct: formIgstPct,
        shipping_charge: formShipping,
        notes: formNotes,
        terms_conditions: formTerms,
        quoted_value: formTotal
      }, user.id)
      setOrder(updated)
      toast.success(`Vendor PO ${poNum} generated!`, { id: toastId })
      setIsGeneratePoOpen(false)
      setViewingVendorPo(true)
    } catch (err: any) {
      console.error(err)
      toast.error('Failed to generate Vendor PO.', { id: toastId })
    } finally {
      setSaving(false)
    }
  }

  const handleCustomerPoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !order) return
    if (file.size > 800 * 1024) {
      toast.error('File is too large. Please upload a file smaller than 800KB.')
      return
    }

    const reader = new FileReader()
    reader.onloadend = async () => {
      const dataUrl = reader.result as string
      setSaving(true)
      const toastId = toast.loading('Uploading Customer PO...')
      try {
        const updated = await saveOrder({
          ...order,
          customer_po_file: {
            name: file.name,
            size: file.size,
            type: file.type,
            uploaded_at: new Date().toISOString(),
            dataUrl
          }
        }, user.id)
        setOrder(updated)
        toast.success('Customer PO uploaded and saved successfully.', { id: toastId })
      } catch (err: any) {
        console.error(err)
        toast.error(err.message || 'Failed to upload customer PO.', { id: toastId })
      } finally {
        setSaving(false)
      }
    }
    reader.readAsDataURL(file)
  }

  const handleCustomerPoDelete = async () => {
    if (!order) return
    setSaving(true)
    const toastId = toast.loading('Removing Customer PO...')
    try {
      const updatedChecklist = {
        ...checklist,
        customer_po_received_sales: false,
        customer_po_received_finance: false
      }
      const updated = await saveOrder({
        ...order,
        customer_po_file: null,
        checklist: updatedChecklist
      }, user.id)
      setOrder(updated)
      setChecklist(updatedChecklist)
      toast.success('Customer PO removed successfully.', { id: toastId })
    } catch (err: any) {
      console.error(err)
      toast.error('Failed to remove Customer PO.', { id: toastId })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="bg-card border border-border rounded-lg h-96 animate-pulse shadow-sm" />
  }

  if (!order) return null

  // Standalone PO details view
  if (order.is_standalone) {
    return (
      <div className="space-y-6">
        {/* Back and actions */}
        <div className="flex items-center justify-between print:hidden">
          <Button variant="outline" size="sm" onClick={() => navigate('/orders')} className="h-8 text-xs font-semibold">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back to Orders
          </Button>
          <div className="flex gap-2">
            <Button
              onClick={() => window.print()}
              size="sm"
              className="text-xs font-semibold gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer animate-none"
            >
              <Printer className="h-4 w-4" />
              Print Purchase Order
            </Button>
          </div>
        </div>

        {/* Hero Header */}
        <div className="bg-card border border-border rounded-lg shadow-sm p-4 flex items-center gap-3 print:hidden">
          <div className="h-10 w-10 rounded bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              Standalone Purchase Order • {order.supplier_name}
            </span>
            <h1 className="text-xl font-bold font-display text-foreground">{order.title}</h1>
          </div>
        </div>

        {/* The PO Sheet */}
        <div id="printable-po" className="p-8 bg-white border border-border rounded-lg text-black space-y-6 text-left">
          <style dangerouslySetInnerHTML={{
            __html: `
            @media print {
              body * {
                visibility: hidden;
              }
              #printable-po, #printable-po * {
                visibility: visible;
              }
              #printable-po {
                position: absolute;
                left: 0;
                top: 0;
                width: 100%;
                background: white !important;
                color: black !important;
                padding: 24px;
              }
            }
          `}} />

          {/* Letterhead Header */}
          <div className="flex justify-between items-start border-b pb-6">
            <div className="flex items-start gap-4">
              <img
                src="https://framerusercontent.com/images/AlNvsxkJzF8SFWwwytH2xsnL8uM.png"
                alt="Aicera Logo"
                className="h-8 w-8 rounded object-contain shrink-0"
              />
              <div className="space-y-1">
                <div className="text-xl font-bold tracking-tight text-indigo-900 font-display">
                  Aicera Systems Pvt Ltd
                </div>
                <div className="text-[10px] text-muted-foreground max-w-[250px] leading-relaxed">
                  sales@aicera.co.in | 9945073777 | GSTIN: 29AAXCA8339E1Z1<br />
                  224, Bannerghatta Rd, Near Arekere Gate, Arekere, Bengaluru - 560 076
                </div>
              </div>
            </div>

            <div className="text-right space-y-1">
              <h1 className="text-xl font-bold uppercase text-indigo-900 tracking-wider">Purchase Order</h1>
              <div className="text-xs">
                <p><span className="text-muted-foreground font-semibold">PO Number:</span> <strong className="text-black font-mono">{order.order_number}</strong></p>
                <p><span className="text-muted-foreground font-semibold">Date:</span> <span className="font-medium">{new Date(order.created_at).toLocaleDateString()}</span></p>
              </div>
            </div>
          </div>

          {/* Address Grid */}
          <div className="grid grid-cols-2 gap-6 text-xs border-b pb-6">
            <div className="space-y-1">
              <span className="font-bold text-indigo-900 uppercase tracking-wide text-[10px]">Vendor/Supplier</span>
              <p className="font-bold text-sm">{order.supplier_name}</p>
              <div className="text-muted-foreground leading-normal mt-1 animate-none">
                {order.contact_person && <p>Contact: {order.contact_person}</p>}
                {order.email && <p>Email: {order.email}</p>}
                {order.phone && <p>Phone: {order.phone}</p>}
                {order.vendor_address && <p className="mt-1 whitespace-pre-wrap">Address: {order.vendor_address}</p>}
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-bold text-indigo-900 uppercase tracking-wide text-[10px]">Deliver / Bill To</span>
              <p className="font-bold text-sm">Aicera Systems Pvt Ltd</p>
              <div className="text-muted-foreground leading-normal mt-1">
                224, Bannerghatta Rd, Near Arekere Gate,<br />
                Arekere, Bengaluru, Karnataka 560 076<br />
                GSTIN: 29AAFCA8891C1ZP
              </div>
            </div>
          </div>

          {/* Details */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs border-b pb-6 bg-slate-50/50 p-4 rounded-lg">
            <div>
              <span className="text-muted-foreground font-semibold block text-[10px]">Expected Delivery Date</span>
              <span className="font-bold text-foreground mt-0.5 block">{order.expected_delivery_date || 'N/A'}</span>
            </div>
            <div>
              <span className="text-muted-foreground font-semibold block text-[10px]">Payment Terms</span>
              <span className="font-bold text-foreground mt-0.5 block">{order.payment_terms || 'N/A'}</span>
            </div>
            <div>
              <span className="text-muted-foreground font-semibold block text-[10px]">OEM Brand</span>
              <span className="font-bold text-foreground mt-0.5 block">{order.oem || 'N/A'}</span>
            </div>
            <div>
              <span className="text-muted-foreground font-semibold block text-[10px]">Created By</span>
              <span className="font-bold text-foreground mt-0.5 block">{order.sales_rep_name}</span>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="space-y-2">
            <span className="font-bold text-indigo-900 uppercase tracking-wide text-[10px]">Purchase Itemized Details</span>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-indigo-950 font-bold bg-indigo-50/30 text-indigo-950">
                  <th className="p-3 w-12 text-center font-bold">#</th>
                  <th className="p-3 font-bold">Product Description</th>
                  <th className="p-3 text-center w-16 font-bold">Qty</th>
                  <th className="p-3 text-right w-32 font-bold">Unit Price (₹)</th>
                  <th className="p-3 text-right w-36 font-bold">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {order.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/20">
                    <td className="p-3 text-center text-muted-foreground font-mono">{idx + 1}</td>
                    <td className="p-3">
                      <span className="font-bold text-slate-900">{item.product_name}</span>
                    </td>
                    <td className="p-3 text-center font-bold text-slate-800">{item.quantity}</td>
                    <td className="p-3 text-right text-slate-700">{formatCurrency(item.transfer_price)}</td>
                    <td className="p-3 text-right font-bold text-slate-900">
                      {formatCurrency(item.transfer_price * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cost Summary Calculations */}
          {(() => {
            const subtotal = order.items.reduce((sum, item) => sum + (item.quantity * item.transfer_price), 0)
            const discountPct = order.discount_pct || 0
            const discountAmount = subtotal * (discountPct / 100)
            const discountedSubtotal = subtotal - discountAmount
            const cgstPct = order.cgst_pct || 0
            const sgstPct = order.sgst_pct || 0
            const igstPct = order.igst_pct || 0
            const shipping = order.shipping_charge || 0

            const cgstAmount = discountedSubtotal * (cgstPct / 100)
            const sgstAmount = discountedSubtotal * (sgstPct / 100)
            const igstAmount = discountedSubtotal * (igstPct / 100)
            const total = discountedSubtotal + cgstAmount + sgstAmount + igstAmount + shipping

            return (
              <div className="flex justify-end pt-4 border-t-2 border-indigo-900">
                <div className="w-80 text-xs space-y-2">
                  <div className="flex justify-between font-semibold border-b pb-1">
                    <span className="text-muted-foreground">Subtotal Cost:</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {discountPct > 0 && (
                    <div className="flex justify-between font-semibold border-b pb-1 text-red-600">
                      <span>Discount ({discountPct}%):</span>
                      <span>-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}
                  {cgstPct > 0 && (
                    <div className="flex justify-between font-semibold border-b pb-1">
                      <span className="text-muted-foreground">CGST ({cgstPct}%):</span>
                      <span>{formatCurrency(cgstAmount)}</span>
                    </div>
                  )}
                  {sgstPct > 0 && (
                    <div className="flex justify-between font-semibold border-b pb-1">
                      <span className="text-muted-foreground">SGST ({sgstPct}%):</span>
                      <span>{formatCurrency(sgstAmount)}</span>
                    </div>
                  )}
                  {igstPct > 0 && (
                    <div className="flex justify-between font-semibold border-b pb-1">
                      <span className="text-muted-foreground">IGST ({igstPct}%):</span>
                      <span>{formatCurrency(igstAmount)}</span>
                    </div>
                  )}
                  {shipping > 0 && (
                    <div className="flex justify-between font-semibold border-b pb-1">
                      <span className="text-muted-foreground">Shipping:</span>
                      <span>{formatCurrency(shipping)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-indigo-900 bg-indigo-50/40 p-2 rounded">
                    <span>Grand Total Cost (INR):</span>
                    <span>{formatCurrency(total)}</span>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Notes and Terms & Conditions */}
          {(order.notes || order.terms_conditions) && (
            <div className="grid grid-cols-2 gap-6 pt-4 border-t text-[10px]">
              <div>
                <span className="font-bold text-indigo-900 block uppercase tracking-wide">Notes</span>
                <p className="text-muted-foreground mt-1 whitespace-pre-wrap">{order.notes || 'N/A'}</p>
              </div>
              <div>
                <span className="font-bold text-indigo-900 block uppercase tracking-wide">Terms &amp; Conditions</span>
                <p className="text-muted-foreground mt-1 whitespace-pre-wrap">{order.terms_conditions || 'N/A'}</p>
              </div>
            </div>
          )}

          {/* Signature Area */}
          <div className="grid grid-cols-2 gap-12 pt-16 text-center text-xs">
            <div className="space-y-4">
              <div className="border-b w-48 mx-auto h-12 flex items-end justify-center text-muted-foreground italic text-[10px]">
                Generated Electronically
              </div>
              <p className="font-bold text-slate-800">Authorized Procurement Agent</p>
              <p className="text-[10px] text-muted-foreground">Aicera Systems Pvt Ltd</p>
            </div>
            <div className="space-y-4">
              <div className="border-b w-48 mx-auto h-12"></div>
              <p className="font-bold text-slate-800">Supplier Acknowledgment</p>
              <p className="text-[10px] text-muted-foreground">Sign and Return for Acceptance</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Role gating variables
  const isSalesRepOrAdmin = user.role === 'sales_rep' || user.role === 'admin'
  const isFinanceOrAdmin = user.role === 'finance' || user.role === 'admin'
  const isReadOnly = user.role !== 'sales_rep' && user.role !== 'finance' && user.role !== 'admin'

  return (
    <div className="space-y-6">
      {/* Back to list */}
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" onClick={() => navigate('/orders')} className="h-8 text-xs font-semibold">
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Back to Orders
        </Button>
        <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
          Order Identity: {order.order_number}
        </span>
      </div>

      {/* Hero Header */}
      <div className="bg-card border border-border rounded-lg shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Order worksheet • {order.customer_name}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <h1 className="text-xl font-bold font-display text-foreground">{order.title}</h1>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs list (custom local state implementation for extreme safety and style) */}
      <div className="flex border-b border-border/60 gap-1.5 overflow-x-auto pb-1 text-xs text-left">
        <button
          onClick={() => setActiveTab('commercials')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold transition-all rounded-t-lg border-b-2 hover:bg-muted/30 cursor-pointer ${activeTab === 'commercials'
              ? 'border-primary text-primary bg-primary/5'
              : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>1. Commercial Order worksheet</span>
        </button>
        <button
          onClick={() => setActiveTab('checklist')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold transition-all rounded-t-lg border-b-2 hover:bg-muted/30 cursor-pointer ${activeTab === 'checklist'
              ? 'border-primary text-primary bg-primary/5'
              : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
        >
          <ClipboardCheck className="h-4 w-4" />
          <span>2. Pre-Execution Checklist</span>
        </button>
      </div>

      {/* Tab Contents */}
      <div className="mt-4 transition-all duration-300">

        {/* Tab 1: Commercial Details */}
        {activeTab === 'commercials' && (
          <div className="space-y-6">
            {/* Meta values */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-card border border-border rounded-lg p-5 shadow-sm space-y-3">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Quote Commercials</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Quote Number:</span>
                    <span className="font-bold text-foreground">{order.quote_number || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Deal Reference:</span>
                    <span className="font-semibold text-muted-foreground font-mono text-[10px]">{order.deal_number}</span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">OEM:</span>
                    <span className="font-bold text-blue-700 bg-blue-50 border border-blue-100 px-1.5 py-0.2 rounded text-[10px]">
                      {order.oem || 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Sales Rep Account:</span>
                    <span className="font-semibold text-foreground">{order.sales_rep_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Order Initialized:</span>
                    <span className="font-semibold text-foreground">{new Date(order.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-5 shadow-sm space-y-3">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Supplier &amp; Distributor Details</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Supplier Name:</span>
                    <span className="font-semibold text-foreground">{order.supplier_name || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Contact:</span>
                    <span className="font-semibold text-foreground">{order.contact_person || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Email:</span>
                    <span className="font-semibold text-foreground truncate max-w-[150px]">{order.email || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Phone:</span>
                    <span className="font-semibold text-foreground">{order.phone || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Quoted Value:</span>
                    <span className="font-semibold text-foreground">{order.quoted_value ? formatCurrency(order.quoted_value) : 'N/A'}</span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Payment Terms:</span>
                    <span className="font-semibold text-foreground">{order.payment_terms || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Expected Delivery:</span>
                    <span className="font-semibold text-foreground">{order.expected_delivery_date || 'N/A'}</span>
                  </div>
                </div>

                {/* Generate / Preview PO option */}
                <div className="mt-4 pt-3 border-t border-border/40">
                  {order.vendor_po_number ? (
                    <div className="bg-indigo-50 border border-indigo-100 rounded-md p-3 space-y-2 text-left">
                      <span className="text-[10px] font-bold text-indigo-900 block uppercase tracking-wide">Generated Vendor PO</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-700">{order.vendor_po_number}</span>
                        <span className="text-[9px] text-muted-foreground">• {new Date(order.vendor_po_generated_at || '').toLocaleDateString()}</span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setViewingVendorPo(true)}
                        className="w-full h-8 text-[10px] font-semibold flex items-center justify-center gap-1 border border-indigo-200 text-indigo-700 bg-white hover:bg-indigo-50/50 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview Purchase Order
                      </Button>
                    </div>
                  ) : (
                    <div>
                      {isSalesRepOrAdmin ? (
                        <Button
                          type="button"
                          onClick={openGeneratePoDialog}
                          className="w-full h-9 text-xs font-semibold flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-sm"
                        >
                          <Printer className="h-4 w-4" />
                          Generate Vendor PO
                        </Button>
                      ) : (
                        <div className="text-[10px] text-muted-foreground italic text-center py-2 bg-slate-50/50 border border-slate-100 rounded">
                          Vendor PO not yet generated
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-5 shadow-sm space-y-3">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Commercial Summary</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Total Revenue:</span>
                    <span className="font-bold text-foreground">
                      {formatCurrency(order.items.reduce((sum, item) => sum + item.quoted_price * item.quantity, 0))}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-border/30 pb-1.5">
                    <span className="text-muted-foreground">Total Cost Structure:</span>
                    <span className="font-semibold text-muted-foreground">
                      {formatCurrency(order.items.reduce((sum, item) => sum + item.transfer_price * item.quantity, 0))}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Fulfillment Status:</span>
                    <span className="font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-1.5 py-0.2 rounded text-[10px]">
                      Operational
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Line items table */}
            <div className="bg-card border border-border rounded-lg shadow-sm p-5 space-y-3">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">Order Items List</h3>
              <div className="border border-border/50 rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border/50 text-[10px] font-bold text-muted-foreground uppercase">
                      <th className="p-3">Product Name / SKU *</th>
                      <th className="p-3">Quantity</th>
                      <th className="p-3 text-right">Transfer Price (TP)</th>
                      <th className="p-3 text-right">Quoted Price (QP)</th>
                      <th className="p-3 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-medium">
                    {order.items.map((item, i) => (
                      <tr key={i} className="hover:bg-muted/10">
                        <td className="p-3">
                          <span className="font-bold text-foreground">{item.product_name}</span>
                          <span className="block text-[10px] text-muted-foreground mt-0.5">SKU: {item.sku}</span>
                        </td>
                        <td className="p-3 text-foreground">{item.quantity}</td>
                        <td className="p-3 text-right text-muted-foreground">{formatCurrency(item.transfer_price)}</td>
                        <td className="p-3 text-right text-foreground">{formatCurrency(item.quoted_price)}</td>
                        <td className="p-3 text-right text-foreground font-bold">
                          {formatCurrency(item.quoted_price * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pr-1">
              <Button onClick={() => setActiveTab('checklist')} size="sm" className="h-9 font-semibold text-xs px-4">
                Proceed to Checklist
              </Button>
            </div>
          </div>
        )}

        {/* Tab 2: Pre-Execution Checklist */}
        {activeTab === 'checklist' && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-lg shadow-sm p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-border/50 pb-3 gap-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Order Commercial Check-list</h3>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Dual-authorization requirements for order validation before purchase release.</p>
                </div>
                {isReadOnly && (
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded flex items-center gap-1.5 shrink-0">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Read Only (Authorized for Sales Rep / Finance)
                  </span>
                )}
              </div>

              {/* Grid table */}
              <div className="border border-border/50 rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/40 border-b border-border/50 text-[10px] font-bold text-muted-foreground uppercase">
                      <th className="p-3 w-1/3">Checklist Item</th>
                      <th className="p-3 text-center w-24">Sales</th>
                      <th className="p-3 text-center w-24">Finance</th>
                      <th className="p-3">Remarks / References</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 font-medium text-xs">
                    {/* Item 1: Customer PO Received */}
                    <tr className="hover:bg-muted/10">
                      <td className="p-3 font-semibold text-foreground">
                        <div className="flex flex-col gap-0.5">
                          <span>Customer PO Received</span>
                          {!order.customer_po_file && (
                            <span className="text-[9px] font-semibold text-amber-600 animate-pulse">
                              (Upload PO file to unlock check-off)
                            </span>
                          )}
                        </div>
                        {order.customer_po_file ? (
                          <div className="flex flex-col gap-1 mt-1 text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-100 rounded p-1.5 font-normal w-fit">
                            <span className="font-bold flex items-center gap-1">
                              <FileText className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate max-w-[120px]">{order.customer_po_file.name}</span>
                            </span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <button
                                type="button"
                                onClick={() => setViewingCustomerPo(true)}
                                className="text-primary hover:underline font-bold text-[9px] flex items-center gap-0.5 cursor-pointer"
                              >
                                <Eye className="h-2.5 w-2.5" /> View
                              </button>
                              {isSalesRepOrAdmin && (
                                <button
                                  type="button"
                                  onClick={handleCustomerPoDelete}
                                  className="text-red-600 hover:underline font-bold text-[9px] flex items-center gap-0.5 cursor-pointer"
                                >
                                  <Trash2 className="h-2.5 w-2.5" /> Delete
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="mt-1">
                            {isSalesRepOrAdmin ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => fileInputRef.current?.click()}
                                  className="inline-flex items-center gap-1 text-[9px] font-bold text-sky-600 hover:text-sky-700 border border-sky-200 bg-sky-50/50 hover:bg-sky-50 px-1.5 py-0.5 rounded cursor-pointer transition-colors"
                                >
                                  <Upload className="h-2.5 w-2.5" /> Attach PO File
                                </button>
                                <input
                                  type="file"
                                  ref={fileInputRef}
                                  onChange={handleCustomerPoUpload}
                                  className="hidden"
                                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                                />
                              </>
                            ) : (
                              <span className="text-[10px] text-muted-foreground italic font-normal">No document uploaded</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isSalesRepOrAdmin || !order.customer_po_file}
                          title={!order.customer_po_file ? "Please upload Customer PO first" : ""}
                          checked={checklist.customer_po_received_sales}
                          onChange={(e) => setChecklist({ ...checklist, customer_po_received_sales: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isFinanceOrAdmin || !order.customer_po_file}
                          title={!order.customer_po_file ? "Please upload Customer PO first" : ""}
                          checked={checklist.customer_po_received_finance}
                          onChange={(e) => setChecklist({ ...checklist, customer_po_received_finance: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3">
                        <Input
                          value={checklist.customer_po_received_remarks}
                          disabled={isReadOnly}
                          onChange={(e) => setChecklist({ ...checklist, customer_po_received_remarks: e.target.value })}
                          className="h-8 text-xs bg-slate-50/50"
                          placeholder="e.g. PO Number references"
                        />
                      </td>
                    </tr>

                    {/* Item 2: Commercials Validated */}
                    <tr className="hover:bg-muted/10">
                      <td className="p-3 font-semibold text-foreground">Commercials Validated</td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isSalesRepOrAdmin}
                          checked={checklist.commercials_validated_sales}
                          onChange={(e) => setChecklist({ ...checklist, commercials_validated_sales: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isFinanceOrAdmin}
                          checked={checklist.commercials_validated_finance}
                          onChange={(e) => setChecklist({ ...checklist, commercials_validated_finance: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3">
                        <Input
                          value={checklist.commercials_validated_remarks}
                          disabled={isReadOnly}
                          onChange={(e) => setChecklist({ ...checklist, commercials_validated_remarks: e.target.value })}
                          className="h-8 text-xs bg-slate-50/50"
                          placeholder="e.g. Approved"
                        />
                      </td>
                    </tr>

                    {/* Item 3: Supplier Quote Approved */}
                    <tr className="hover:bg-muted/10">
                      <td className="p-3 font-semibold text-foreground">Supplier Quote Approved</td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isSalesRepOrAdmin}
                          checked={checklist.supplier_quote_approved_sales}
                          onChange={(e) => setChecklist({ ...checklist, supplier_quote_approved_sales: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isFinanceOrAdmin}
                          checked={checklist.supplier_quote_approved_finance}
                          onChange={(e) => setChecklist({ ...checklist, supplier_quote_approved_finance: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3">
                        <Input
                          value={checklist.supplier_quote_approved_remarks}
                          disabled={isReadOnly}
                          onChange={(e) => setChecklist({ ...checklist, supplier_quote_approved_remarks: e.target.value })}
                          className="h-8 text-xs bg-slate-50/50"
                          placeholder="Remarks"
                        />
                      </td>
                    </tr>

                    {/* Item 4: Supplier PO Released */}
                    <tr className="hover:bg-muted/10">
                      <td className="p-3 font-semibold text-foreground">
                        <div className="flex flex-col gap-0.5 text-left">
                          <span>Supplier PO Released</span>
                          {order.vendor_po_number ? (
                            <span className="text-[9px] font-bold text-emerald-600">
                              (Vendor PO: {order.vendor_po_number})
                            </span>
                          ) : (
                            <span className="text-[9px] font-semibold text-amber-600">
                              (Generate Vendor PO in Supplier Details to unlock check-off)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isSalesRepOrAdmin || !order.vendor_po_number}
                          title={!order.vendor_po_number ? "Please generate Vendor PO first" : ""}
                          checked={checklist.supplier_po_released_sales}
                          onChange={(e) => setChecklist({ ...checklist, supplier_po_released_sales: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isFinanceOrAdmin || !order.vendor_po_number}
                          title={!order.vendor_po_number ? "Please generate Vendor PO first" : ""}
                          checked={checklist.supplier_po_released_finance}
                          onChange={(e) => setChecklist({ ...checklist, supplier_po_released_finance: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3">
                        <Input
                          value={checklist.supplier_po_released_remarks}
                          disabled={isReadOnly}
                          onChange={(e) => setChecklist({ ...checklist, supplier_po_released_remarks: e.target.value })}
                          className="h-8 text-xs bg-slate-50/50"
                          placeholder="e.g. PO Number reference"
                        />
                      </td>
                    </tr>

                    {/* Item 5: Advance Payment Made */}
                    <tr className="hover:bg-muted/10">
                      <td className="p-3 font-semibold text-foreground">Advance Payment Made</td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isSalesRepOrAdmin}
                          checked={checklist.advance_payment_made_sales}
                          onChange={(e) => setChecklist({ ...checklist, advance_payment_made_sales: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isFinanceOrAdmin}
                          checked={checklist.advance_payment_made_finance}
                          onChange={(e) => setChecklist({ ...checklist, advance_payment_made_finance: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3">
                        <Input
                          value={checklist.advance_payment_made_remarks}
                          disabled={isReadOnly}
                          onChange={(e) => setChecklist({ ...checklist, advance_payment_made_remarks: e.target.value })}
                          className="h-8 text-xs bg-slate-50/50"
                          placeholder="e.g. Payment terms details"
                        />
                      </td>
                    </tr>

                    {/* Item 6: Order Acknowledged by Supplier */}
                    <tr className="hover:bg-muted/10">
                      <td className="p-3 font-semibold text-foreground">Order Acknowledged by Supplier</td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isSalesRepOrAdmin}
                          checked={checklist.order_acknowledged_sales}
                          onChange={(e) => setChecklist({ ...checklist, order_acknowledged_sales: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          disabled={!isFinanceOrAdmin}
                          checked={checklist.order_acknowledged_finance}
                          onChange={(e) => setChecklist({ ...checklist, order_acknowledged_finance: e.target.checked })}
                          className="h-4 w-4 text-primary border-slate-300 rounded focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-3">
                        <Input
                          value={checklist.order_acknowledged_remarks}
                          disabled={isReadOnly}
                          onChange={(e) => setChecklist({ ...checklist, order_acknowledged_remarks: e.target.value })}
                          className="h-8 text-xs bg-slate-50/50"
                          placeholder="Remarks"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Save checklist button */}
            {!isReadOnly && (
              <div className="flex justify-end pr-1 gap-2">
                <Button
                  onClick={handleSaveChecklist}
                  disabled={saving}
                  className="h-10 text-xs font-semibold px-5 bg-sky-600 hover:bg-sky-500 text-white cursor-pointer shadow-md shadow-sky-600/10"
                >
                  {saving ? 'Saving...' : 'Save & Proceed to Dispatch'}
                </Button>
              </div>
            )}
          </div>
        )}

      </div>

      {/* Customer PO View Dialog */}
      <Dialog open={viewingCustomerPo} onOpenChange={setViewingCustomerPo}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between pr-6 border-b pb-2">
              <span className="text-sm font-bold uppercase tracking-wider text-foreground">Customer Purchase Order Preview</span>
              {order.customer_po_file && (
                <span className="text-xs text-muted-foreground font-normal">{order.customer_po_file.name}</span>
              )}
            </DialogTitle>
          </DialogHeader>

          {order.customer_po_file ? (
            <div className="mt-4">
              {order.customer_po_file.dataUrl && order.customer_po_file.type === 'application/pdf' ? (
                <iframe src={order.customer_po_file.dataUrl} className="w-full h-[60vh] border rounded-lg" />
              ) : order.customer_po_file.dataUrl && order.customer_po_file.type.startsWith('image/') ? (
                <img src={order.customer_po_file.dataUrl} className="max-w-full h-auto max-h-[60vh] object-contain border rounded-lg mx-auto" />
              ) : (
                <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-lg bg-muted/20">
                  <FileText className="h-16 w-16 text-muted-foreground/40 mb-3" />
                  <span className="font-bold text-foreground text-sm">{order.customer_po_file.name}</span>
                  <span className="text-xs text-muted-foreground mt-1">Format: {order.customer_po_file.type} • {(order.customer_po_file.size / 1024).toFixed(1)} KB</span>
                  <Button asChild variant="outline" size="sm" className="mt-4 bg-sky-600 hover:bg-sky-500 text-white cursor-pointer">
                    <a href={order.customer_po_file.dataUrl} download={order.customer_po_file.name}>
                      <Download className="h-3.5 w-3.5 mr-1" /> Download Document
                    </a>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-muted-foreground p-6">No document uploaded.</p>
          )}
        </DialogContent>
      </Dialog>

      {/* Vendor PO Dialog */}
      <Dialog open={viewingVendorPo} onOpenChange={setViewingVendorPo}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-0">
          <DialogHeader className="p-6 border-b flex flex-row items-center justify-between">
            <DialogTitle className="text-sm font-bold uppercase tracking-wider text-foreground">
              Supplier Purchase Order Details
            </DialogTitle>
            <div className="flex gap-2 mr-6">
              <Button
                onClick={handlePrintPo}
                size="sm"
                className="text-xs font-semibold gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print Purchase Order
              </Button>
            </div>
          </DialogHeader>

          {/* The printable document container */}
          <div id="printable-po" className="p-8 bg-white text-black space-y-6">

            {/* Letterhead Header */}
            <div className="flex justify-between items-start border-b pb-6">
              <div className="flex items-start gap-4">
                <img
                  src="https://framerusercontent.com/images/AlNvsxkJzF8SFWwwytH2xsnL8uM.png"
                  alt="Aicera Logo"
                  className="h-8 w-8 rounded object-contain shrink-0"
                />
                <div className="space-y-1 text-left">
                  <div className="text-xl font-bold tracking-tight text-indigo-900 font-display">
                    Aicera Systems Pvt Ltd
                  </div>
                  <div className="text-[10px] text-muted-foreground max-w-[250px] leading-relaxed">
                    sales@aicera.co.in | 9945073777 | GSTIN: 29AAXCA8339E1Z1<br />
                    224, Bannerghatta Rd, Near Arekere Gate, Arekere, Bengaluru - 560 076
                  </div>
                </div>
              </div>

              <div className="text-right space-y-1">
                <h1 className="text-xl font-bold uppercase text-indigo-900 tracking-wider">Purchase Order</h1>
                <div className="text-xs">
                  <p><span className="text-muted-foreground font-semibold">PO Number:</span> <strong className="text-black font-mono">{order.vendor_po_number || `PO-${order.order_number.replace('ORD-', '')}`}</strong></p>
                  <p><span className="text-muted-foreground font-semibold">Date:</span> <span className="font-medium">{new Date(order.vendor_po_generated_at || Date.now()).toLocaleDateString()}</span></p>
                  <p><span className="text-muted-foreground font-semibold">Quote Reference:</span> <span className="font-semibold">{order.quote_number || 'N/A'}</span></p>
                </div>
              </div>
            </div>

            {/* Address Grid */}
            <div className="grid grid-cols-2 gap-6 text-xs border-b pb-6 text-left">
              <div className="space-y-1">
                <span className="font-bold text-indigo-900 uppercase tracking-wide text-[10px]">Vendor/Supplier</span>
                <p className="font-bold text-sm">{order.supplier_name}</p>
                <div className="text-muted-foreground leading-normal mt-1">
                  {order.contact_person && <p>Contact: {order.contact_person}</p>}
                  {order.email && <p>Email: {order.email}</p>}
                  {order.phone && <p>Phone: {order.phone}</p>}
                  {order.vendor_address && <p className="mt-1 whitespace-pre-wrap">Address: {order.vendor_address}</p>}
                </div>
              </div>

              <div className="space-y-1">
                <span className="font-bold text-indigo-900 uppercase tracking-wide text-[10px]">Deliver / Bill To</span>
                <p className="font-bold text-sm">Aicera Systems Pvt Ltd</p>
                <div className="text-muted-foreground leading-normal mt-1">
                  224, Bannerghatta Rd, Near Arekere Gate,<br />
                  Arekere, Bengaluru, Karnataka 560 076<br />
                  GSTIN: 29AAFCA8891C1ZP
                </div>
              </div>
            </div>

            {/* Details and dates */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs border-b pb-6 bg-slate-50/50 p-4 rounded-lg text-left">
              <div>
                <span className="text-muted-foreground font-semibold block text-[10px]">Payment Terms</span>
                <span className="font-bold text-foreground mt-0.5 block">{order.payment_terms || 'Net 30'}</span>
              </div>
              <div>
                <span className="text-muted-foreground font-semibold block text-[10px]">Delivery Date (Target)</span>
                <span className="font-bold text-foreground mt-0.5 block">{order.expected_delivery_date || 'N/A'}</span>
              </div>
              <div>
                <span className="text-muted-foreground font-semibold block text-[10px]">OEM Brand</span>
                <span className="font-bold text-indigo-800 mt-0.5 block">{order.oem || 'N/A'}</span>
              </div>
              <div>
                <span className="text-muted-foreground font-semibold block text-[10px]">Client Reference</span>
                <span className="font-bold text-foreground mt-0.5 block truncate">{order.customer_name}</span>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="space-y-2 text-left">
              <span className="font-bold text-indigo-900 uppercase tracking-wide text-[10px]">Purchase Itemized Details</span>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-indigo-950 font-bold bg-indigo-50/30 text-indigo-950">
                    <th className="p-3 w-12 text-center font-bold">#</th>
                    <th className="p-3 font-bold">Product Description</th>
                    <th className="p-3 text-center w-16 font-bold">Qty</th>
                    <th className="p-3 text-right w-32 font-bold">Unit Price (Cost)</th>
                    <th className="p-3 text-right w-36 font-bold">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {order.items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/20">
                      <td className="p-3 text-center text-muted-foreground font-mono">{idx + 1}</td>
                      <td className="p-3">
                        <span className="font-bold text-slate-900">{item.product_name}</span>
                      </td>
                      <td className="p-3 text-center font-bold text-slate-800">{item.quantity}</td>
                      <td className="p-3 text-right text-slate-700">{formatCurrency(item.transfer_price)}</td>
                      <td className="p-3 text-right font-bold text-slate-900">
                        {formatCurrency(item.transfer_price * item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Summary — reads all saved tax/discount/shipping fields from the order */}
            {(() => {
              const _subtotal = order.items.reduce((s, i) => s + i.transfer_price * i.quantity, 0)
              const _discountPct = order.discount_pct || 0
              const _discountAmt = _subtotal * (_discountPct / 100)
              const _discountedSub = _subtotal - _discountAmt
              const _cgstPct = order.cgst_pct || 0
              const _sgstPct = order.sgst_pct || 0
              const _igstPct = order.igst_pct || 0
              const _shipping = order.shipping_charge || 0
              const _cgstAmt = _discountedSub * (_cgstPct / 100)
              const _sgstAmt = _discountedSub * (_sgstPct / 100)
              const _igstAmt = _discountedSub * (_igstPct / 100)
              const _grandTotal = _discountedSub + _cgstAmt + _sgstAmt + _igstAmt + _shipping
              return (
                <div className="flex justify-end pt-4 border-t-2 border-indigo-900">
                  <div className="w-80 text-xs space-y-2 text-left">
                    <div className="flex justify-between font-semibold border-b pb-1">
                      <span className="text-muted-foreground">Subtotal (Excl. Taxes):</span>
                      <span>{formatCurrency(_subtotal)}</span>
                    </div>
                    {_discountPct > 0 && (
                      <div className="flex justify-between font-semibold border-b pb-1 text-red-600">
                        <span>Discount ({_discountPct}%):</span>
                        <span>-{formatCurrency(_discountAmt)}</span>
                      </div>
                    )}
                    {_cgstPct > 0 && (
                      <div className="flex justify-between font-semibold border-b pb-1">
                        <span className="text-muted-foreground">CGST ({_cgstPct}%):</span>
                        <span>{formatCurrency(_cgstAmt)}</span>
                      </div>
                    )}
                    {_sgstPct > 0 && (
                      <div className="flex justify-between font-semibold border-b pb-1">
                        <span className="text-muted-foreground">SGST ({_sgstPct}%):</span>
                        <span>{formatCurrency(_sgstAmt)}</span>
                      </div>
                    )}
                    {_igstPct > 0 && (
                      <div className="flex justify-between font-semibold border-b pb-1">
                        <span className="text-muted-foreground">IGST ({_igstPct}%):</span>
                        <span>{formatCurrency(_igstAmt)}</span>
                      </div>
                    )}
                    {_shipping > 0 && (
                      <div className="flex justify-between font-semibold border-b pb-1">
                        <span className="text-muted-foreground">Shipping:</span>
                        <span>{formatCurrency(_shipping)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-sm text-indigo-900 bg-indigo-50/40 p-2 rounded">
                      <span>Grand Total Cost (INR):</span>
                      <span>{formatCurrency(_grandTotal)}</span>
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* Notes and Terms & Conditions */}
            {(order.notes || order.terms_conditions) && (
              <div className="grid grid-cols-2 gap-6 pt-4 border-t text-[10px] text-left">
                <div>
                  <span className="font-bold text-indigo-900 block uppercase tracking-wide">Notes</span>
                  <p className="text-muted-foreground mt-1 whitespace-pre-wrap">{order.notes || 'N/A'}</p>
                </div>
                <div>
                  <span className="font-bold text-indigo-900 block uppercase tracking-wide">Terms &amp; Conditions</span>
                  <p className="text-muted-foreground mt-1 whitespace-pre-wrap">{order.terms_conditions || 'N/A'}</p>
                </div>
              </div>
            )}

            {/* Signature Area */}
            <div className="grid grid-cols-2 gap-12 pt-16 text-center text-xs">
              <div className="space-y-4">
                <div className="border-b w-48 mx-auto h-12 flex items-end justify-center text-muted-foreground italic text-[10px]">
                  Generated Electronically
                </div>
                <p className="font-bold text-slate-800">Authorized Procurement Agent</p>
                <p className="text-[10px] text-muted-foreground">Aicera Systems Pvt Ltd</p>
              </div>
              <div className="space-y-4">
                <div className="border-b w-48 mx-auto h-12"></div>
                <p className="font-bold text-slate-800">Supplier Acknowledgment</p>
                <p className="text-[10px] text-muted-foreground">Sign and Return for Acceptance</p>
              </div>
            </div>

          </div>
        </DialogContent>
      </Dialog>

      {/* Generate Vendor PO Dialog */}
      <Dialog open={isGeneratePoOpen} onOpenChange={setIsGeneratePoOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6 bg-[#FAF9F6]">
          <DialogHeader className="border-b pb-4 flex flex-row items-center justify-between text-left">
            <div>
              <DialogTitle className="text-xl font-bold font-display text-indigo-950">
                Generate Vendor Purchase Order
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-1">Review and fill vendor details before generating the purchase order document</p>
            </div>
          </DialogHeader>

          <form onSubmit={handleGenerateVendorPoSubmit} className="space-y-6 mt-4 text-left">
            {/* Vendor Details */}
            <div className="bg-white p-4 md:p-5 border border-slate-200 rounded-lg shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider border-b pb-2">
                Supplier & Distributor Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="lg:col-span-2">
                  <Label htmlFor="supplier-name-dialog" className="text-[10px] font-bold text-slate-500 mb-1.5 block">
                    Supplier Name *
                  </Label>
                  <Input
                    id="supplier-name-dialog"
                    value={formSupplierName}
                    onChange={(e) => setFormSupplierName(e.target.value)}
                    className="h-10 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    placeholder="Enter supplier name"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="contact-person-dialog" className="text-[10px] font-bold text-slate-500 mb-1.5 block">
                    Contact Person
                  </Label>
                  <Input
                    id="contact-person-dialog"
                    value={formContactPerson}
                    onChange={(e) => setFormContactPerson(e.target.value)}
                    className="h-10 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    placeholder="Name"
                  />
                </div>

                <div>
                  <Label htmlFor="email-dialog" className="text-[10px] font-bold text-slate-500 mb-1.5 block">
                    Email
                  </Label>
                  <Input
                    id="email-dialog"
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="h-10 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    placeholder="contact@supplier.com"
                  />
                </div>

                <div>
                  <Label htmlFor="phone-dialog" className="text-[10px] font-bold text-slate-500 mb-1.5 block">
                    Phone
                  </Label>
                  <Input
                    id="phone-dialog"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="h-10 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    placeholder="Contact number"
                  />
                </div>

                <div>
                  <Label htmlFor="oem-dialog" className="text-[10px] font-bold text-slate-500 mb-1.5 block">
                    OEM Brand
                  </Label>
                  <Input
                    id="oem-dialog"
                    value={formOem}
                    onChange={(e) => setFormOem(e.target.value)}
                    className="h-10 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    placeholder="e.g. Cisco, Aicera"
                  />
                </div>

                <div>
                  <Label htmlFor="payment-terms-dialog" className="text-[10px] font-bold text-slate-500 mb-1.5 block">
                    Payment Terms
                  </Label>
                  <Input
                    id="payment-terms-dialog"
                    value={formPaymentTerms}
                    onChange={(e) => setFormPaymentTerms(e.target.value)}
                    className="h-10 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    placeholder="e.g. Net 30, 50% Advance"
                  />
                </div>

                <div>
                  <Label htmlFor="delivery-date-dialog" className="text-[10px] font-bold text-slate-500 mb-1.5 block">
                    Expected Delivery Date
                  </Label>
                  <div className="relative">
                    <Input
                      type="date"
                      id="delivery-date-dialog"
                      value={formExpectedDeliveryDate}
                      onChange={(e) => setFormExpectedDeliveryDate(e.target.value)}
                      className="pl-9 h-10 border-slate-300 text-xs bg-white rounded focus:ring-1 focus:ring-indigo-500 animate-none"
                    />
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Integrated PO Items & Worksheet Section inside the card */}
              <div className="border-t border-slate-100 pt-5 mt-5 space-y-4 text-left">
                {/* Items Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <Label className="text-xs font-bold text-indigo-950">
                      Items *
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleFormAddItem}
                      className="h-8 text-xs font-semibold px-3 border border-indigo-200 text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add Item
                    </Button>
                  </div>

                  {/* Items List */}
                  <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                    {formItems.map((item, index) => (
                      <div key={index} className="flex gap-3 items-start bg-white p-3 border border-slate-200 rounded-lg shadow-sm">
                        <div className="flex-1 min-w-0">
                          <Input
                            placeholder="Product Description (e.g. Dell Servers)"
                            value={item.product_name}
                            onChange={(e) => handleFormItemChange(index, 'product_name', e.target.value)}
                            className="h-9 border-slate-200 text-xs focus:ring-1 focus:ring-indigo-500"
                          />
                        </div>
                        <div className="w-20">
                          <Input
                            type="number"
                            placeholder="Qty"
                            value={item.quantity || ''}
                            onChange={(e) => handleFormItemChange(index, 'quantity', e.target.value)}
                            className="h-9 border-slate-200 text-xs focus:ring-1 focus:ring-indigo-500"
                            min="1"
                          />
                        </div>
                        <div className="w-28">
                          <Input
                            type="number"
                            placeholder="Unit Price"
                            value={item.transfer_price || ''}
                            onChange={(e) => handleFormItemChange(index, 'transfer_price', e.target.value)}
                            className="h-9 border-slate-200 text-xs focus:ring-1 focus:ring-indigo-500"
                            min="0"
                          />
                        </div>
                        <div className="pt-2 text-[10px] font-semibold text-slate-500 min-w-[70px] text-right font-sans">
                          Subtotal: ₹{(item.quantity * item.transfer_price).toFixed(2)}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleFormRemoveItem(index)}
                          className="h-9 w-9 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Calculations Grid */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 border-t pt-4">
                  <div>
                    <Label className="text-[10px] font-semibold text-slate-500 mb-1 block">Discount (%)</Label>
                    <Input
                      type="number"
                      value={formDiscountPct || ''}
                      onChange={(e) => setFormDiscountPct(Number(e.target.value) || 0)}
                      className="h-9 border-slate-200 text-xs bg-white"
                      min="0"
                      max="100"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-semibold text-slate-500 mb-1 block">CGST (%)</Label>
                    <Input
                      type="number"
                      value={formCgstPct || ''}
                      onChange={(e) => setFormCgstPct(Number(e.target.value) || 0)}
                      className="h-9 border-slate-200 text-xs bg-white"
                      min="0"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-semibold text-slate-500 mb-1 block">SGST (%)</Label>
                    <Input
                      type="number"
                      value={formSgstPct || ''}
                      onChange={(e) => setFormSgstPct(Number(e.target.value) || 0)}
                      className="h-9 border-slate-200 text-xs bg-white"
                      min="0"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-semibold text-slate-500 mb-1 block">IGST (%)</Label>
                    <Input
                      type="number"
                      value={formIgstPct || ''}
                      onChange={(e) => setFormIgstPct(Number(e.target.value) || 0)}
                      className="h-9 border-slate-200 text-xs bg-white"
                      min="0"
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] font-semibold text-slate-500 mb-1 block">Shipping (₹)</Label>
                    <Input
                      type="number"
                      value={formShipping || ''}
                      onChange={(e) => setFormShipping(Number(e.target.value) || 0)}
                      className="h-9 border-slate-200 text-xs bg-white"
                      min="0"
                    />
                  </div>
                </div>

                {/* Calculations Box */}
                <div className="bg-white p-4 border border-slate-200 rounded-lg space-y-2 text-xs text-slate-700">
                  <div className="flex justify-between border-b pb-1.5">
                    <span className="text-slate-500">Subtotal:</span>
                    <span className="font-semibold">₹{formSubtotal.toFixed(2)}</span>
                  </div>
                  {formDiscountPct > 0 && (
                    <div className="flex justify-between border-b pb-1.5 text-red-600">
                      <span>Discount ({formDiscountPct}%):</span>
                      <span>-₹{formDiscountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {formCgstPct > 0 && (
                    <div className="flex justify-between border-b pb-1.5">
                      <span className="text-slate-500">CGST ({formCgstPct}%):</span>
                      <span>₹{formCgstAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {formSgstPct > 0 && (
                    <div className="flex justify-between border-b pb-1.5">
                      <span className="text-slate-500">SGST ({formSgstPct}%):</span>
                      <span>₹{formSgstAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {formIgstPct > 0 && (
                    <div className="flex justify-between border-b pb-1.5">
                      <span className="text-slate-500">IGST ({formIgstPct}%):</span>
                      <span>₹{formIgstAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {formShipping > 0 && (
                    <div className="flex justify-between border-b pb-1.5">
                      <span className="text-slate-500">Shipping (₹):</span>
                      <span>₹{Number(formShipping).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm text-indigo-950 pt-1 border-t">
                    <span>Total:</span>
                    <span>₹{formTotal.toFixed(2)}</span>
                  </div>
                </div>

                {/* Notes and Terms */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="notes-dialog" className="text-xs font-bold text-indigo-950 block mb-1.5">
                      Notes
                    </Label>
                    <Textarea
                      id="notes-dialog"
                      placeholder="Additional notes..."
                      value={formNotes}
                      onChange={(e) => setFormNotes(e.target.value)}
                      className="h-20 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <Label htmlFor="terms-dialog" className="text-xs font-bold text-indigo-950 block mb-1.5">
                      Terms &amp; Conditions
                    </Label>
                    <Textarea
                      id="terms-dialog"
                      placeholder="Terms and conditions..."
                      value={formTerms}
                      onChange={(e) => setFormTerms(e.target.value)}
                      className="h-20 border-slate-300 text-xs bg-white focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsGeneratePoOpen(false)}
                className="h-10 text-xs font-semibold px-5 border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-10 text-xs font-semibold px-5 bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-md"
              >
                {saving ? 'Generating...' : 'Generate & Save PO'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}