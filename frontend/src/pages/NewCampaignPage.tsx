import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createCampaign } from '../lib/api'
import toast from 'react-hot-toast'
import { AlertTriangle } from 'lucide-react'

const INDUSTRIES = [
  'Technology', 'Healthcare', 'Finance', 'Education', 'Real Estate',
  'Retail', 'Manufacturing', 'Consulting', 'Media', 'Nonprofit',
  'E-commerce', 'SaaS', 'Biotech', 'Energy', 'Logistics',
]

const SIZES = ['1-10', '11-50', '51-200', '201-500', '501-1000', '1001+']

export default function NewCampaignPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState({
    name: '', ask_description: '', target_industries: [] as string[],
    target_company_size: '', what_we_offer: '', timeline: '', deliverables: '',
    emails_per_day: 20, followup_delay_days: 5, max_companies: 20,
    auto_send: false, auto_followup: false,
  })

  const mut = useMutation({
    mutationFn: createCampaign,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['campaigns'] })
      toast.success('Campaign created!')
      navigate(`/campaigns/${data.id}`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  function toggleIndustry(ind: string) {
    setForm(f => ({
      ...f,
      target_industries: f.target_industries.includes(ind)
        ? f.target_industries.filter(x => x !== ind)
        : [...f.target_industries, ind],
    }))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name) { toast.error('Campaign name is required'); return }
    mut.mutate(form)
  }

  return (
    <div className="p-8 max-w-3xl">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">New Campaign</h1>
        <p className="text-gray-500 mt-1">Define what you're looking for and how to reach out</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-7">
        {/* Basics */}
        <div className="card p-6 space-y-5">
          <h2 className="font-semibold text-gray-900">Campaign basics</h2>
          <div>
            <label className="label">Campaign name *</label>
            <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Spring 2025 — Fintech Outreach" />
          </div>
          <div>
            <label className="label">What are you looking for?</label>
            <textarea className="textarea h-20" value={form.ask_description} onChange={e => setForm(f => ({ ...f, ask_description: e.target.value }))} placeholder="We're looking for growth-stage companies that need help with market entry strategy, competitive analysis, or operational efficiency..." />
          </div>
        </div>

        {/* Targeting */}
        <div className="card p-6 space-y-5">
          <h2 className="font-semibold text-gray-900">Targeting</h2>
          <div>
            <label className="label">Target industries</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {INDUSTRIES.map(ind => (
                <button key={ind} type="button" onClick={() => toggleIndustry(ind)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                    form.target_industries.includes(ind)
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-brand-400'
                  }`}>
                  {ind}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Target company size</label>
            <div className="flex gap-2 flex-wrap">
              {SIZES.map(s => (
                <button key={s} type="button" onClick={() => setForm(f => ({ ...f, target_company_size: f.target_company_size === s ? '' : s }))}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                    form.target_company_size === s
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-brand-400'
                  }`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Offer */}
        <div className="card p-6 space-y-5">
          <h2 className="font-semibold text-gray-900">What you're offering</h2>
          <div>
            <label className="label">What you offer</label>
            <textarea className="textarea h-16" value={form.what_we_offer} onChange={e => setForm(f => ({ ...f, what_we_offer: e.target.value }))} placeholder="A dedicated team of 4-6 analysts working for 8 weeks, fully pro bono" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Timeline</label>
              <input className="input" value={form.timeline} onChange={e => setForm(f => ({ ...f, timeline: e.target.value }))} placeholder="8 weeks, starting March" />
            </div>
            <div>
              <label className="label">Deliverables</label>
              <input className="input" value={form.deliverables} onChange={e => setForm(f => ({ ...f, deliverables: e.target.value }))} placeholder="Strategy deck, model, recommendations" />
            </div>
          </div>
        </div>

        {/* Send settings */}
        <div className="card p-6 space-y-5">
          <h2 className="font-semibold text-gray-900">Send settings</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="label">Emails per day</label>
              <input className="input" type="number" min={1} max={200} value={form.emails_per_day}
                onChange={e => setForm(f => ({ ...f, emails_per_day: parseInt(e.target.value) || 20 }))} />
            </div>
            <div>
              <label className="label">Max companies to find</label>
              <input className="input" type="number" min={5} max={500} value={form.max_companies}
                onChange={e => setForm(f => ({ ...f, max_companies: parseInt(e.target.value) || 50 }))} />
              <p className="text-xs text-gray-400 mt-1">Discovery stops here</p>
            </div>
            <div>
              <label className="label">Follow-up delay (days)</label>
              <input className="input" type="number" min={1} max={30} value={form.followup_delay_days}
                onChange={e => setForm(f => ({ ...f, followup_delay_days: parseInt(e.target.value) || 5 }))} />
            </div>
          </div>

          {/* Auto-send toggle */}
          <div className={`rounded-lg p-4 border ${form.auto_send ? 'bg-orange-50 border-orange-200' : 'bg-gray-50 border-gray-200'}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-sm text-gray-900">Auto-send emails</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {form.auto_send
                    ? 'Emails will send automatically without your review'
                    : 'Emails go to your queue for review first (recommended)'}
                </p>
              </div>
              <button type="button" onClick={() => setForm(f => ({ ...f, auto_send: !f.auto_send }))}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${form.auto_send ? 'bg-orange-500' : 'bg-gray-300'}`}>
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${form.auto_send ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
            {form.auto_send && (
              <div className="flex items-center gap-2 mt-3 text-sm text-orange-700">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Emails will send without your review. Make sure your profile voice and campaign details are accurate.</span>
              </div>
            )}
          </div>

          {/* Auto-followup toggle */}
          <div className="flex items-center justify-between py-2">
            <div>
              <p className="font-medium text-sm text-gray-900">Auto follow-up</p>
              <p className="text-xs text-gray-500 mt-0.5">Automatically queue follow-ups after {form.followup_delay_days} days of no reply</p>
            </div>
            <button type="button" onClick={() => setForm(f => ({ ...f, auto_followup: !f.auto_followup }))}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${form.auto_followup ? 'bg-brand-600' : 'bg-gray-300'}`}>
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${form.auto_followup ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        </div>

        <div className="flex gap-3">
          <button type="button" onClick={() => navigate('/campaigns')} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={mut.isPending} className="btn-primary flex-1 justify-center">
            {mut.isPending ? 'Creating...' : 'Create Campaign'}
          </button>
        </div>
      </form>
    </div>
  )
}
