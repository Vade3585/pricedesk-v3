import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Shield,
  AlertCircle,
  TrendingUp,
  Wallet,
  Wrench,
  ClipboardCheck,
  Settings,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuthStore } from '@/stores/auth-store'
import type { UserRole } from '@/types'

const schema = z.object({
  email: z.string().email('Please enter a valid work email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['admin', 'sales_rep', 'finance', 'technical', 'sales_head']),
})

type LoginFormValues = z.infer<typeof schema>

const ROLES = [
  { value: 'sales_rep',  label: 'Sales Rep',       icon: TrendingUp   },
  { value: 'technical',  label: 'Tech Reviewer',   icon: Wrench       },
  { value: 'finance',    label: 'Finance Reviewer', icon: Wallet      },
  { value: 'sales_head', label: 'Sales Head',       icon: ClipboardCheck },
  { value: 'admin',      label: 'Management',       icon: Settings    },
]

const DEMO_ROLES: {
  role: UserRole
  label: string
  name: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  bg: string
}[] = [
  { role: 'sales_rep',  label: 'Sales Rep',   name: 'Arjun Mehta',  icon: TrendingUp,    color: 'text-primary',     bg: 'bg-primary/10 border-primary/20 hover:bg-primary/20'         },
  { role: 'finance',    label: 'Finance',     name: 'Priya Sharma', icon: Wallet,        color: 'text-emerald-600', bg: 'bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20' },
  { role: 'technical',  label: 'Tech Review', name: 'Vikram Patel', icon: Wrench,        color: 'text-violet-600',  bg: 'bg-violet-500/10 border-violet-500/20 hover:bg-violet-500/20' },
  { role: 'sales_head', label: 'Sales Head',  name: 'Ananya Iyer',  icon: ClipboardCheck, color: 'text-amber-600', bg: 'bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/20'    },
  { role: 'admin',      label: 'Admin',       name: 'Rahul Kapoor', icon: Settings,      color: 'text-foreground',  bg: 'bg-muted border-border hover:bg-muted/80'    },
]

export function LoginPage() {
  const navigate = useNavigate()
  const { login, loginDemo, user, isLoading } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [demoLoading, setDemoLoading] = useState<UserRole | null>(null)

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true })
  }, [user, navigate])

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', role: 'sales_rep' },
  })

  const selectedRole = form.watch('role')

  const onSubmit = async (data: LoginFormValues) => {
    setError(null)
    const toastId = toast.loading('Authenticating corporate credentials...')
    try {
      const res = await login(data.email, data.password, data.role)
      if (res && res.redirectWarning) {
        toast.dismiss(toastId)
        toast.warning(res.redirectWarning, { duration: 6000 })
      } else {
        toast.success('Signed in successfully!', { id: toastId })
      }
      navigate('/dashboard')
    } catch (err: any) {
      const msg = err.message || 'Authentication failed. Please verify credentials.'
      setError(msg)
      toast.error(msg, { id: toastId })
    }
  }

  const handleDemoLogin = (role: UserRole) => {
    setDemoLoading(role)
    loginDemo(role)
    const name = DEMO_ROLES.find(r => r.role === role)?.name
    toast.success(`Demo mode — signed in as ${name}`)
    navigate('/dashboard')
  }

  return (
    <div className="min-h-screen bg-gradient-to-tr from-background via-muted/30 to-primary/5 text-foreground flex flex-col items-center justify-center p-6 md:p-12 relative overflow-hidden font-sans selection:bg-primary/20">

      {/* Background accents */}
      <div className="absolute top-[-30%] left-[20%] w-[600px] h-[600px] rounded-full bg-primary/5 blur-3xl pointer-events-none animate-pulse duration-[8000ms]" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-secondary/5 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md z-10 space-y-5">

        {/* Brand Header */}
        <div className="text-center space-y-2">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="inline-flex h-14 w-14 rounded-2xl bg-card border border-border items-center justify-center mb-1 shadow-sm"
          >
            <img src="https://framerusercontent.com/images/AlNvsxkJzF8SFWwwytH2xsnL8uM.png" alt="Aicera Logo" width="36" height="36" className="rounded-lg" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="text-3xl font-extrabold tracking-tight font-display text-foreground"
          >
            Aicera PriceDesk
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-[10px] text-primary font-bold uppercase tracking-widest"
          >
            Enterprise Pricing &amp; Approvals
          </motion.p>
        </div>

        {/* ── Demo Access Panel ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="rounded-2xl bg-gradient-to-br from-card to-card/50 border border-border shadow-sm p-5"
        >
          <div className="flex items-center gap-2.5 mb-4">
            <div className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center shadow-sm">
              <Zap className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Try Demo — No account needed</p>
              <p className="text-[10px] text-muted-foreground">Click any role to instantly explore with live sample data</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {DEMO_ROLES.map(({ role, label, name, icon: Icon, color, bg }) => (
              <button
                key={role}
                type="button"
                id={`demo-${role}`}
                onClick={() => handleDemoLogin(role)}
                disabled={demoLoading !== null}
                className={`relative flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer disabled:opacity-60 shadow-sm hover:shadow-md ${bg} ${role === 'admin' ? 'col-span-2 justify-center' : ''}`}
              >
                <div className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0 bg-background border border-border shadow-sm">
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
                <div className="min-w-0">
                  <p className={`text-xs font-bold leading-tight ${color}`}>{label}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{name}</p>
                </div>
                {demoLoading === role && (
                  <div className={`ml-auto h-3.5 w-3.5 border-2 border-t-transparent rounded-full animate-spin ${color.replace('text-', 'border-')}`} />
                )}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Corporate Login Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="rounded-2xl bg-card border border-border shadow-sm p-8"
        >
          <div className="mb-6">
            <h2 className="text-xl font-bold font-display text-foreground">Sign In</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Enter your organizational credentials to access the workflow desk.
            </p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold text-foreground">Work Email</Label>
              <div className="relative focus-within:ring-1 focus-within:ring-primary/50 rounded-md transition-all">
                <Input
                  id="email"
                  type="email"
                  {...form.register('email')}
                  className="pl-10 h-11 text-sm bg-muted/50 border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary focus-visible:bg-background transition-all"
                  placeholder="name@company.com"
                  autoComplete="email"
                  disabled={isLoading}
                />
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              </div>
              {form.formState.errors.email && (
                <p className="text-[11px] text-destructive font-medium">{form.formState.errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-semibold text-foreground">Password</Label>
              <div className="relative focus-within:ring-1 focus-within:ring-primary/50 rounded-md transition-all">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  {...form.register('password')}
                  className="pl-10 pr-10 h-11 text-sm bg-muted/50 border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary focus-visible:bg-background transition-all"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={isLoading}
                />
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  disabled={isLoading}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password && (
                <p className="text-[11px] text-destructive font-medium">{form.formState.errors.password.message}</p>
              )}
            </div>

            {/* Role selector */}
            <div className="space-y-2 pb-1">
              <Label className="text-xs font-semibold text-foreground">Access Role</Label>
              <div className="grid grid-cols-2 gap-2">
                {ROLES.map((roleOpt) => {
                  const isSelected = selectedRole === roleOpt.value
                  const Icon = roleOpt.icon
                  return (
                    <button
                      key={roleOpt.value}
                      type="button"
                      onClick={() => form.setValue('role', roleOpt.value as any, { shouldValidate: true })}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold transition-all duration-200 cursor-pointer text-left ${
                        isSelected
                          ? 'bg-primary/10 border-primary text-primary shadow-sm shadow-primary/5'
                          : 'bg-muted/50 border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                      } ${roleOpt.value === 'admin' ? 'col-span-2 justify-center' : ''}`}
                      disabled={isLoading}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                      <span>{roleOpt.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-100 bg-red-50/60 p-3 text-xs text-red-600 flex items-start gap-2.5 leading-relaxed">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition-all duration-200 cursor-pointer shadow-md mt-2"
              disabled={isLoading}
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-3 text-right text-xs text-muted-foreground">
            <Link to="/forgot-password" className="text-primary hover:underline">Forgot password?</Link>
          </div>

          <div className="mt-6 text-center text-[10px] text-muted-foreground leading-relaxed border-t border-border pt-4 flex items-center justify-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-primary" />
            <span>PriceDesk Identity Protection Active</span>
          </div>
        </motion.div>
      </div>

      <div className="mt-10 text-center text-[10px] text-muted-foreground font-medium z-10">
        &copy; {new Date().getFullYear()} Aicera Systems Pvt Ltd. All rights reserved.
      </div>
    </div>
  )
}
