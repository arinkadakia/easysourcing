import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { getContacts, getCampaigns, getContactEmails } from '../lib/api'
import { Users, ChevronDown, ChevronUp, Mail } from 'lucide-react'
import clsx from 'clsx'

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-600',
  queued: 'bg-yellow-100 text-yellow-700',
  sent: 'bg-blue-100 text-blue-700',
  opened: 'bg-brand-100 text-brand-700',
  replied: 'bg-green-100 text-green-700',
  bounced: 'bg-red-100 text-red-600',
  opted_out: 'bg-gray-200 text-gray-500',
}

const SOURCE_LABELS: Record<string, string> = {
  apollo: 'Apollo',
  hunter: 'Hunter',
  manual: 'Manual',
}

export default function ContactsPage() {
  const [searchParams] = useSearchParams()
  const campaignId = searchParams.get('campaign_id') || ''
  const [selectedCampaign, setSelectedCampaign] = useState(campaignId)
  const [statusFilter, setStatusFilter] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const { data: campaigns = [] } = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns })
  const { data: contacts = [], isLoading } = useQuery({
    queryKey: ['contacts-all', selectedCampaign, statusFilter],
    queryFn: () => getContacts({
      ...(selectedCampaign && { campaign_id: selectedCampaign }),
      ...(statusFilter && { status: statusFilter }),
    }),
  })

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
        <p className="text-gray-500 mt-1">{(contacts as unknown[]).length} contact{(contacts as unknown[]).length !== 1 ? 's' : ''} across all campaigns</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <select className="input w-56" value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}>
          <option value="">All campaigns</option>
          {(campaigns as Record<string, unknown>[]).map(c => (
            <option key={c.id as string} value={c.id as string}>{c.name as string}</option>
          ))}
        </select>
        <select className="input w-40" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          {Object.keys(STATUS_COLORS).map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {isLoading && (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" /></div>
      )}

      {!isLoading && (contacts as unknown[]).length === 0 && (
        <div className="card p-10 text-center">
          <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-gray-400">No contacts found</p>
        </div>
      )}

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              {['Name', 'Title', 'Company', 'Email', 'Source', 'Status', ''].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {(contacts as Record<string, unknown>[]).map(contact => (
              <>
                <tr key={contact.id as string}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => setExpandedId(expandedId === contact.id ? null : contact.id as string)}>
                  <td className="px-4 py-3 font-medium text-gray-900">
                    {contact.first_name as string} {contact.last_name as string || ''}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{contact.title as string || '—'}</td>
                  <td className="px-4 py-3 text-gray-500">—</td>
                  <td className="px-4 py-3 text-gray-500">{contact.email as string || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="badge bg-gray-100 text-gray-600">{SOURCE_LABELS[contact.source as string] || contact.source as string || '—'}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={clsx('badge', STATUS_COLORS[contact.status as string] || 'bg-gray-100 text-gray-600')}>
                      {contact.status as string}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {expandedId === contact.id ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </td>
                </tr>
                {expandedId === contact.id && (
                  <tr key={`${contact.id}-expanded`}>
                    <td colSpan={7} className="px-4 py-4 bg-gray-50 border-b border-gray-100">
                      <ContactEmailHistory contactId={contact.id as string} />
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function ContactEmailHistory({ contactId }: { contactId: string }) {
  const { data: emails = [], isLoading } = useQuery({
    queryKey: ['contact-emails', contactId],
    queryFn: () => getContactEmails(contactId),
  })

  if (isLoading) return <div className="text-xs text-gray-400">Loading email history...</div>
  if ((emails as unknown[]).length === 0) return <div className="text-xs text-gray-400 flex items-center gap-1"><Mail className="w-3 h-3" /> No emails yet</div>

  return (
    <div className="space-y-2">
      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Email history</span>
      {(emails as Record<string, unknown>[]).map(e => (
        <div key={e.id as string} className="bg-white rounded-lg p-3 border border-gray-100 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-gray-800">{e.subject as string || '(no subject)'}</span>
            <div className="flex items-center gap-2">
              {e.is_followup && <span className="badge bg-gray-100 text-gray-600">Follow-up #{e.followup_number as number}</span>}
              <span className={clsx('badge', STATUS_COLORS[e.status as string] || 'bg-gray-100 text-gray-600')}>{e.status as string}</span>
            </div>
          </div>
          <p className="text-gray-500 line-clamp-2">{e.body as string}</p>
          <div className="flex gap-4 mt-1 text-gray-400">
            {e.sent_at && <span>Sent {new Date(e.sent_at as string).toLocaleDateString()}</span>}
            {e.opened_at && <span>Opened {new Date(e.opened_at as string).toLocaleDateString()}</span>}
            {e.replied_at && <span className="text-green-600">Replied {new Date(e.replied_at as string).toLocaleDateString()}</span>}
          </div>
        </div>
      ))}
    </div>
  )
}
