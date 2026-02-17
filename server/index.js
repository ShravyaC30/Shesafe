/**
 * SheSafe backend - Twilio SMS alerts for panic and safe walk.
 * Run: npm install && npm start
 * Requires .env with TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const twilio = require('twilio');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_PHONE_NUMBER;

if (!accountSid || !authToken || !fromNumber) {
  console.warn('Missing TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_PHONE_NUMBER in .env - SMS will not be sent.');
}

const client = accountSid && authToken ? twilio(accountSid, authToken) : null;

/** Normalize phone to E.164 (e.g. +15551234567). Assumes US if no + prefix. */
function toE164(phone) {
  if (!phone || typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (phone.trim().startsWith('+')) return phone.trim();
  return digits.length >= 10 ? `+${digits}` : null;
}

/** Send SMS to one number. Returns { success, error }. */
async function sendSms(to, body) {
  const toE = toE164(to);
  if (!toE) return { success: false, error: 'Invalid phone number' };
  if (!client || !fromNumber) {
    console.log('[Twilio not configured] Would send SMS to', toE, ':', body.slice(0, 80) + '...');
    return { success: true };
  }
  const fromE = toE164(fromNumber);
  if (fromE && toE === fromE) {
    console.log('[Twilio] Skipping: contact number is the same as TWILIO_PHONE_NUMBER (cannot send to yourself). Add your personal phone as a contact instead.');
    return { success: false, error: "That number is the app's sending number. Add your personal phone as a contact to receive alerts (e.g. your real mobile number)." };
  }
  try {
    console.log('[Twilio] Sending SMS to', toE.replace(/(\+\d{2})(\d{3})(\d{3})(\d{4})/, '$1***-$3-$4'));
    await client.messages.create({ body, from: fromNumber, to: toE });
    console.log('[Twilio] Sent successfully to', toE.replace(/(\+\d{2})(\d{3})(\d{3})(\d{4})/, '$1***-$3-$4'));
    return { success: true };
  } catch (err) {
    console.error('Twilio SMS error:', err.message);
    return { success: false, error: err.message };
  }
}

/** POST /api/alert/panic - Emergency: send real-time location to all contacts */
app.post('/api/alert/panic', async (req, res) => {
  try {
    const { contacts, userName, location, mapLink } = req.body;
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: 'contacts array required' });
    }
    const lat = location?.lat ?? location?.latitude;
    const lng = location?.lng ?? location?.longitude;
    const link = mapLink || (lat != null && lng != null ? `https://www.google.com/maps/?q=${lat},${lng}` : '');
    const time = new Date().toLocaleString();
    const message = `⚠️ EMERGENCY ALERT ⚠️\n\n${userName || 'Someone'} needs help immediately!\n\n📍 Location: ${link}\n🕐 Time: ${time}\n\nPlease respond or call back immediately!`;

    const results = await Promise.all(
      contacts.map(async (c) => {
        const phone = c.phone || c.phoneNumber;
        if (!phone) return { name: c.name, success: false, error: 'No phone' };
        const r = await sendSms(phone, message);
        return { name: c.name, phone, ...r };
      })
    );
    res.json({ ok: true, results });
  } catch (err) {
    console.error('Panic alert error:', err);
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/alert/walk-start - Safe walk started: send ETA + location to selected contacts */
app.post('/api/alert/walk-start', async (req, res) => {
  try {
    const { contacts, userName, routeInfo } = req.body;
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: 'contacts array required' });
    }
    if (!routeInfo) return res.status(400).json({ error: 'routeInfo required' });

    const { origin, destination, eta, estimatedTime, distance, mapLink } = routeInfo;
    const message = `🚶 Safe Walk Started!\n\n${userName || 'Someone'} is walking to: ${destination || 'destination'}\n\n📍 From: ${origin || 'current location'}\n⏱️ ETA: ${eta || '--'} (${estimatedTime || ''})\n📏 Distance: ${distance || ''}\n\n🗺️ Track: ${mapLink || 'N/A'}\n\nYou'll be notified when they arrive or if they don't arrive on time.`;

    const results = await Promise.all(
      contacts.map(async (c) => {
        const phone = c.phone || c.phoneNumber;
        if (!phone) return { name: c.name, success: false, error: 'No phone' };
        const r = await sendSms(phone, message);
        return { name: c.name, phone, ...r };
      })
    );
    res.json({ ok: true, results });
  } catch (err) {
    console.error('Walk start alert error:', err);
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/alert/walk-late - User did not arrive by ETA: notify contacts with current location */
app.post('/api/alert/walk-late', async (req, res) => {
  try {
    const { contacts, userName, routeInfo, location } = req.body;
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: 'contacts array required' });
    }
    const lat = location?.lat ?? location?.latitude;
    const lng = location?.lng ?? location?.longitude;
    const link = lat != null && lng != null ? `https://www.google.com/maps/?q=${lat},${lng}` : (routeInfo?.mapLink || '');
    const destination = routeInfo?.destination || 'destination';
    const message = `⚠️ Safety Check\n\n${userName || 'Someone'} has NOT arrived at ${destination} by the expected time.\n\n📍 Last known location: ${link}\n🕐 Time: ${new Date().toLocaleString()}\n\nPlease check on them.`;

    const results = await Promise.all(
      contacts.map(async (c) => {
        const phone = c.phone || c.phoneNumber;
        if (!phone) return { name: c.name, success: false, error: 'No phone' };
        const r = await sendSms(phone, message);
        return { name: c.name, phone, ...r };
      })
    );
    res.json({ ok: true, results });
  } catch (err) {
    console.error('Walk late alert error:', err);
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/alert/walk-arrived - User marked as arrived safely */
app.post('/api/alert/walk-arrived', async (req, res) => {
  try {
    const { contacts, userName, destination } = req.body;
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: 'contacts array required' });
    }
    const message = `✅ Safe Walk Complete\n\n${userName || 'Someone'} has arrived safely at ${destination || 'their destination'}.\n🕐 ${new Date().toLocaleString()}`;

    const results = await Promise.all(
      contacts.map(async (c) => {
        const phone = c.phone || c.phoneNumber;
        if (!phone) return { name: c.name, success: false, error: 'No phone' };
        const r = await sendSms(phone, message);
        return { name: c.name, phone, ...r };
      })
    );
    res.json({ ok: true, results });
  } catch (err) {
    console.error('Walk arrived alert error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/health', (req, res) => res.json({ ok: true, twilio: !!client }));

app.listen(PORT, () => {
  console.log(`SheSafe server running on http://localhost:${PORT}`);
  if (!client) console.log('Twilio not configured - SMS will be logged only.');
});
