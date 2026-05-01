import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { saveProfile } from '../lib/api'
import toast from 'react-hot-toast'
import { ChevronRight, ChevronLeft, Plus, Trash2, Zap } from 'lucide-react'
import clsx from 'clsx'

const STEPS = ['Your Club', 'Past Projects', 'Sample Email']

interface Project { company_name: string; what_we_did: string; outcome: string }
interface FormData {
  name: string
  university: string
  description: string
  team_size: string
  past_projects: Project[]
  voice_sample: string
}

const defaultProject = (): Project => ({ company_name: '', what_we_did: '', outcome: '' })

export default function OnboardingPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [step, setStep] = useState(0)

  const [form, setForm] = useState<FormData>({
    name: '',
    university: '',
    description: '',
    team_size: '',
    past_projects: [defaultProject()],
    voice_sample: '',
  })

  const saveMutation = useMutation({
    mutationFn: (data: unknown) => saveProfile(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] })
      toast.success('Profile saved!')
      navigate('/dashboard')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  function update(field: keyof FormData, value: unknown) {
    setForm(f => ({ ...f, [field]: value }))
  }

  function updateProject(i: number, field: keyof Project, value: string) {
    const projects = [...form.past_projects]
    projects[i] = { ...projects[i], [field]: value }
    update('past_projects', projects)
  }

  function addProject() {
    update('past_projects', [...form.past_projects, defaultProject()])
  }

  function removeProject(i: number) {
    update('past_projects', form.past_projects.filter((_, idx) => idx !== i))
  }

  function handleSubmit() {
    if (!form.name || !form.university) {
      toast.error('Club name and university are required')
      setStep(0)
      return
    }
    if (!form.voice_sample.trim()) {
      toast.error('Please paste a sample email first')
      setStep(2)
      return
    }
    saveMutation.mutate({
      ...form,
      team_size: form.team_size ? parseInt(form.team_size) : null,
      past_projects: form.past_projects.filter(p => p.company_name),
    })
  }

  const stepContent = [
    // Step 0 — Club basics
    <div key="club" className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Club name *</label>
          <input className="input" value={form.name} onChange={e => update('name', e.target.value)}
            placeholder="Berkeley Consulting Group" />
        </div>
        <div>
          <label className="label">University *</label>
          <input className="input" value={form.university} onChange={e => update('university', e.target.value)}
            placeholder="UC Berkeley" />
        </div>
      </div>
      <div>
        <label className="label">Team size</label>
        <input className="input w-32" type="number" value={form.team_size}
          onChange={e => update('team_size', e.target.value)} placeholder="45" />
      </div>
      <div>
        <label className="label">One-liner about the club</label>
        <textarea className="textarea h-20" value={form.description}
          onChange={e => update('description', e.target.value)}
          placeholder="e.g. We're a 45-person consulting club at Berkeley that partners with startups on strategy and ops projects." />
      </div>
    </div>,

    // Step 1 — Past projects
    <div key="projects" className="space-y-4">
      <p className="text-sm text-gray-500">Add a few projects you're proud of — Claude will reference these to show credibility.</p>
      {form.past_projects.map((p, i) => (
        <div key={i} className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">Project {i + 1}</span>
            {form.past_projects.length > 1 && (
              <button onClick={() => removeProject(i)} className="text-gray-400 hover:text-red-500 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <input className="input" value={p.company_name}
            onChange={e => updateProject(i, 'company_name', e.target.value)}
            placeholder="Company name" />
          <textarea className="textarea h-16" value={p.what_we_did}
            onChange={e => updateProject(i, 'what_we_did', e.target.value)}
            placeholder="What did your team do?" />
          <input className="input" value={p.outcome}
            onChange={e => updateProject(i, 'outcome', e.target.value)}
            placeholder="Outcome or result" />
        </div>
      ))}
      <button onClick={addProject} className="btn-secondary w-full justify-center">
        <Plus className="w-4 h-4" /> Add another project
      </button>
    </div>,

    // Step 2 — Sample email
    <div key="sample" className="space-y-4">
      <div className="bg-brand-50 border border-brand-100 rounded-lg p-4 text-sm text-brand-800">
        <p className="font-medium mb-1">Write one real cold email the way you'd naturally write it.</p>
        <p className="text-brand-600">Claude will analyze your style — word choice, length, tone, CTA — and write every outreach email to match it. The better this sample, the better every email you send.</p>
      </div>
      <div>
        <label className="label">Your sample email</label>
        <textarea
          className="textarea h-72 font-mono text-sm leading-relaxed"
          value={form.voice_sample}
          onChange={e => update('voice_sample', e.target.value)}
          placeholder={`Subject: Quick question about [Company]

Hi [Name],

I came across [Company] while researching fintech startups in the Bay Area — really interesting what you're building around embedded payments.

I run the strategy consulting arm at Berkeley Consulting Group. We're a 40-person team of undergrads who do pro bono consulting projects for companies like yours — usually 6-8 week engagements focused on market research, GTM strategy, or operational efficiency.

We've worked with about 25 companies over the past two years. Most recently helped a Series B payments company map their enterprise sales motion.

Would you be open to a quick 20-minute call to see if there's a fit?

[Your name]`}
        />
      </div>
      <p className="text-xs text-gray-400">Don't overthink it — write it like you'd actually send it. Claude will adapt from there.</p>
    </div>,
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl text-gray-900">EasySourcing</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Quick setup</h1>
          <p className="text-gray-500 mt-1">Takes about 2 minutes</p>
        </div>

        {/* Progress */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            {STEPS.map((s, i) => (
              <button key={i} onClick={() => setStep(i)}
                className={clsx('text-xs font-medium transition-colors',
                  i === step ? 'text-brand-600' : i < step ? 'text-gray-500' : 'text-gray-300'
                )}>
                {s}
              </button>
            ))}
          </div>
          <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-brand-600 rounded-full transition-all duration-300"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>
        </div>

        {/* Card */}
        <div className="card p-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">
            {STEPS[step]}
          </h2>
          {stepContent[step]}

          <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-100">
            <button onClick={() => setStep(s => s - 1)} disabled={step === 0} className="btn-secondary">
              <ChevronLeft className="w-4 h-4" /> Back
            </button>
            {step < STEPS.length - 1 ? (
              <button onClick={() => setStep(s => s + 1)} className="btn-primary">
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button onClick={handleSubmit} disabled={saveMutation.isPending} className="btn-primary">
                {saveMutation.isPending ? 'Saving...' : 'Finish setup'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
