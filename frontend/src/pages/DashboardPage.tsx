import { useQuery } from '@tanstack/react-query'
import { getOverview, getRecentEvents } from '../lib/api'
import { Building2, Users, Mail, TrendingUp, MessageSquare, Calendar } from 'lucide-react'
import clsx from 'clsx'

const EVENT_LABELS: Record<string, { label: string; color: string }> = {
  open: { label: 'Email opened', color: 'bg-blue-100 text-blue-700' },
  click: { label: 'Link clicked', color: 'bg-purple-100 text-purple-700' },
  reply: { label: 'Reply received', color: 'bg-green-100 text-green-700' },
  send: { label: 'Email sent', color: 'bg-gray-100 text-gray-700' },
  bounce: { label: 'Email bounced', color: 'bg-red-100 text-red-700' },
  unsubscribe: { label: 'Unsubscribed', color: 'bg-orange-100 text-orange-700' },
}

export default function DashboardPage() {
  const { data: overview } = useQuery({ queryKey: ['overview'], queryFn: () => getOverview(), refetchInterval: 30_000 })
  const { data: events } = useQuery({ queryKey: ['recent-events'], queryFn: () => getRecentEvents(), refetchInterval: 30_000 })

  const stats = [
    { label: 'Companies Discovered', value: overview?.companies_discovered ?? 0, icon: Building2, color: 'text-blue-600 bg-blue-50' },
    { label: 'Contacts Found', value: overview?.contacts_found ?? 0, icon: Users, color: 'text-violet-600 bg-violet-50' },
    { label: 'Emails Sent', value: overview?.emails_sent ?? 0, icon: Mail, color: 'text-brand-600 bg-brand-50' },
    { label: 'Open Rate', value: `${overview?.open_rate ?? 0}%`, icon: TrendingUp, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Reply Rate', value: `${overview?.reply_rate ?? 0}%`, icon: MessageSquare, color: 'text-amber-600 bg-amber-50' },
    { label: 'Meetings Booked', value: overview?.meetings_booked ?? 0, icon: Calendar, color: 'text-pink-600 bg-pink-50' },
  ]

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 mt-1">Overview of your outreach activity</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-5 mb-8">
        {stats.map(s => (
          <div key={s.label} className="card p-5">
            <div className="flex items-center gap-4">
              <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0', s.color)}>
                <s.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent activity */}
      <div className="card">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Recent Activity</h2>
          <p className="text-xs text-gray-400 mt-0.5">Updates every 30 seconds</p>
        </div>
        <div className="divide-y divide-gray-50">
          {events?.length === 0 && (
            <p className="px-6 py-8 text-center text-sm text-gray-400">No activity yet — launch a campaign to get started</p>
          )}
          {(events || []).map((event: Record<string, unknown>, i: number) => {
            const type = event.event_type as string
            const meta = EVENT_LABELS[type] || { label: type, color: 'bg-gray-100 text-gray-600' }
            const email = event.emails as Record<string, unknown> | undefined
            const contact = email?.contacts as Record<string, unknown> | undefined
            const company = contact?.companies as Record<string, unknown> | undefined
            const name = contact ? `${contact.first_name} ${contact.last_name || ''}`.trim() : 'Unknown'
            return (
              <div key={i} className="px-6 py-3 flex items-center gap-3">
                <span className={clsx('badge', meta.color)}>{meta.label}</span>
                <span className="text-sm text-gray-700 flex-1">
                  {name}{company ? ` at ${company.name}` : ''}
                  {email?.subject ? ` — "${email.subject}"` : ''}
                </span>
                <span className="text-xs text-gray-400">
                  {event.occurred_at ? new Date(event.occurred_at as string).toLocaleTimeString() : ''}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
