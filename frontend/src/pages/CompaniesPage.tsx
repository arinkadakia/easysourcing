import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { getCompanies, getCampaigns, getContacts, getEmails, createContact } from '../lib/api'
import toast from 'react-hot-toast'
import { Search, ChevronDown, ChevronUp, Building2, Plus, ExternalLink } from 'lucide-react'
import clsx from 'clsx'

const STATUS_FILTERS = ['All', 'discovered', 'contacted', 'replied', 'in_conversation', 'closed', 'cold']
const STATUS_COLORS: Record<string, string> = {
  discovered: 'bg-gray-100 text-gray-600',
  contacted: 'bg-blue-100 text-blue-700',
  replied: 'bg-green-100 text-green-700',
  in_conversation: 'bg-violet-100 text-violet-700',
  closed: 'bg-emerald-100 text-emerald-700',
  cold: 'bg-red-100 text-red-600',
}

export default function CompaniesPage() {
  const [searchParams] = useSearchParams()
  const campaignId = searchParams.get('campaign_id') || ''
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [expanded, setExpanded] = useState<string | null>(null)

  const { data: campaigns = [] } = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns })
  const [selectedCampaign, setSelectedCampaign] = useState(campaignId)

  const { data: companies = [], isLoading } = useQuery({
    queryKey: ['companies', selectedCampaign, statusFilter, search],
    queryFn: () => getCompanies({
      campaign_id: selectedCampaign,
      ...(statusFilter !== 'All' && { status: statusFilter }),
      ...(search && { search }),
    }),
    enabled: !!selectedCampaign,
  })

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Companies</h1>
        <p className="text-gray-500 mt-1">Companies discovered for your campaigns</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <select className="input w-56" value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}>
          <option value="">Select campaign...</option>
          {campaigns.map((c: Record<string, unknown>) => (
            <option key={c.id as string} value={c.id as string}>{c.name as string}</option>
          ))}
        </select>
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input className="input pl-9" placeholder="Search companies..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex gap-1">
          {STATUS_FILTERS.map(s => (
            <button key={s} onClick={() => setStatusFilter(s)}
              className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize',
                statusFilter === s ? 'bg-brand-600 text-white' : 'bg-white border border-gray-300 text-gray-600 hover:bg-gray-50'
              )}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {!selectedCampaign && (
        <div className="card p-10 text-center text-gray-400">Select a campaign to view companies</div>
      )}

      {selectedCampaign && isLoading && (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" /></div>
      )}

      {selectedCampaign && !isLoading && companies.length === 0 && (
        <div className="card p-10 text-center">
          <Building2 className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-400">No companies found — launch discovery from the campaign page</p>
        </div>
      )}

      <div className="space-y-2">
        {companies.map((company: Record<string, unknown>) => (
          <CompanyRow key={company.id as string} company={company} expanded={expanded === company.id}
            onToggle={() => setExpanded(expanded === company.id ? null : company.id as string)}
            campaignId={selectedCampaign} />
        ))}
      </div>
    </div>
  )
}

function CompanyRow({ company, expanded, onToggle, campaignId }: {
  company: Record<string, unknown>; expanded: boolean; onToggle: () => void; campaignId: string
}) {
  const { data: contacts = [] } = useQuery({
    queryKey: ['contacts', company.id],
    queryFn: () => getContacts({ company_id: company.id as string }),
    enabled: expanded,
  })
  const { data: emails = [] } = useQuery({
    queryKey: ['emails-company', company.id],
    queryFn: () => getEmails({ company_id: company.id as string } as Record<string, string>),
    enabled: expanded,
  })

  const sentEmails = (emails as Record<string, unknown>[]).filter(e => !['draft', 'approved', 'queued'].includes(e.status as string))
  const lastActivity = sentEmails[0]?.sent_at as string | undefined

  return (
    <div className="card overflow-hidden">
      <button onClick={onToggle} className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-gray-50 transition-colors">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-gray-900">{company.name as string}</span>
            <span className={clsx('badge', STATUS_COLORS[company.status as string] || 'bg-gray-100 text-gray-600')}>
              {company.status as string}
            </span>
          </div>
          <div className="flex items-center gap-4 mt-1 text-xs text-gray-400">
            <span>{company.industry as string || '—'}</span>
            <span>{company.size as string ? `${company.size} employees` : '—'}</span>
            <span>{company.location as string || '—'}</span>
            {company.funding_stage && <span>{company.funding_stage as string}</span>}
          </div>
        </div>
        <div className="flex items-center gap-6 text-sm text-gray-500">
          <span className="text-xs">Relevance: <strong>{Math.round((company.relevance_score as number) * 100)}%</strong></span>
          {company.website && (
            <a href={company.website as string} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
              className="text-brand-600 hover:text-brand-700">
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4 bg-gray-50 space-y-4">
          {company.description && <p className="text-sm text-gray-600">{company.description as string}</p>}

          <div className="grid grid-cols-2 gap-6">
            {/* Contacts */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Contacts ({contacts.length})</h4>
                <AddContactButton companyId={company.id as string} campaignId={campaignId} />
              </div>
              {contacts.length === 0 ? (
                <p className="text-xs text-gray-400">No contacts yet</p>
              ) : (
                <div className="space-y-2">
                  {(contacts as Record<string, unknown>[]).map(c => (
                    <div key={c.id as string} className="flex items-center justify-between text-xs bg-white rounded-lg px-3 py-2 border border-gray-100">
                      <div>
                        <span className="font-medium text-gray-800">{c.first_name as string} {c.last_name as string || ''}</span>
                        <span className="text-gray-400 ml-1">— {c.title as string || 'Unknown title'}</span>
                      </div>
                      <span className={clsx('badge text-xs', STATUS_COLORS[c.status as string] || 'bg-gray-100 text-gray-600')}>{c.status as string}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Emails */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Emails ({(emails as unknown[]).length})</h4>
              {(emails as unknown[]).length === 0 ? (
                <p className="text-xs text-gray-400">No emails generated yet</p>
              ) : (
                <div className="space-y-2">
                  {(emails as Record<string, unknown>[]).slice(0, 4).map(e => (
                    <div key={e.id as string} className="text-xs bg-white rounded-lg px-3 py-2 border border-gray-100">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-800 truncate max-w-[180px]">{e.subject as string || '(no subject)'}</span>
                        <span className={clsx('badge text-xs', STATUS_COLORS[e.status as string] || 'bg-gray-100 text-gray-600')}>{e.status as string}</span>
                      </div>
                      {(e.sent_at || e.created_at) && (
                        <span className="text-gray-400">{new Date((e.sent_at || e.created_at) as string).toLocaleDateString()}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AddContactButton({ companyId, campaignId }: { companyId: string; campaignId: string }) {
  const qc = useQueryClient()
  const [show, setShow] = useState(false)
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', title: '' })
  const mut = useMutation({
    mutationFn: () => createContact({ ...form, company_id: companyId, campaign_id: campaignId, source: 'manual' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['contacts', companyId] }); setShow(false); toast.success('Contact added') },
    onError: (e: Error) => toast.error(e.message),
  })

  if (!show) return (
    <button onClick={() => setShow(true)} className="text-xs text-brand-600 hover:text-brand-700 flex items-center gap-1">
      <Plus className="w-3 h-3" /> Add
    </button>
  )

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setShow(false)}>
      <div className="card p-5 w-80 space-y-3" onClick={e => e.stopPropagation()}>
        <h3 className="font-semibold text-gray-900">Add contact</h3>
        {(['first_name', 'last_name', 'email', 'title'] as const).map(f => (
          <input key={f} className="input" placeholder={f.replace('_', ' ')} value={form[f]}
            onChange={e => setForm(x => ({ ...x, [f]: e.target.value }))} />
        ))}
        <div className="flex gap-2">
          <button onClick={() => setShow(false)} className="btn-secondary flex-1">Cancel</button>
          <button onClick={() => mut.mutate()} disabled={!form.first_name || mut.isPending} className="btn-primary flex-1">
            {mut.isPending ? 'Adding...' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  )
}
