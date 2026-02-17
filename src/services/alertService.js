/**
 * SheSafe alert API - calls backend to send Twilio SMS for panic and safe walk.
 * Set REACT_APP_API_URL in .env (e.g. http://localhost:5000) or it defaults to localhost:5000.
 */

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';

async function request(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || res.statusText || 'Request failed');
  }
  return data;
}

/**
 * Send emergency (panic) alert with real-time location to all contacts.
 * @param {Array} contacts - [{ name, phone }, ...]
 * @param {Object} user - { displayName, email }
 * @param {Object} location - { lat, lng }
 */
export async function sendPanicAlert(contacts, user, location) {
  const userName = user?.displayName || user?.email?.split('@')[0] || 'Someone';
  const mapLink = location && (location.lat != null && location.lng != null)
    ? `https://www.google.com/maps/?q=${location.lat},${location.lng}`
    : '';
  return request('/api/alert/panic', {
    contacts: contacts.map((c) => ({ name: c.name, phone: c.phone })),
    userName,
    location: location ? { lat: location.lat, lng: location.lng } : null,
    mapLink,
  });
}

/**
 * Send "safe walk started" with ETA and route link to selected contacts.
 * @param {Array} contacts - [{ name, phone }, ...]
 * @param {Object} user - { displayName, email }
 * @param {Object} routeInfo - { origin, destination, eta, estimatedTime, distance, mapLink }
 */
export async function sendWalkStartAlert(contacts, user, routeInfo) {
  const userName = user?.displayName || user?.email?.split('@')[0] || 'Someone';
  return request('/api/alert/walk-start', {
    contacts: contacts.map((c) => ({ name: c.name, phone: c.phone })),
    userName,
    routeInfo: {
      origin: routeInfo?.origin,
      destination: routeInfo?.destination,
      eta: routeInfo?.eta,
      estimatedTime: routeInfo?.estimatedTime,
      distance: routeInfo?.distance,
      mapLink: routeInfo?.mapLink,
    },
  });
}

/**
 * Send "did not arrive by ETA" alert with current location.
 * @param {Array} contacts - [{ name, phone }, ...]
 * @param {Object} user - { displayName, email }
 * @param {Object} routeInfo - { destination, mapLink, ... }
 * @param {Object} location - { lat, lng } (current/last known)
 */
export async function sendWalkLateAlert(contacts, user, routeInfo, location) {
  const userName = user?.displayName || user?.email?.split('@')[0] || 'Someone';
  return request('/api/alert/walk-late', {
    contacts: contacts.map((c) => ({ name: c.name, phone: c.phone })),
    userName,
    routeInfo: routeInfo ? { destination: routeInfo.destination, mapLink: routeInfo.mapLink } : null,
    location: location ? { lat: location.lat, lng: location.lng } : null,
  });
}

/**
 * Send "arrived safely" to selected contacts.
 * @param {Array} contacts - [{ name, phone }, ...]
 * @param {Object} user - { displayName, email }
 * @param {string} destination - destination address/name
 */
export async function sendWalkArrivedAlert(contacts, user, destination) {
  const userName = user?.displayName || user?.email?.split('@')[0] || 'Someone';
  return request('/api/alert/walk-arrived', {
    contacts: contacts.map((c) => ({ name: c.name, phone: c.phone })),
    userName,
    destination: destination || 'their destination',
  });
}
