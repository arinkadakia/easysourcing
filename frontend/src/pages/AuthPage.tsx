import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { saveUserSettings } from '../lib/api'
import toast from 'react-hot-toast'
import { Zap } from 'lucide-react'

type Mode = 'signin' | 'signup'

export default function AuthPage() {
  const [mode, setMode] = useState<Mode>('signin')
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    email: '', password: '', fullName: '', senderEmail: '', senderName: '',
  })

  function update(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }))
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault()
    if (!form.email || !form.password || !form.senderEmail || !form.senderName) {
      toast.error('Please fill in all fields')
      return
    }
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: { data: { full_name: form.fullName } },
      })
      if (error) throw error
      if (data.session) {
        // Save sender info immediately after signup
        await saveUserSettings({ sender_email: form.senderEmail, sender_name: form.senderName })
      }
      toast.success('Account created! Check your email to confirm, then sign in.')
      setMode('signin')
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
    setLoading(false)
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault()
    if (!form.email || !form.password) { toast.error('Enter your email and password'); return }
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.password })
      if (error) throw error
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-3">
            <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl text-gray-900">EasySourcing</span>
          </div>
          <p className="text-gray-500 text-sm">Consulting outreach, automated</p>
        </div>

        <div className="card p-8">
          {/* Tabs */}
          <div className="flex border-b border-gray-100 mb-6">
            {(['signin', 'signup'] as Mode[]).map(m => (
              <button key={m} onClick={() => setMode(m)}
                className={`flex-1 pb-3 text-sm font-medium transition-colors border-b-2 -mb-px ${
                  mode === m ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-400 hover:text-gray-600'
                }`}>
                {m === 'signin' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          {mode === 'signin' ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" value={form.email}
                  onChange={e => update('email', e.target.value)} placeholder="you@example.com" />
              </div>
              <div>
                <label className="label">Password</label>
                <input className="input" type="password" value={form.password}
                  onChange={e => update('password', e.target.value)} placeholder="••••••••" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full justify-center mt-2">
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
              <p className="text-center text-xs text-gray-400 mt-2">
                Don't have an account?{' '}
                <button type="button" onClick={() => setMode('signup')} className="text-brand-600 hover:underline">
                  Create one
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="label">Your name</label>
                <input className="input" value={form.fullName}
                  onChange={e => update('fullName', e.target.value)} placeholder="Arin Kadakia" />
              </div>
              <div>
                <label className="label">Email (for login)</label>
                <input className="input" type="email" value={form.email}
                  onChange={e => update('email', e.target.value)} placeholder="you@example.com" />
              </div>
              <div>
                <label className="label">Password</label>
                <input className="input" type="password" value={form.password}
                  onChange={e => update('password', e.target.value)} placeholder="Min. 6 characters" />
              </div>
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs text-gray-500 mb-3">This info goes on every email you send out.</p>
                <div className="space-y-3">
                  <div>
                    <label className="label">Email you'll send from</label>
                    <input className="input" type="email" value={form.senderEmail}
                      onChange={e => update('senderEmail', e.target.value)}
                      placeholder="arinkadakia@berkeley.edu" />
                  </div>
                  <div>
                    <label className="label">Your name as it appears in the inbox</label>
                    <input className="input" value={form.senderName}
                      onChange={e => update('senderName', e.target.value)}
                      placeholder="Arin | Big Data at Berkeley" />
                  </div>
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full justify-center mt-2">
                {loading ? 'Creating account...' : 'Create account'}
              </button>
              <p className="text-center text-xs text-gray-400">
                Already have an account?{' '}
                <button type="button" onClick={() => setMode('signin')} className="text-brand-600 hover:underline">
                  Sign in
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
