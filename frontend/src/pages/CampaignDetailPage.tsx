import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getCampaign, launchCampaign, updateCampaign, stopDiscovery } from '../lib/api'
import toast from 'react-hot-toast'
import { Rocket, Pause, Play, Mail, Users, Building2, RefreshCw, StopCircle } from 'lucide-react'
import clsx from 'clsx'

const STATUS_COLORS: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  active: 'bg-green-100 text-green-700',
  paused: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-blue-100 text-blue-700',
}

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()

  const { data: campaign, isLoading } = useQuery({
    queryKey: ['campaign', id],
    queryFn: () => getCampaign(id!),
    refetchInterval: 5_000,
  })

  const launchMut = useMutation({
    mutationFn: () => launchCampaign(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaign', id] }); toast.success('Discovery launched!') },
    onError: (e: Error) => toast.error(e.message),
  })

  const pauseMut = useMutation({
    mutationFn: (status: string) => updateCampaign(id!, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['campaign', id] }),
    onError: (e: Error) => toast.error(e.message),
  })

  const stopMut = useMutation({
    mutationFn: () => stopDiscovery(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['campaign', id] }); toast.success('Discovery stopped and data cleared') },
    onError: (e: Error) => toast.error(e.message),
  })

  if (isLoading) return <div className="p-8 flex justify-center"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-600" /></div>
  if (!campaign) return <div className="p-8 text-gray-500">Campaign not found</div>

  const progress = campaign.discovery_progress || {}
  const isRunning = campaign.discovery_status === 'running'
  const discoveryDone = progress.stage && !isRunning
  const foundNothing = discoveryDone && (progress.companies_found ?? 0) === 0

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-start justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold text-gray-900">{campaign.name}</h1>
            <span className={clsx('badge', STATUS_COLORS[campaign.status])}>{campaign.status}</span>
            {campaign.auto_send && <span className="badge bg-orange-100 text-orange-700">Auto-send</span>}
          </div>
          <p className="text-gray-500">{campaign.ask_description}</p>
        </div>
        <div className="flex gap-2">
          {/* Stop & clear — show whenever campaign is active or discovery has run */}
          {(isRunning || discoveryDone || campaign.status === 'active') && (
            <button
              onClick={() => { if (confirm('Stop discovery and delete all companies, contacts, and emails found so far?')) stopMut.mutate() }}
              disabled={stopMut.isPending}
              className="btn-danger"
            >
              <StopCircle className="w-4 h-4" />
              {stopMut.isPending ? 'Clearing...' : 'Stop & Clear'}
            </button>
          )}
          {/* Re-run if discovery already completed */}
          {discoveryDone && !isRunning && (
            <button onClick={() => launchMut.mutate()} disabled={launchMut.isPending} className="btn-secondary">
              <RefreshCw className={clsx('w-4 h-4', launchMut.isPending && 'animate-spin')} />
              Find More Companies
            </button>
          )}
          {/* First launch */}
          {campaign.status === 'draft' && !discoveryDone && (
            <button onClick={() => launchMut.mutate()} disabled={launchMut.isPending} className="btn-primary">
              <Rocket className="w-4 h-4" /> Launch Discovery
            </button>
          )}
          {campaign.status === 'active' && (
            <button onClick={() => pauseMut.mutate('paused')} className="btn-secondary">
              <Pause className="w-4 h-4" /> Pause
            </button>
          )}
          {campaign.status === 'paused' && (
            <button onClick={() => pauseMut.mutate('active')} className="btn-primary">
              <Play className="w-4 h-4" /> Resume
            </button>
          )}
        </div>
      </div>

      {/* Discovery progress */}
      {(isRunning || discoveryDone) && (
        <div className={clsx('card p-5 mb-6 border', foundNothing ? 'bg-red-50 border-red-100' : 'bg-brand-50 border-brand-100')}>
          <div className="flex items-center gap-3 mb-2">
            {isRunning && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-brand-600" />}
            <span className={clsx('font-medium text-sm', foundNothing ? 'text-red-700' : 'text-brand-800')}>
              {isRunning ? 'Discovery running...' : foundNothing ? 'Discovery finished but found 0 companies' : 'Discovery complete'}
            </span>
          </div>
          <div className={clsx('flex gap-6 text-sm', foundNothing ? 'text-red-600' : 'text-brand-700')}>
            <span><strong>{progress.companies_found ?? 0}</strong> companies found</span>
            <span><strong>{progress.contacts_found ?? 0}</strong> contacts found</span>
            {progress.error && <span className="text-red-600">Error: {progress.error}</span>}
          </div>
          {foundNothing && (
            <p className="text-xs text-red-500 mt-2">
              Try broadening your target industries or removing the company size filter, then click Re-run Discovery.
            </p>
          )}
        </div>
      )}

      {/* Quick links */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { to: `/companies?campaign_id=${id}`, icon: Building2, label: 'View Companies', color: 'text-blue-600' },
          { to: `/contacts?campaign_id=${id}`, icon: Users, label: 'View Contacts', color: 'text-violet-600' },
          { to: `/queue?campaign_id=${id}`, icon: Mail, label: 'Email Queue', color: 'text-brand-600' },
        ].map(({ to, icon: Icon, label, color }) => (
          <Link key={to} to={to} className="card p-4 flex items-center gap-3 hover:shadow-md transition-shadow">
            <Icon className={clsx('w-5 h-5', color)} />
            <span className="font-medium text-sm text-gray-800">{label}</span>
          </Link>
        ))}
      </div>

      {/* Campaign details */}
      <div className="card p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Campaign details</h2>
        <div className="grid grid-cols-2 gap-6 text-sm">
          {[
            ['Industries', (campaign.target_industries || []).join(', ') || '—'],
            ['Company size', campaign.target_company_size || '—'],
            ['What we offer', campaign.what_we_offer || '—'],
            ['Timeline', campaign.timeline || '—'],
            ['Deliverables', campaign.deliverables || '—'],
            ['Emails per day', String(campaign.emails_per_day)],
            ['Max companies', String(campaign.max_companies ?? 50)],
            ['Follow-up delay', `${campaign.followup_delay_days} days`],
            ['Auto-followup', campaign.auto_followup ? 'On' : 'Off'],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-gray-400 font-medium">{label}</dt>
              <dd className="text-gray-800 mt-0.5">{value}</dd>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
