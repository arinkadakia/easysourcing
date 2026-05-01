import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCampaigns, getEmailsPerDay, getRatesOverTime, getByIndustry, getByTitle, getEmailsTable } from '../lib/api'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import clsx from 'clsx'

const COLORS = ['#4f6ef7', '#7590ff', '#a5b4fc', '#c7d2fe', '#e0e7ff', '#818cf8', '#6366f1']
const STATUS_COLORS: Record<string, string> = {
  sent: 'bg-blue-100 text-blue-700',
  opened: 'bg-brand-100 text-brand-700',
  clicked: 'bg-purple-100 text-purple-700',
  replied: 'bg-green-100 text-green-700',
  bounced: 'bg-red-100 text-red-600',
  draft: 'bg-gray-100 text-gray-600',
  approved: 'bg-yellow-100 text-yellow-700',
}

export default function AnalyticsPage() {
  const [selectedCampaign, setSelectedCampaign] = useState('')
  const { data: campaigns = [] } = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns })
  const cid = selectedCampaign || undefined

  const { data: emailsPerDay = [] } = useQuery({ queryKey: ['emails-per-day', cid], queryFn: () => getEmailsPerDay(cid) })
  const { data: ratesOverTime = [] } = useQuery({ queryKey: ['rates-over-time', cid], queryFn: () => getRatesOverTime(cid) })
  const { data: byIndustry = [] } = useQuery({ queryKey: ['by-industry', cid], queryFn: () => getByIndustry(cid) })
  const { data: byTitle = [] } = useQuery({ queryKey: ['by-title', cid], queryFn: () => getByTitle(cid) })
  const { data: emailsTable = [] } = useQuery({ queryKey: ['emails-table', cid], queryFn: () => getEmailsTable(cid) })

  const industryPieData = (byIndustry as Record<string, unknown>[])
    .filter(d => (d.sent as number) > 0)
    .map(d => ({ name: d.industry as string, value: d.replied as number || d.sent as number }))

  const titleBarData = (byTitle as Record<string, unknown>[]).map(d => ({
    title: (d.title as string).slice(0, 25),
    sent: d.sent,
    replied: d.replied,
  }))

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-gray-500 mt-1">Email performance across your campaigns</p>
        </div>
        <select className="input w-52" value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}>
          <option value="">All campaigns</option>
          {(campaigns as Record<string, unknown>[]).map(c => (
            <option key={c.id as string} value={c.id as string}>{c.name as string}</option>
          ))}
        </select>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-2 gap-6 mb-8">
        {/* Emails per day */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Emails sent per day</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={emailsPerDay as Record<string, unknown>[]}>
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={v => v.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#4f6ef7" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Rates over time */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Open & reply rate over time</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={ratesOverTime as Record<string, unknown>[]}>
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={v => v.slice(5)} />
              <YAxis tick={{ fontSize: 10 }} unit="%" />
              <Tooltip formatter={(v) => `${v}%`} />
              <Legend />
              <Line type="monotone" dataKey="open_rate" stroke="#4f6ef7" name="Open rate" dot={false} />
              <Line type="monotone" dataKey="reply_rate" stroke="#10b981" name="Reply rate" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* By industry pie */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Engagement by industry</h3>
          {industryPieData.length === 0 ? (
            <div className="flex items-center justify-center h-[200px] text-sm text-gray-400">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={industryPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={e => e.name}>
                  {industryPieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* By title */}
        <div className="card p-5">
          <h3 className="font-semibold text-gray-800 mb-4">Response by contact title</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={titleBarData} layout="vertical">
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis dataKey="title" type="category" tick={{ fontSize: 9 }} width={120} />
              <Tooltip />
              <Legend />
              <Bar dataKey="sent" fill="#c7d2fe" name="Sent" />
              <Bar dataKey="replied" fill="#4f6ef7" name="Replied" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Campaign comparison if multiple */}
      {(campaigns as unknown[]).length > 1 && (
        <div className="card mb-8 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-800">Campaign comparison</h3>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['Campaign', 'Status', 'Industries', 'Emails/day', 'Created'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {(campaigns as Record<string, unknown>[]).map(c => (
                <tr key={c.id as string}>
                  <td className="px-4 py-3 font-medium text-gray-900">{c.name as string}</td>
                  <td className="px-4 py-3"><span className="badge bg-gray-100 text-gray-600">{c.status as string}</span></td>
                  <td className="px-4 py-3 text-gray-500">{((c.target_industries as string[]) || []).slice(0, 2).join(', ') || '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{c.emails_per_day as number}</td>
                  <td className="px-4 py-3 text-gray-500">{new Date(c.created_at as string).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* All emails table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-800">All sent emails</h3>
        </div>
        {(emailsTable as unknown[]).length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-gray-400">No sent emails yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {['Subject', 'Recipient', 'Company', 'Status', 'Sent', 'Opened', 'Replied'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {(emailsTable as Record<string, unknown>[]).map(e => {
                  const contact = e.contacts as Record<string, unknown> | undefined
                  const company = e.companies as Record<string, unknown> | undefined
                  return (
                    <tr key={e.id as string} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900 max-w-[200px] truncate">{e.subject as string || '—'}</td>
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                        {contact ? `${contact.first_name} ${contact.last_name || ''}`.trim() : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-500">{company?.name as string || '—'}</td>
                      <td className="px-4 py-3">
                        <span className={clsx('badge text-xs', STATUS_COLORS[e.status as string] || 'bg-gray-100 text-gray-600')}>
                          {e.status as string}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{e.sent_at ? new Date(e.sent_at as string).toLocaleDateString() : '—'}</td>
                      <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{e.opened_at ? new Date(e.opened_at as string).toLocaleDateString() : '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {e.replied_at ? <span className="text-green-600">{new Date(e.replied_at as string).toLocaleDateString()}</span> : <span className="text-gray-300">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
