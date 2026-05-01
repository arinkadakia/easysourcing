import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getProfile, saveProfile, api } from '../lib/api'
import toast from 'react-hot-toast'
import { CheckCircle, XCircle, RefreshCw } from 'lucide-react'

const TONE_OPTIONS = ['ambitious', 'casual', 'direct', 'warm', 'professional']

interface ApiStatus { configured: boolean; label: string }

function ApiStatusBadge({ label, checking, ok }: { label: string; checking: boolean; ok: boolean | null }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
      <span className="text-sm text-gray-700">{label}</span>
      <div className="flex items-center gap-1.5 text-xs">
        {checking ? (
          <><RefreshCw className="w-3.5 h-3.5 text-gray-400 animate-spin" /><span className="text-gray-400">Checking...</span></>
        ) : ok ? (
          <><CheckCircle className="w-3.5 h-3.5 text-green-500" /><span className="text-green-600">Connected</span></>
        ) : (
          <><XCircle className="w-3.5 h-3.5 text-red-400" /><span className="text-red-500">Not configured</span></>
        )}
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const qc = useQueryClient()
  const { data: profile } = useQuery({ queryKey: ['profile'], queryFn: getProfile })
  const [apiStatuses, setApiStatuses] = useState<Record<string, boolean | null>>({
    apollo: null, hunter: null, sendgrid: null, anthropic: null,
  })
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    api.get('/health/integrations').then(r => {
      setApiStatuses(r.data)
    }).catch(() => {
      setApiStatuses({ apollo: false, hunter: false, sendgrid: false, anthropic: false })
    }).finally(() => setChecking(false))
  }, [])

  const [form, setForm] = useState<Record<string, unknown>>({})
  useEffect(() => {
    if (profile) {
      setForm({
        ...profile,
        past_projects: profile.past_projects || [],
        tone_preferences: profile.tone_preferences || [],
        phrases_to_avoid: (profile.phrases_to_avoid || []).join('\n'),
        social_proof_snippets: (profile.social_proof_snippets || []).join('\n'),
      })
    }
  }, [profile])

  const saveMut = useMutation({
    mutationFn: (data: unknown) => saveProfile(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['profile'] }); toast.success('Profile updated!') },
    onError: (e: Error) => toast.error(e.message),
  })

  function update(field: string, value: unknown) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function handleSave() {
    const payload = {
      ...form,
      phrases_to_avoid: (form.phrases_to_avoid as string).split('\n').filter(Boolean),
      social_proof_snippets: (form.social_proof_snippets as string).split('\n').filter(Boolean),
    }
    saveMut.mutate(payload)
  }

  const apiList = [
    { key: 'anthropic', label: 'Anthropic (Claude)' },
    { key: 'apollo', label: 'Apollo.io' },
    { key: 'hunter', label: 'Hunter.io' },
    { key: 'sendgrid', label: 'SendGrid' },
  ]

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 mt-1">Manage your club profile and API integrations</p>
      </div>

      {/* API Status */}
      <div className="card p-5 mb-8">
        <h2 className="font-semibold text-gray-900 mb-3">API Integrations</h2>
        {apiList.map(({ key, label }) => (
          <ApiStatusBadge key={key} label={label} checking={checking} ok={apiStatuses[key]} />
        ))}
        <p className="text-xs text-gray-400 mt-3">Configure API keys in your <code className="bg-gray-100 px-1 rounded">.env</code> file and restart the backend.</p>
      </div>

      {/* Profile editing (same form as onboarding) */}
      {profile && (
        <div className="space-y-6">
          <div className="card p-6 space-y-5">
            <h2 className="font-semibold text-gray-900">Club Identity</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Club name</label>
                <input className="input" value={form.name as string || ''} onChange={e => update('name', e.target.value)} />
              </div>
              <div>
                <label className="label">University</label>
                <input className="input" value={form.university as string || ''} onChange={e => update('university', e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Founding year</label>
                <input className="input" type="number" value={form.founding_year as string || ''} onChange={e => update('founding_year', e.target.value)} />
              </div>
              <div>
                <label className="label">Team size</label>
                <input className="input" type="number" value={form.team_size as string || ''} onChange={e => update('team_size', e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Description</label>
              <textarea className="textarea h-20" value={form.description as string || ''} onChange={e => update('description', e.target.value)} />
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h2 className="font-semibold text-gray-900">Voice & Tone</h2>
            <div>
              <label className="label">Voice sample</label>
              <textarea className="textarea h-24" value={form.voice_sample as string || ''} onChange={e => update('voice_sample', e.target.value)} />
            </div>
            <div>
              <label className="label">Tone preferences</label>
              <div className="flex flex-wrap gap-2 mt-1">
                {TONE_OPTIONS.map(t => {
                  const selected = (form.tone_preferences as string[] || []).includes(t)
                  return (
                    <button key={t} type="button"
                      onClick={() => {
                        const tones = form.tone_preferences as string[] || []
                        update('tone_preferences', selected ? tones.filter(x => x !== t) : [...tones, t])
                      }}
                      className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors capitalize ${
                        selected ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-gray-600 border-gray-300 hover:border-brand-400'
                      }`}>
                      {t}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <label className="label">Phrases to avoid (one per line)</label>
              <textarea className="textarea h-20" value={form.phrases_to_avoid as string || ''} onChange={e => update('phrases_to_avoid', e.target.value)} />
            </div>
          </div>

          <div className="card p-6 space-y-4">
            <h2 className="font-semibold text-gray-900">Social Proof</h2>
            <div>
              <label className="label">Achievements</label>
              <textarea className="textarea h-16" value={form.achievements as string || ''} onChange={e => update('achievements', e.target.value)} />
            </div>
            <div>
              <label className="label">Social proof snippets (one per line)</label>
              <textarea className="textarea h-16" value={form.social_proof_snippets as string || ''} onChange={e => update('social_proof_snippets', e.target.value)} />
            </div>
          </div>

          <button onClick={handleSave} disabled={saveMut.isPending} className="btn-primary w-full justify-center">
            {saveMut.isPending ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      )}
    </div>
  )
}
