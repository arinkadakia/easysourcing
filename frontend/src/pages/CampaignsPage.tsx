import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getCampaigns, deleteCampaign } from '../lib/api'
import { Plus, Megaphone, Trash2, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import clsx from 'clsx'

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  active: 'bg-green-100 text-green-700',
  paused: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-blue-100 text-blue-700',
}

export default function CampaignsPage() {
  const qc = useQueryClient()
  const { data: campaigns = [], isLoading } = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns })
  const deleteMut = useMutation({
    mutationFn: deleteCampaign,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaigns'] }); toast.success('Campaign deleted') },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaigns</h1>
          <p className="text-gray-500 mt-1">Manage your outreach campaigns</p>
        </div>
        <Link to="/campaigns/new" className="btn-primary">
          <Plus className="w-4 h-4" /> New Campaign
        </Link>
      </div>

      {isLoading && (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" />
        </div>
      )}

      {!isLoading && campaigns.length === 0 && (
        <div className="card p-12 text-center">
          <Megaphone className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h3 className="font-medium text-gray-700 mb-1">No campaigns yet</h3>
          <p className="text-sm text-gray-400 mb-4">Create your first campaign to start discovering companies</p>
          <Link to="/campaigns/new" className="btn-primary inline-flex">
            <Plus className="w-4 h-4" /> New Campaign
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {campaigns.map((c: Record<string, unknown>) => (
          <div key={c.id as string} className="card p-5 flex items-center gap-4 group hover:shadow-md transition-shadow">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-1">
                <h3 className="font-semibold text-gray-900 truncate">{c.name as string}</h3>
                <span className={clsx('badge', STATUS_COLORS[c.status as string])}>{c.status as string}</span>
                {c.auto_send && <span className="badge bg-orange-100 text-orange-700">Auto-send ON</span>}
              </div>
              <p className="text-sm text-gray-500 truncate">{(c.ask_description as string) || 'No description'}</p>
              <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                {c.target_industries && (c.target_industries as string[]).length > 0 && (
                  <span>{(c.target_industries as string[]).slice(0, 3).join(', ')}</span>
                )}
                <span>{c.emails_per_day as number}/day limit</span>
                <span>Created {new Date(c.created_at as string).toLocaleDateString()}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => { if (confirm('Delete this campaign?')) deleteMut.mutate(c.id as string) }}
                className="p-2 text-gray-400 hover:text-red-500 transition-colors rounded-lg hover:bg-red-50">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <Link to={`/campaigns/${c.id}`} className="flex items-center gap-1 text-brand-600 hover:text-brand-700 font-medium text-sm">
              View <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  )
}
