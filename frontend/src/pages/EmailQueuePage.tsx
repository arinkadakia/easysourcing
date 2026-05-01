import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { getEmailQueue, getQueueSummary, getCampaigns, approveEmail, discardEmail, updateEmail, approveAll } from '../lib/api'
import toast from 'react-hot-toast'
import { CheckCircle, Trash2, Edit3, ChevronRight, Mail, Clock, X, AlertTriangle, User, Building2 } from 'lucide-react'
import clsx from 'clsx'

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
}

export default function EmailQueuePage() {
  const [searchParams] = useSearchParams()
  const campaignId = searchParams.get('campaign_id') || ''
  const [selectedCampaign, setSelectedCampaign] = useState(campaignId)
  const [selectedEmail, setSelectedEmail] = useState<Record<string, unknown> | null>(null)
  const [confirmApproveAll, setConfirmApproveAll] = useState(false)
  const qc = useQueryClient()

  const { data: campaigns = [] } = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns })
  const { data: queue = [], isLoading } = useQuery({
    queryKey: ['queue', selectedCampaign],
    queryFn: () => getEmailQueue(selectedCampaign || undefined),
    refetchInterval: 15_000,
  })
  const { data: summary } = useQuery({
    queryKey: ['queue-summary', selectedCampaign],
    queryFn: () => getQueueSummary(selectedCampaign || undefined),
    refetchInterval: 15_000,
  })

  const approveMut = useMutation({
    mutationFn: (id: string) => approveEmail(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['queue'] }); qc.invalidateQueries({ queryKey: ['queue-summary'] }); toast.success('Email approved') },
    onError: (e: Error) => toast.error(e.message),
  })
  const discardMut = useMutation({
    mutationFn: (id: string) => discardEmail(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['queue'] }); qc.invalidateQueries({ queryKey: ['queue-summary'] }); toast.success('Email discarded') },
    onError: (e: Error) => toast.error(e.message),
  })
  const approveAllMut = useMutation({
    mutationFn: () => approveAll(selectedCampaign),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['queue'] })
      qc.invalidateQueries({ queryKey: ['queue-summary'] })
      setConfirmApproveAll(false)
      toast.success(`${data.approved} emails approved`)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const drafts = (queue as Record<string, unknown>[]).filter(e => e.status === 'draft')
  const approved = (queue as Record<string, unknown>[]).filter(e => e.status === 'approved')

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Email Queue</h1>
          <p className="text-gray-500 mt-1">Review and approve emails before they send</p>
        </div>
        <div className="flex items-center gap-3">
          <select className="input w-52" value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}>
            <option value="">All campaigns</option>
            {(campaigns as Record<string, unknown>[]).map(c => (
              <option key={c.id as string} value={c.id as string}>{c.name as string}</option>
            ))}
          </select>
          {drafts.length > 0 && selectedCampaign && (
            <button onClick={() => setConfirmApproveAll(true)} className="btn-primary">
              <CheckCircle className="w-4 h-4" /> Approve All ({drafts.length})
            </button>
          )}
        </div>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Drafts pending', value: summary?.drafts ?? 0, color: 'text-yellow-600 bg-yellow-50', icon: Mail },
          { label: 'Approved & queued', value: summary?.approved ?? 0, color: 'text-green-600 bg-green-50', icon: CheckCircle },
          { label: 'Sent today', value: summary?.sent_today ?? 0, color: 'text-brand-600 bg-brand-50', icon: Clock },
          { label: 'In this view', value: (queue as unknown[]).length, color: 'text-gray-600 bg-gray-50', icon: Mail },
        ].map(s => (
          <div key={s.label} className="card p-4 flex items-center gap-3">
            <div className={clsx('w-9 h-9 rounded-lg flex items-center justify-center', s.color)}>
              <s.icon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{s.value}</p>
              <p className="text-xs text-gray-400">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {isLoading && (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" /></div>
      )}

      {!isLoading && (queue as unknown[]).length === 0 && (
        <div className="card p-12 text-center">
          <Mail className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="font-medium text-gray-700 mb-1">Queue is empty</h3>
          <p className="text-sm text-gray-400">New drafts will appear here after discovery runs</p>
        </div>
      )}

      <div className="flex gap-6">
        {/* Queue list */}
        <div className="flex-1 space-y-3">
          {(queue as Record<string, unknown>[]).map(email => {
            const contact = email.contacts as Record<string, unknown> | undefined
            const company = email.companies as Record<string, unknown> | undefined
            return (
              <div key={email.id as string}
                onClick={() => setSelectedEmail(email)}
                className={clsx('card p-4 cursor-pointer hover:shadow-md transition-all',
                  selectedEmail?.id === email.id ? 'ring-2 ring-brand-500' : ''
                )}>
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={clsx('badge text-xs', STATUS_COLORS[email.status as string] || 'bg-gray-100 text-gray-600')}>
                        {email.status as string}
                      </span>
                      {email.is_followup && <span className="badge bg-purple-100 text-purple-700 text-xs">Follow-up #{email.followup_number as number}</span>}
                    </div>
                    <p className="font-semibold text-gray-900 truncate">{email.subject as string || '(no subject)'}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                      <User className="w-3 h-3" />
                      <span>{contact ? `${contact.first_name} ${contact.last_name || ''}`.trim() : '—'}</span>
                      {contact?.title && <span className="text-gray-400">· {contact.title as string}</span>}
                      {company && <><Building2 className="w-3 h-3 ml-1" /><span>{company.name as string}</span></>}
                    </div>
                    <p className="text-xs text-gray-400 mt-1.5 line-clamp-2">{(email.body as string || '').slice(0, 120)}...</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0 mt-1" />
                </div>
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100" onClick={e => e.stopPropagation()}>
                  {email.status === 'draft' && (
                    <button onClick={() => approveMut.mutate(email.id as string)}
                      disabled={approveMut.isPending}
                      className="btn-primary text-xs py-1.5 px-3">
                      <CheckCircle className="w-3 h-3" /> Approve
                    </button>
                  )}
                  <button onClick={() => { setSelectedEmail(email) }}
                    className="btn-secondary text-xs py-1.5 px-3">
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                  <button onClick={() => { if (confirm('Discard this email?')) discardMut.mutate(email.id as string) }}
                    className="ml-auto p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Editor panel */}
        {selectedEmail && (
          <EmailEditor email={selectedEmail} onClose={() => setSelectedEmail(null)}
            onApprove={() => { approveMut.mutate(selectedEmail.id as string); setSelectedEmail(null) }}
            onDiscard={() => { discardMut.mutate(selectedEmail.id as string); setSelectedEmail(null) }} />
        )}
      </div>

      {/* Approve all modal */}
      {confirmApproveAll && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="card p-6 max-w-sm w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-yellow-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Approve all {drafts.length} drafts?</h3>
                <p className="text-sm text-gray-500">They'll be queued for sending per your daily limit</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setConfirmApproveAll(false)} className="btn-secondary flex-1">Cancel</button>
              <button onClick={() => approveAllMut.mutate()} disabled={approveAllMut.isPending} className="btn-primary flex-1">
                {approveAllMut.isPending ? 'Approving...' : 'Approve all'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function EmailEditor({ email, onClose, onApprove, onDiscard }: {
  email: Record<string, unknown>
  onClose: () => void
  onApprove: () => void
  onDiscard: () => void
}) {
  const qc = useQueryClient()
  const [subject, setSubject] = useState(email.subject as string || '')
  const [body, setBody] = useState(email.body as string || '')
  const [saving, setSaving] = useState(false)
  const contact = email.contacts as Record<string, unknown> | undefined
  const company = email.companies as Record<string, unknown> | undefined

  async function handleEditApprove() {
    setSaving(true)
    try {
      await updateEmail(email.id as string, { subject, body })
      await approveEmail(email.id as string)
      qc.invalidateQueries({ queryKey: ['queue'] })
      toast.success('Email saved and approved')
      onClose()
    } catch (e: unknown) {
      toast.error((e as Error).message)
    }
    setSaving(false)
  }

  return (
    <div className="w-[480px] flex-shrink-0">
      <div className="card overflow-hidden sticky top-8">
        {/* Context sidebar header */}
        <div className="px-5 py-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
          <div className="text-sm">
            <p className="font-semibold text-gray-900">
              {contact ? `${contact.first_name} ${contact.last_name || ''}`.trim() : '—'}
              {contact?.title && <span className="font-normal text-gray-500"> · {contact.title as string}</span>}
            </p>
            {company && <p className="text-xs text-gray-500">{company.name as string}</p>}
          </div>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[calc(100vh-300px)] overflow-y-auto">
          <div>
            <label className="label text-xs">Subject</label>
            <input className="input text-sm" value={subject} onChange={e => setSubject(e.target.value)} />
          </div>
          <div>
            <label className="label text-xs">Body</label>
            <textarea className="textarea text-sm h-64" value={body} onChange={e => setBody(e.target.value)} />
          </div>
          <div className="text-xs text-gray-400 flex justify-between">
            <span>{body.split(/\s+/).filter(Boolean).length} words</span>
            {body.split(/\s+/).filter(Boolean).length > 200 && (
              <span className="text-orange-500">Over 200 words — consider trimming</span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 pb-5 space-y-2">
          {email.status === 'draft' && (
            <button onClick={onApprove} className="btn-primary w-full justify-center">
              <CheckCircle className="w-4 h-4" /> Approve
            </button>
          )}
          <button onClick={handleEditApprove} disabled={saving} className="btn-secondary w-full justify-center">
            <Edit3 className="w-4 h-4" /> {saving ? 'Saving...' : 'Edit & Approve'}
          </button>
          <button onClick={() => { if (confirm('Discard?')) onDiscard() }} className="btn-danger w-full justify-center">
            <Trash2 className="w-4 h-4" /> Discard
          </button>
        </div>
      </div>
    </div>
  )
}
