import axios from 'axios'
import { supabase } from './supabase'

export const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const msg = err.response?.data?.detail || err.message || 'Request failed'
    return Promise.reject(new Error(typeof msg === 'string' ? msg : JSON.stringify(msg)))
  }
)

export const saveUserSettings = (data: { sender_email: string; sender_name: string }) =>
  api.post('/user-settings', data).then(r => r.data)
export const getUserSettings = () => api.get('/user-settings').then(r => r.data)

// Profile
export const getProfile = () => api.get('/profile').then(r => r.data)
export const saveProfile = (data: unknown) => api.post('/profile', data).then(r => r.data)

// Campaigns
export const getCampaigns = () => api.get('/campaigns').then(r => r.data)
export const getCampaign = (id: string) => api.get(`/campaigns/${id}`).then(r => r.data)
export const createCampaign = (data: unknown) => api.post('/campaigns', data).then(r => r.data)
export const updateCampaign = (id: string, data: unknown) => api.patch(`/campaigns/${id}`, data).then(r => r.data)
export const launchCampaign = (id: string) => api.post(`/campaigns/${id}/launch`).then(r => r.data)
export const stopDiscovery = (id: string) => api.post(`/campaigns/${id}/stop-discovery`).then(r => r.data)
export const deleteCampaign = (id: string) => api.delete(`/campaigns/${id}`).then(r => r.data)

// Companies
export const getCompanies = (params: Record<string, string>) =>
  api.get('/companies', { params }).then(r => r.data)
export const getCompany = (id: string) => api.get(`/companies/${id}`).then(r => r.data)
export const getCompanyStats = (id: string) => api.get(`/companies/${id}/stats`).then(r => r.data)

// Contacts
export const getContacts = (params: Record<string, string>) =>
  api.get('/contacts', { params }).then(r => r.data)
export const getContact = (id: string) => api.get(`/contacts/${id}`).then(r => r.data)
export const createContact = (data: unknown) => api.post('/contacts', data).then(r => r.data)
export const getContactEmails = (id: string) => api.get(`/contacts/${id}/emails`).then(r => r.data)

// Emails
export const getEmailQueue = (campaignId?: string) =>
  api.get('/emails/queue', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)
export const getEmails = (params: Record<string, string>) =>
  api.get('/emails', { params }).then(r => r.data)
export const updateEmail = (id: string, data: unknown) => api.patch(`/emails/${id}`, data).then(r => r.data)
export const approveEmail = (id: string) => api.post(`/emails/${id}/approve`).then(r => r.data)
export const discardEmail = (id: string) => api.post(`/emails/${id}/discard`).then(r => r.data)
export const approveAll = (campaignId: string) =>
  api.post('/emails/approve-all', null, { params: { campaign_id: campaignId } }).then(r => r.data)
export const getQueueSummary = (campaignId?: string) =>
  api.get('/emails/stats/queue-summary', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)

// Analytics
export const getOverview = (campaignId?: string) =>
  api.get('/analytics/overview', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)
export const getRecentEvents = (campaignId?: string) =>
  api.get('/analytics/events', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)
export const getEmailsPerDay = (campaignId?: string) =>
  api.get('/analytics/emails-per-day', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)
export const getRatesOverTime = (campaignId?: string) =>
  api.get('/analytics/rates-over-time', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)
export const getByIndustry = (campaignId?: string) =>
  api.get('/analytics/by-industry', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)
export const getByTitle = (campaignId?: string) =>
  api.get('/analytics/by-title', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)
export const getEmailsTable = (campaignId?: string) =>
  api.get('/analytics/emails-table', { params: campaignId ? { campaign_id: campaignId } : {} }).then(r => r.data)

// Preview email
export const generatePreview = (profileData: unknown) =>
  api.post('/profile/preview', profileData).then(r => r.data)
