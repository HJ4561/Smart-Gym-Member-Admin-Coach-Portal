// The owner dashboard (GET /api/owner/dashboard/?side=all|male|female) and staff clock-in.
import api from './api';

export const ownerService = {
  dashboard: async (branch = 'all') => (await api.get('/owner/dashboard/', { params: { branch } })).data,
};

export const clockService = {
  status: async () => (await api.get('/staff/clock/')).data,
  clock: async (action, where = {}) => (await api.post('/staff/clock/', { action, ...where })).data,
  location: async () => (await api.get('/staff/clock/location/')).data,
  setLocation: async (body) => (await api.put('/staff/clock/location/', body)).data,
};

/** The device's position, or throws a message the person can act on. */
export function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('This browser can’t share its location.')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy || 0) }),
      () => reject(new Error('Allow location for this site so it can check that you are at the gym.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}
