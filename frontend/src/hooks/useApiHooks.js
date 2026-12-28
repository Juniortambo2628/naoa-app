import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  guestService, settingService, galleryService, contentService,
  giftService, guestbookService, faqService, enquiryService,
  songRequestService, playlistService, scheduleService, tableService,
  notificationService, analyticsService, checkinService,
  polaroidService, weatherService, userService, backupService,
  budgetService, documentService, taskService, eventService,
  weddingTeamService, suggestionService, runSheetService, stayService, planCalendarService, bookingService, privacyService,
} from '../services/api';
import usePolling from './usePolling';

// --- Guests ---
export const useGuests = (params = {}) => {
  return useQuery({
    queryKey: ['guests', params],
    queryFn: async () => {
      const { data } = await guestService.getAll(params);
      return data.data || data;
    },
  });
};

export const useGuestDuplicates = () => {
  return useQuery({
    queryKey: ['guest-duplicates'],
    queryFn: async () => {
      // The API client unwraps the { success, data } envelope.
      const { data } = await guestService.getDuplicates();
      return data?.groups ? data : { groups: [], duplicate_count: 0 };
    },
  });
};

export const useGuestByCode = (code) => {
  return useQuery({
    queryKey: ['guest', code],
    queryFn: async () => {
      const { data } = await guestService.getByCode(code);
      return data;
    },
    enabled: !!code,
  });
};

export const useCreateGuest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (newGuest) => guestService.create(newGuest),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guests'] });
    },
  });
};

export const useUpdateGuest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }) => guestService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guests'] });
    },
  });
};

export const useDeleteGuest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => guestService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guests'] });
    },
  });
};

// --- Settings ---
export const useSettings = () => {
  return useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const { data } = await settingService.getAll();
      return data;
    },
  });
};

// Public, whitelisted settings for guest-facing pages (no auth required).
export const usePublicSettings = () => {
  return useQuery({
    queryKey: ['settings', 'public'],
    queryFn: async () => {
      const { data } = await settingService.getPublic();
      return data;
    },
  });
};

export const useUpdateSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settingsData) => settingService.update(settingsData),
    onSuccess: (response) => {
      if (response.data && response.data.settings) {
        queryClient.setQueryData(['settings'], response.data.settings);
      }
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
  });
};

// --- Gallery ---
export const useGallery = () => {
  return useQuery({
    queryKey: ['gallery'],
    queryFn: async () => {
      const { data } = await galleryService.getAll();
      return data;
    },
  });
};

export const useToggleGalleryVisibility = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id, isVisible) => galleryService.update(id, { is_visible: isVisible }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery'] });
    },
  });
};

// --- Content ---
export const useContent = () => {
  return useQuery({
    queryKey: ['content'],
    queryFn: async () => {
      const { data } = await contentService.getAll();
      return data;
    },
  });
};

// --- Gifts ---
export const useGifts = () => {
  return useQuery({
    queryKey: ['gifts'],
    queryFn: async () => {
      const { data } = await giftService.getAllAdmin();
      return data;
    },
  });
};

export const useGiftStats = () => {
  return useQuery({
    queryKey: ['giftStats'],
    queryFn: async () => {
      const { data } = await giftService.getStats();
      return data;
    },
  });
};

// --- Guestbook ---
export const useGuestbook = () => {
  return useQuery({
    queryKey: ['guestbook'],
    queryFn: async () => {
      const { data } = await guestbookService.getAll();
      return data;
    },
  });
};

// --- FAQs ---
export const useBackups = () => {
  return useQuery({
    queryKey: ['backups'],
    queryFn: async () => {
      const { data } = await backupService.getAll();
      return Array.isArray(data) ? data : [];
    },
  });
};

export const useAdminUsers = () => {
  return useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const { data } = await userService.getAll();
      return Array.isArray(data) ? data : [];
    },
  });
};

export const useFAQs = () => {
  return useQuery({
    queryKey: ['faqs'],
    queryFn: async () => {
      const { data } = await faqService.getAll();
      return data;
    },
  });
};

// --- Budget & to-dos ---
export const useBudget = () => useQuery({
  queryKey: ['budget'],
  queryFn: async () => (await budgetService.get()).data,
});

/** Uploaded documents; polls every 1.5 s while any is still being read, then stops. */
export const useDocuments = () => useQuery({
  queryKey: ['documents'],
  queryFn: async () => (await documentService.list()).data,
  refetchInterval: (query) => (query.state.data?.some((d) => ['queued', 'reading'].includes(d.status)) ? 1500 : false),
});

export const useTasks = () => useQuery({
  queryKey: ['tasks'],
  queryFn: async () => (await taskService.getAll()).data,
});

export const useWeddingTeam = () => useQuery({
  queryKey: ['wedding-team'],
  queryFn: async () => (await weddingTeamService.get()).data,
});

export const useRunSheet = () => useQuery({
  queryKey: ['run-sheet'],
  queryFn: async () => (await runSheetService.get()).data,
});

export const usePrivacy = () => useQuery({
  queryKey: ['privacy'],
  queryFn: async () => (await privacyService.get()).data.data,
});

export const useBookings = () => useQuery({
  queryKey: ['bookings'],
  queryFn: async () => (await bookingService.getAll()).data,
});

export const useGuestStays = () => useQuery({
  queryKey: ['stays'],
  queryFn: async () => (await stayService.getAll()).data,
});

export const usePlanCalendar = () => useQuery({
  queryKey: ['plan-calendar'],
  queryFn: async () => (await planCalendarService.get()).data,
});

export const useSuggestions = () => useQuery({
  queryKey: ['suggestions'],
  queryFn: async () => (await suggestionService.getAll()).data,
});

// --- Enquiries ---
export const useEnquiries = (params = {}) => {
  return useQuery({
    queryKey: ['enquiries', params],
    queryFn: async () => {
      // The OKJT kit's inbox ({ data: { data, meta, counts } }); `type` is the kit's topic.
      const { data } = await enquiryService.getAll(params);
      const page = data?.data ?? {};
      return { ...page, data: (page.data ?? []).map((m) => ({ ...m, type: m.topic })) };
    },
  });
};

// --- Song Requests ---
export const useSongRequests = () => {
  return useQuery({
    queryKey: ['songRequests'],
    queryFn: async () => {
      const { data } = await songRequestService.getAll();
      return data;
    },
  });
};

export const usePlaylist = () => {
  return useQuery({
    queryKey: ['playlist'],
    queryFn: async () => {
      const { data } = await playlistService.getAll();
      return data?.songs ?? [];
    },
  });
};

// --- Schedule ---
export const useSchedule = () => {
  return useQuery({
    queryKey: ['schedule'],
    queryFn: async () => {
      const { data } = await scheduleService.getSchedule();
      return data;
    },
  });
};

// --- Tables ---
// One event's seating plan; the wedding day's when no event is given.
export const useTables = (eventId = null) => {
  return useQuery({
    queryKey: ['tables', eventId],
    queryFn: async () => {
      const { data } = await tableService.getAll(eventId);
      return data;
    },
  });
};

// --- One event's guest list ---
export const useEventGuests = (eventId) => {
  return useQuery({
    queryKey: ['event-guests', eventId],
    queryFn: async () => {
      const { data } = await eventService.getGuests(eventId);
      return data;
    },
    enabled: !!eventId,
  });
};

// --- Notifications ---
export const useNotifications = () => {
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await notificationService.getRecent();
      return data;
    },
  });

  usePolling(query.refetch, 30000);

  return query;
};

// --- Analytics ---
export const useAnalytics = () => {
  return useQuery({
    queryKey: ['analytics'],
    queryFn: async () => {
      const { data } = await analyticsService.getStats();
      return data;
    },
  });
};

// --- Check-in Stats ---
export const useCheckinStats = (eventId = null) => {
  return useQuery({
    queryKey: ['checkinStats', eventId],
    queryFn: async () => {
      const { data } = await checkinService.getStats(eventId);
      return data;
    },
  });
};

// --- Polaroid Feed ---
export const usePolaroidFeed = () => {
  const query = useQuery({
    queryKey: ['polaroidFeed'],
    queryFn: async () => {
      const { data } = await polaroidService.getAll();
      return data;
    },
  });

  usePolling(query.refetch, 15000);

  return query;
};

// --- Weather ---
export const useWeather = () => {
  return useQuery({
    queryKey: ['weather'],
    queryFn: async () => {
      const { data } = await weatherService.getForecast();
      return data;
    },
    staleTime: 30 * 60 * 1000,
  });
};

// --- Generic CRUD mutation helper ---
export const useCrudMutation = (service, queryKey) => {
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: (data) => service.create(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const update = useMutation({
    mutationFn: ({ id, ...data }) => service.update(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const remove = useMutation({
    mutationFn: (id) => service.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return { create, update, remove };
};
