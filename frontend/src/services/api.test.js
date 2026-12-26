import api, {
  guestService,
  scheduleService,
  giftService,
  tableService,
  galleryService,
  contentService,
  settingService,
  invitationService,
  twoFactorService,
  notificationService,
  songRequestService,
  guestbookService,
  faqService,
  polaroidService,
  enquiryService,
  analyticsService,
  checkinService,
} from './api'

describe('api services', () => {
  it('exports all expected services', () => {
    expect(guestService).toBeDefined()
    expect(scheduleService).toBeDefined()
    expect(giftService).toBeDefined()
    expect(tableService).toBeDefined()
    expect(galleryService).toBeDefined()
    expect(contentService).toBeDefined()
    expect(settingService).toBeDefined()
    expect(invitationService).toBeDefined()
    expect(twoFactorService).toBeDefined()
    expect(notificationService).toBeDefined()
    expect(songRequestService).toBeDefined()
    expect(guestbookService).toBeDefined()
    expect(faqService).toBeDefined()
    expect(polaroidService).toBeDefined()
    expect(enquiryService).toBeDefined()
    expect(analyticsService).toBeDefined()
    expect(checkinService).toBeDefined()
  })

  it('axios instance has correct base URL', () => {
    expect(api.defaults.baseURL).toContain('/api')
  })
})

describe('wedding header', () => {
  const runRequestInterceptors = async (config) => {
    let result = config
    for (const handler of api.interceptors.request.handlers) {
      if (handler?.fulfilled) result = await handler.fulfilled(result)
    }
    return result
  }

  it('names the wedding whose pages we are on', async () => {
    window.history.pushState({}, '', '/w/amina-tom/admin/dashboard')
    const config = await runRequestInterceptors({ headers: {} })
    expect(config.headers['X-Wedding']).toBe('amina-tom')
  })

  it('sends no wedding on Naoa’s own pages', async () => {
    window.history.pushState({}, '', '/weddings')
    const config = await runRequestInterceptors({ headers: {} })
    expect(config.headers['X-Wedding']).toBeUndefined()
  })
})
