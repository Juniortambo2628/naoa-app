import axios from 'axios';
import { toast } from 'react-hot-toast';
import { getAssetUrl } from '../utils/assetUrl';
import { weddingBase, weddingSlug, siteUrl } from '../utils/wedding';

let baseURL = import.meta.env.VITE_API_URL || '/api';

// Safety check: Ensure the URL is absolute in production
if (baseURL && !baseURL.startsWith('http') && baseURL.includes('.')) {
  baseURL = `https://${baseURL}`;
}

const api = axios.create({
  baseURL: baseURL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor for adding auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Every request works on the wedding whose pages we're on (see utils/wedding).
    const slug = weddingSlug();
    if (slug && !config.headers['X-Wedding']) {
      config.headers['X-Wedding'] = slug;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: unwrap ApiResponse envelope { success, data } -> data
api.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (
      payload &&
      typeof payload === 'object' &&
      'success' in payload &&
      'data' in payload
    ) {
      response.data = payload.data;
    }
    return response;
  },
  (error) => {
    // Denied by role (e.g. a viewer saving): one explanatory toast, not one per request.
    if (error.response?.status === 403 && error.response.data?.reason === 'role') {
      toast.error(error.response.data.message || 'You don’t have permission to do that.', { id: 'role-denied' });
    }
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token');
      const base = weddingBase();
      if (window.location.pathname.startsWith(`${base}/admin`)) {
        window.location.href = `${base}/admin`;
      }
    }
    return Promise.reject(error);
  }
);

// Re-export for backward compatibility with existing imports
export { getAssetUrl };

export default api;

// Guest services
export const guestService = {
  // Get guest by unique code
  getByCode: (code) => api.get(`/guests/code/${code}`),
  
  // Submit RSVP
  submitRSVP: (code, data) => api.post(`/guests/code/${code}/rsvp`, data),

  // One reminder to RSVP: { via: 'email' | 'whatsapp', contact, agree }, or {} to take it off
  remindMe: (code, data) => api.post(`/guests/code/${code}/reminder`, data),
  
  // Update guest location (public - guest self-reporting)
  updateLocation: (code, data) => api.post(`/guests/code/${code}/location`, data),
  
  // Get all guest locations (admin)
  getLocations: () => api.get('/guests/locations'),
  
  // Travel details
  getTravel: (code) => api.get(`/guests/code/${code}/travel`),
  saveTravel: (code, data) => api.post(`/guests/code/${code}/travel`, data),
  uploadTicket: (code, file) => {
    const formData = new FormData();
    formData.append('ticket', file);
    return api.post(`/guests/code/${code}/travel/ticket`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteTicket: (code) => api.delete(`/guests/code/${code}/travel/ticket`),
  
  // Get all guests (admin)
  getAll: (params) => api.get('/guests', { params }),

  bulkDelete: (ids) => api.post('/guests/bulk-delete', { ids }),
  restore: (ids) => api.post('/guests/restore', { ids }),

  // Duplicate detection & merging (admin)
  getDuplicates: () => api.get('/guests/duplicates'),
  merge: (keepId, mergeIds) => api.post('/guests/merge', { keep_id: keepId, merge_ids: mergeIds }),
  
  // Create guest
  create: (data) => api.post('/guests', data),
  
  // Update guest
  update: (id, data) => api.put(`/guests/${id}`, data),
  
  // Delete guest
  delete: (id) => api.delete(`/guests/${id}`),

  // Mark WhatsApp invite sent
  markWhatsappInvite: (id, data = {}, eventId) => api.post(`/guests/${id}/whatsapp-invite`, { ...data, ...forEvent(eventId) }),
  // Undo a WhatsApp invite marked as sent
  unmarkWhatsappInvite: (id, eventId) => api.delete(`/guests/${id}/whatsapp-invite`, { data: forEvent(eventId) }),
  
  // Import guests from Excel
  import: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/guests/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Validate import and find conflicts
  validateImport: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/guests/validate-import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Confirm import with resolutions
  confirmImport: (data) => api.post('/guests/import-confirm', data),
  
  // Export guests to Excel
  export: () => api.get('/export/guests', { responseType: 'blob' }),

  // Export the invitation tracker (invite status, codes, WhatsApp messages).
  // base_url keeps exported invitation links identical to the dashboard's.
  exportTracker: (params = {}) => api.get('/export/guest-tracker', {
    params: { base_url: siteUrl(), ...params },
    responseType: 'blob',
  }),

  // Get guest statistics
  getStats: () => api.get('/guests/statistics'),

  // Bulk update guests
  bulkUpdate: (ids, data) => api.post('/guests/bulk-update', { ids, data }),

  // Reset RSVP status (admin)
  resetRSVP: (id) => api.post(`/guests/${id}/reset-rsvp`),

  // Bulk resend confirmation emails (admin)
  resendConfirmationBulk: (ids) => api.post('/guests/bulk-resend-confirmation', { ids }),
};

// `{ event_id }` for an event other than the main one; nothing for the wedding day.
const forEvent = (eventId) => (eventId ? { event_id: eventId } : {});

// Each event's guest list and invitation designs (admin), and a guest's
// invitation to one event (public).
export const eventService = {
  getGuests: (eventId, params) => api.get(`/events/${eventId}/guests`, { params }),
  invite: (eventId, guestIds, data = {}) => api.post(`/events/${eventId}/guests`, { guest_ids: guestIds, ...data }),
  remove: (eventId, guestIds) => api.delete(`/events/${eventId}/guests`, { data: { guest_ids: guestIds } }),
  updateGuest: (eventId, guestId, data) => api.patch(`/events/${eventId}/guests/${guestId}`, data),
  getDesign: (eventId, type = 'invitation') => api.get(`/events/${eventId}/designs/${type}`),
  saveDesign: (eventId, type, design) => api.put(`/events/${eventId}/designs/${type}`, { design }),
  getInvitation: (code, eventId) => api.get(`/guests/code/${code}/events/${eventId}/invitation`),
};

// Community contributions to the traditions guide (read: anyone; write: signed in).
export const contributionService = {
  getForTradition: (tradition) => api.get(`/traditions/${tradition}/contributions`),
  getCommunities: () => api.get('/contributions/communities'),
  create: (data) => api.post('/contributions', data),
  vote: (id, value) => api.post(`/contributions/${id}/vote`, { value }),
  flag: (id, reason, note) => api.post(`/contributions/${id}/flag`, { reason, note }),
  remove: (id) => api.delete(`/contributions/${id}`),
};

// Plan it with Naoa: a community's ceremonies as the wedding's events (admin).
export const planService = {
  plan: (tradition, stages) => api.post(`/traditions/${tradition}/plan`, { stages }),
};

// Machine translation from English (admin), for the languages Google supports.
export const translateService = {
  translate: async (text, targetLang) => (await api.post('/translate', { text, target_lang: targetLang })).data.translation,
};

// Event/Schedule services
export const scheduleService = {
  // Get event schedule (Events list for Admin)
  getSchedule: () => api.get('/schedule/events'),

  // Get timeline (Items list for Public Programme)
  // With a guest's code, also the invited-only events they're invited to.
  getTimeline: (code) => api.get('/schedule/full', { params: code ? { code } : {} }),
  
  // Get live updates
  getLiveUpdates: (code) => api.get('/schedule/updates', { params: code ? { code } : {} }),
  
  // Update schedule item (admin)
  updateItem: (id, data) => api.put(`/schedule/items/${id}`, data),

  // Delete schedule item (admin)
  deleteItem: (id) => api.delete(`/schedule/items/${id}`),
  
  // Add schedule item (admin)
  createItem: (eventId, data) => api.post(`/schedule/events/${eventId}/items`, data),

  // Create event (admin)
  createEvent: (data) => api.post('/schedule/events', data),

  // Update event (admin)
  updateEvent: (id, data) => api.put(`/schedule/events/${id}`, data),

  // Delete event (admin)
  deleteEvent: (id) => api.delete(`/schedule/events/${id}`),
  
  // Post live update (admin)
  postUpdate: (data) => api.post('/schedule/updates', data),
};

// Gift registry services
export const giftService = {
  // Get all gifts
  getAll: () => api.get('/gifts'),

  // Get every gift, hidden ones included (admin)
  getAllAdmin: () => api.get('/gifts/all'),
  
  // Claim a gift
  claim: (id, data) => api.post(`/gifts/${id}/claim`, data),
  
  // Create gift (admin)
  create: (data) => api.post('/gifts', data),
  
  // Update gift (admin)
  update: (id, data) => api.put(`/gifts/${id}`, data),
  
  // Delete gift (admin)
  delete: (id) => api.delete(`/gifts/${id}`),

  // Remove a claim / undo a reservation (admin)
  removeClaim: (claimId) => api.delete(`/gifts/claims/${claimId}`),

  // Get gift statistics
  getStats: () => api.get('/gifts/statistics'),
};

// Table services (Seating Chart)
export const tableService = {
  getAll: (eventId) => api.get('/tables', { params: forEvent(eventId) }),
  getPublic: () => api.get('/tables/public'),
  create: (data, eventId) => api.post('/tables', { ...data, ...forEvent(eventId) }),
  update: (id, data) => api.put(`/tables/${id}`, data),
  delete: (id) => api.delete(`/tables/${id}`),
  assignGuest: (tableId, guestId) => api.post(`/tables/${tableId}/assign`, { guest_id: guestId }),
  unassignGuest: (guestId, eventId) => api.post(`/tables/guests/${guestId}/unassign`, forEvent(eventId)),
};

// Gallery services
export const galleryService = {
  getAll: () => api.get('/gallery'),
  create: (data) => api.post('/gallery', data),
  update: (id, data) => api.put(`/gallery/${id}`, data),
  delete: (id) => api.delete(`/gallery/${id}`),
  reorder: (items) => api.post('/gallery/reorder', { items }),
  // Plan §4.10: "remove this photo of me / my child" (public), and the couple settling them.
  requestRemoval: (id, data) => api.post(`/gallery/${id}/removal-request`, data),
  getRemovalRequests: () => api.get('/gallery/removal-requests'),
  resolveRemoval: (id, data) => api.post(`/gallery/removal-requests/${id}/resolve`, data),

  // Public guest photo upload (multipart: image, guest_name, caption?)
  guestUpload: (formData) =>
    api.post('/gallery/guest-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// CMS / Content services
export const contentService = {
  getAll: () => api.get('/content'),
  get: (key) => api.get(`/content/${key}`),
  update: (key, data) => api.post(`/content/${key}`, data),
  uploadMedia: (formData, onProgress) => api.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
          if (onProgress) {
              const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              onProgress(percentCompleted);
          }
      }
  })
};

// Settings services
export const settingService = {
  // Get all settings (admin, requires auth)
  getAll: () => api.get('/settings'),

  // Get the public, whitelisted subset of settings (guest-facing pages)
  getPublic: () => api.get('/public/settings'),

  // Update settings
  update: (settings) => api.post('/settings', { settings }),
};

// Invitation services
export const invitationService = {
  // Send invitation email
  send: (guestId, data, eventId) => api.post(`/invitations/${guestId}/send`, { ...data, ...forEvent(eventId) }),
  
  // Send bulk invitations
  sendBulk: (guestIds, eventId) => api.post('/invitations/send-bulk', { guest_ids: guestIds, ...forEvent(eventId) }),
  
  // Resend invitation
  resend: (guestId) => api.post(`/invitations/${guestId}/resend`),
};

// 2FA services
export const twoFactorService = {
  setup: () => api.post('/2fa/setup'),
  confirm: (code) => api.post('/2fa/confirm', { code }),
  disable: () => api.post('/2fa/disable'),
  newRecoveryCodes: () => api.post('/2fa/recovery-codes'),
};


// Notification services
export const notificationService = {
  getRecent: () => api.get('/notifications'),
  markAllRead: () => api.post('/notifications/mark-read'),
};

// Song Request Admin services
export const songRequestService = {
  getAll: () => api.get('/song-requests'),
  // Songs to pick from while a guest types
  search: (query) => api.get('/songs/search', { params: { query } }),
  // Toggle the played flag; `played = false` un-marks a song.
  setPlayed: (id, played = true) => api.patch(`/song-requests-admin/${id}/played`, { played }),
  markPlayed: (id) => api.patch(`/song-requests-admin/${id}/played`, { played: true }),
  delete: (id) => api.delete(`/song-requests-admin/${id}`),
};

// The couple's playlist: theirs to put together, and what guests see once it's on
export const playlistService = {
  getForGuests: () => api.get('/playlist'),
  getAll: () => api.get('/playlist-admin'),
  add: (song) => api.post('/playlist-admin', song), // { title, artist }
  addRequests: (requests) => api.post('/playlist-admin', { requests }),
  reorder: (ids) => api.put('/playlist-admin/reorder', { ids }),
  remove: (id) => api.delete(`/playlist-admin/${id}`),
};

// What played at the wedding, and when ("What was that song?")
export const playedSongService = {
  getForGuests: () => api.get('/played-songs'),
  getAll: () => api.get('/played-songs-admin'),
  add: (song) => api.post('/played-songs-admin', song), // { title, artist, time? } or { playlist_song_id }
  remove: (id) => api.delete(`/played-songs-admin/${id}`),
};

// Guestbook Admin services
export const guestbookService = {
  getAll: () => api.get('/guestbook'),
  approve: (id) => api.patch(`/guestbook-admin/${id}/approve`),
  delete: (id) => api.delete(`/guestbook-admin/${id}`),
};

// FAQ services
/** Uploaded paperwork: read by Naoa, reviewed by a person, then confirmed into the budget. */
export const documentService = {
  list: () => api.get('/documents'),
  get: (id) => api.get(`/documents/${id}`),
  upload: (files) => {
    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append('files[]', file));
    return api.post('/documents', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  /** The original file as a blob (the request carries the sign-in token, which an <img src> can't). */
  file: (id) => api.get(`/documents/${id}/file`, { responseType: 'blob' }),
  retry: (id) => api.post(`/documents/${id}/retry`),
  confirm: (id, data) => api.post(`/documents/${id}/confirm`, data),
  reject: (id) => api.post(`/documents/${id}/reject`),
  remove: (id) => api.delete(`/documents/${id}`),
};

/** Pasted M-Pesa and bank messages: read (nothing stored), then record the chosen payments. */
export const paymentMessageService = {
  parse: (text) => api.post('/payment-messages/parse', { text }),
  /** Screenshots and transfer slips → message text (files aren't kept). */
  readFiles: (files) => {
    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append('files[]', file));
    return api.post('/payment-messages/read-files', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  confirm: (text, rows) => api.post('/payment-messages/confirm', { text, rows }),
};

export const budgetService = {
  get: () => api.get('/budget'),
  update: (data) => api.put('/budget', data),
  createItem: (data) => api.post('/budget/items', data),
  updateItem: (id, data) => api.put(`/budget/items/${id}`, data),
  deleteItem: (id) => api.delete(`/budget/items/${id}`),
  addPayment: (itemId, data) => api.post(`/budget/items/${itemId}/payments`, data),
  deletePayment: (id) => api.delete(`/budget/payments/${id}`),
  applyCredit: (creditId, budgetItemId) => api.post(`/budget/credits/${creditId}/apply`, { budget_item_id: budgetItemId }),
  dismissConflict: (id) => api.post(`/budget/conflicts/${id}/dismiss`),
  // Payment Level 1 (gated): prompt a phone to pay the line's vendor, then follow the result.
  sendStkPush: (itemId, data) => api.post(`/budget/${itemId}/stk-push`, data),
};

export const taskService = {
  getAll: () => api.get('/tasks'),
  create: (data) => api.post('/tasks', data),
  update: (id, data) => api.put(`/tasks/${id}`, data),
  toggle: (id) => api.post(`/tasks/${id}/toggle`),
  delete: (id) => api.delete(`/tasks/${id}`),
  addSuggested: () => api.post('/tasks/suggested'),
};

/** The Wedding Team page and key persons (roles are guests' parts in the wedding). */
export const weddingTeamService = {
  get: () => api.get('/wedding-team'),
  add: (data) => api.post('/wedding-team', data),
  update: (id, data) => api.put(`/wedding-team/${id}`, data),
  remove: (id) => api.delete(`/wedding-team/${id}`),
};

/** Each event's run-sheet: slots with owners and vendors, and the clashes found. */
export const runSheetService = {
  get: () => api.get('/run-sheet'),
  add: (eventId, data) => api.post(`/run-sheet/events/${eventId}/slots`, data),
  update: (id, data) => api.put(`/run-sheet/slots/${id}`, data),
  remove: (id) => api.delete(`/run-sheet/slots/${id}`),
  dismissConflict: (id) => api.post(`/run-sheet/conflicts/${id}/dismiss`),
};

/** Guest stays (rooms the planner arranges) and each property's room list. */
export const stayService = {
  getAll: () => api.get('/guest-stays'),
  add: (data) => api.post('/guest-stays', data),
  update: (id, data) => api.put(`/guest-stays/${id}`, data),
  remove: (id) => api.delete(`/guest-stays/${id}`),
  getRoomList: (property) => api.get('/guest-stays/room-list', { params: { property } }),
  downloadRoomList: (property) => api.get('/guest-stays/room-list', { params: { property, format: 'csv' }, responseType: 'blob' }),
};

/** Everything in the plan with a date (events, to-dos, payments, deadlines, check-ins). */
export const planCalendarService = {
  get: () => api.get('/plan-calendar'),
};

/** Suggestions waiting for someone (accept adds their to-dos). */
export const suggestionService = {
  getAll: () => api.get('/suggestions'),
  accept: (id) => api.post(`/suggestions/${id}/accept`),
  dismiss: (id) => api.post(`/suggestions/${id}/dismiss`),
};

export const faqService = {
  getAll: () => api.get('/faqs'),
  create: (data) => api.post('/faqs', data),
  update: (id, data) => api.put(`/faqs/${id}`, data),
  delete: (id) => api.delete(`/faqs/${id}`),
  reorder: (ids) => api.put('/faqs/reorder', { ids }), // the OKJT kit's FaqController: the ids, first to last
};

// Admin user services
export const userService = {
  getAll: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
};

// Backups (admin)
export const backupService = {
  getAll: () => api.get('/backups'),
  create: (includeUploads = false) => api.post('/backups', { include_uploads: includeUploads }),
  download: (name) => api.get(`/backups/${encodeURIComponent(name)}/download`, { responseType: 'blob' }),
  restore: (name) => api.post(`/backups/${encodeURIComponent(name)}/restore`),
  verify: (name) => api.post(`/backups/${encodeURIComponent(name)}/verify`),
  delete: (name) => api.delete(`/backups/${encodeURIComponent(name)}`),
};

// Polaroid services
export const polaroidService = {
  getAll: (params) => api.get('/polaroid-images', { params }),
  getByDate: (date) => api.get('/polaroid-images', { params: { date } }),
  create: (data) => api.post('/polaroid-images', data),
  uploadLive: (formData) => api.post('/polaroid-images/live', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  update: (id, data) => api.put(`/polaroid-images/${id}`, data),
  delete: (id) => api.delete(`/polaroid-images/${id}`),
};

// Enquiry services
export const enquiryService = {
  // Send enquiry from public form
  // The OKJT kit's contact form: the form's "I am a..." (type) is the kit's topic.
  send: ({ type, ...data }) => api.post('/enquiries', { ...data, topic: type }),
  
  // Get all enquiries (admin)
  getAll: (params) => api.get('/enquiries', { params }),
  
  // Get single enquiry (admin)
  get: (id) => api.get(`/enquiries/${id}`),
  
  // Reply to enquiry (admin)
  reply: (id, message) => api.post(`/enquiries/${id}/reply`, { message }),
  
  // Delete enquiry (admin)
  delete: (id) => api.delete(`/enquiries/${id}`),
};

// Analytics services
export const analyticsService = {
  getStats: () => api.get('/analytics'),
};

// Check-in services
export const checkinService = {
  getStats: (eventId) => api.get('/checkin/stats', { params: forEvent(eventId) }),
  scan: (data, eventId) => api.post('/checkin/scan', { ...data, ...forEvent(eventId) }),
  generateQR: (guestId) => api.post(`/checkin/guests/${guestId}/generate-qr`),
  getCheckedInGuests: (eventId) => api.get('/checkin/guests', { params: forEvent(eventId) }),
};

// Weather services
export const weatherService = {
  getForecast: () => api.get('/weather'),
};

// Test Lab services
export const testLabService = {
  healthCheck: () => api.get('/test/health'),
  getStats: () => api.get('/test/stats'),
  simulateLiveUpdate: (data) => api.post('/test/simulate/live-update', data),
  simulatePolaroid: (data) => api.post('/test/simulate/polaroid', data),
};

// Emergency Numbers services
export const emergencyNumberService = {
  getAll: () => api.get('/emergency-numbers'),
  get: (id) => api.get(`/emergency-numbers/${id}`),
  create: (data) => api.post('/emergency-numbers', data),
  update: (id, data) => api.put(`/emergency-numbers/${id}`, data),
  delete: (id) => api.delete(`/emergency-numbers/${id}`),
};

// Flight Tracking services
export const flightService = {
  lookup: (flightNumber, date) => api.post('/flights/lookup', { flight_number: flightNumber, date }),
  getStatus: (flightNumber, date) => api.post('/flights/status', { flight_number: flightNumber, date }),
};

// Collaboration: presence + sidebar badges, invitations, version history
export const collaborationService = {
  heartbeat: (data) => api.post('/collaboration/heartbeat', data),
  getCollaborators: () => api.get('/collaborators'),
  invite: (data) => api.post('/collaborators/invite', data),
  updateRole: (id, role) => api.patch(`/collaborators/${id}/role`, { role }),
  acceptInvite: (data) => api.post('/collaborators/accept', data),
  getRevisions: (params) => api.get('/revisions', { params }),
  restoreRevision: (id, { batch = false } = {}) => api.post(`/revisions/${id}/restore`, { batch }),
};

// Naoa itself: signing up, your weddings, and the current wedding's details.
// These run outside a wedding (no X-Wedding), except current/update.
export const weddingService = {
  register: (data) => api.post('/register', data),
  list: () => api.get('/weddings'),
  create: (data) => api.post('/weddings', data),
  checkSlug: (params) => api.get('/weddings/slug', { params }),
  getCurrent: () => api.get('/wedding'),
  update: (data) => api.patch('/wedding', data),
};

// Plans and payments (your account). Outside a wedding: no X-Wedding needed.
export const billingService = {
  getPlans: () => api.get('/plans'),
  get: () => api.get('/billing'),
  checkout: (plan) => api.post('/billing/checkout', { plan }),
  verify: (reference) => api.get('/billing/verify', { params: { reference } }),
};

// Naoa staff's console (is_superadmin): counts and controls, no wedding content.
export const consoleService = {
  getOverview: () => api.get('/console/overview'),
  getAccounts: (params) => api.get('/console/accounts', { params }),
  getAccount: (id) => api.get(`/console/accounts/${id}`),
  setPlan: (id, data) => api.patch(`/console/accounts/${id}/plan`, data),
  getWeddings: (params) => api.get('/console/weddings', { params }),
  setWeddingStatus: (id, data) => api.patch(`/console/weddings/${id}/status`, data),
  deleteWedding: (id, data) => api.delete(`/console/weddings/${id}`, { data }),
  getPayments: (params) => api.get('/console/payments', { params }),
  getAudit: (params) => api.get('/console/audit', { params }),
  getContributions: (params) => api.get('/console/contributions', { params }),
  moderateContribution: (id, data) => api.patch(`/console/contributions/${id}`, data),
  getSiteMedia: () => api.get('/console/site/media'),
  uploadSiteMedia: (form) => api.post('/console/site/media', form, { headers: { 'Content-Type': 'multipart/form-data' } }),
  updateSiteMedia: (id, data) => api.patch(`/console/site/media/${id}`, data),
  deleteSiteMedia: (id) => api.delete(`/console/site/media/${id}`),
  setSitePlacement: (key, images) => api.put(`/console/site/placements/${key}`, { images }),
  resetSitePlacement: (key) => api.delete(`/console/site/placements/${key}`),
  getStorefronts: (params) => api.get('/console/storefronts', { params }),
  downloadCr12: (id) => api.get(`/console/storefronts/${id}/cr12`, { responseType: 'blob' }),
  reviewStorefront: (id, data) => api.post(`/console/storefronts/${id}/review`, data),
  suspendStorefront: (id, suspended) => api.post(`/console/storefronts/${id}/suspend`, { suspended }),
  setStkStatus: (id, status) => api.post(`/console/storefronts/${id}/stk-status`, { status }),
};

// Which pictures Naoa's own public pages show (chosen in the console).
export const sitePhotoService = {
  get: () => api.get('/site/photos'),
};

// Vendors' and venues' storefronts (Phase 6). The directory is public.
export const storefrontService = {
  getAll: (params) => api.get('/storefronts', { params }),
  get: (slug) => api.get(`/storefronts/${slug}`),
};

// A vendor's own storefront (vendor accounts, outside any wedding): onboarding steps, checks, bookings.
export const myStorefrontService = {
  get: () => api.get('/my-storefront'),
  save: (step, data) => api.put(`/my-storefront/${step}`, data),
  setStep: (step) => api.put('/my-storefront/step', { step }),
  checkPin: () => api.post('/my-storefront/check-pin'),
  uploadCr12: (file) => api.post('/my-storefront/cr12', toForm({ file }), { headers: { 'Content-Type': 'multipart/form-data' } }),
  addPhoto: (photo) => api.post('/my-storefront/photos', toForm({ photo }), { headers: { 'Content-Type': 'multipart/form-data' } }),
  removePhoto: (id) => api.delete(`/my-storefront/photos/${id}`),
  uploadFloorPlan: (spaceId, file) => api.post(`/my-storefront/spaces/${spaceId}/floor-plan`, toForm({ file }), { headers: { 'Content-Type': 'multipart/form-data' } }),
  publish: () => api.post('/my-storefront/publish'),
  unpublish: () => api.post('/my-storefront/unpublish'),
  bookings: () => api.get('/my-storefront/bookings'),
  downloadAgreement: (id) => api.get(`/my-storefront/bookings/${id}/agreement`, { responseType: 'blob' }),
  answer: (id, data) => api.post(`/my-storefront/bookings/${id}/respond`, data),
  setStkShortcode: (data) => api.put('/my-storefront/stk-shortcode', data),
};

// The current wedding's bookings of storefronts: accept or decline terms, the agreement, cancelling.
export const bookingService = {
  getAll: () => api.get('/bookings'),
  book: (slug, data) => api.post(`/bookings/storefront/${slug}`, data),
  decline: (slug, termsId) => api.post(`/bookings/storefront/${slug}/decline`, { terms_id: termsId }),
  downloadAgreement: (id) => api.get(`/bookings/${id}/agreement`, { responseType: 'blob' }),
  getRefund: (id) => api.get(`/bookings/${id}/refund`),
  cancel: (id, reason) => api.post(`/bookings/${id}/cancel`, { reason }),
};

const toForm = (fields) => {
  const form = new FormData();
  Object.entries(fields).forEach(([k, v]) => form.append(k, v));
  return form;
};

// Privacy (plan §4.11): retention dates, uploaded files, requests to delete someone's data.
export const privacyService = {
  get: () => api.get('/privacy'),
  deleteDocumentFiles: () => api.post('/privacy/documents/delete-files'),
  deleteDocumentFile: (id) => api.delete(`/documents/${id}/file`),
  addErasureRequest: (data) => api.post('/privacy/erasure-requests', data),
  completeErasureRequest: (id, data) => api.post(`/privacy/erasure-requests/${id}/complete`, data),
  // From the wedding website (a guest, signed out).
  requestErasure: (data) => api.post('/erasure-requests', data),
};

// A planner's team (account owners): staff across the account's weddings.
export const teamService = {
  get: () => api.get('/team'),
  invite: (data) => api.post('/team', data),
  update: (id, data) => api.put(`/team/${id}`, data),
  remove: (id) => api.delete(`/team/${id}`),
};
