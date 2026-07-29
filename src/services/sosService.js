// services/sosService.js — emergency SOS alerting.
// On SOS press: gets GPS location, builds a Google Maps link, and sends
// the alert to ALL trusted contacts via the edge function (server-side,
// designed for automatic sending in the Android app). Falls back to
// browser SMS/WhatsApp links when the edge function is unavailable or
// browser restrictions block automatic sending.

import { listContacts } from './contactsService.js';
import { supabase } from './supabaseClient.js';

const ALERT_FN = '/functions/v1/send-alert';

function mapsUrl(lat, lon) {
  return `https://maps.google.com/?q=${lat},${lon}`;
}

function normalizePhone(phone) {
  return (phone || '').replace(/\D/g, '');
}

export function buildSosMessage(lat, lon, accuracy, name) {
  return [
    '🚨 EMERGENCY ALERT',
    '',
    name ? `${name} may need immediate assistance.` : 'I may need immediate assistance.',
    '',
    'My current location:',
    mapsUrl(lat, lon),
    '',
    `Latitude: ${lat.toFixed(6)}`,
    `Longitude: ${lon.toFixed(6)}`,
    accuracy != null ? `Accuracy: ${Math.round(accuracy)} meters` : '',
    '',
    'Please contact me immediately.',
  ].filter(Boolean).join('\n');
}

export function getGeoLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    });
  });
}

async function getUserName() {
  try {
    const { data } = await supabase
      .from('health_profiles')
      .select('full_name')
      .maybeSingle();
    return data?.full_name || null;
  } catch {
    return null;
  }
}

/**
 * Send the SOS alert to ALL trusted contacts.
 * Returns a result object describing what happened.
 *
 * { contacts, sentCount, failedCount, location, message, results: [{contact, method, ok, smsUrl, whatsappUrl}] }
 */
export async function sendSosAlerts() {
  const [geoResult, contactsResult] = await Promise.allSettled([
    getGeoLocation(),
    listContacts(),
  ]);

  const contacts = contactsResult.status === 'fulfilled' ? contactsResult.value : [];
  const hasLocation = geoResult.status === 'fulfilled';
  const coords = hasLocation ? geoResult.value.coords : null;

  const userName = await getUserName();
  const message = hasLocation
    ? buildSosMessage(coords.latitude, coords.longitude, coords.accuracy, userName)
    : `🚨 EMERGENCY ALERT\n\n${userName ? userName + ' may' : 'I may'} need immediate assistance.\n\nLocation unavailable. Please call immediately.`;

  const results = [];
  let sentCount = 0;
  let failedCount = 0;

  for (const contact of contacts) {
    const phone = contact.phone || '';
    const norm = normalizePhone(phone);
    const encoded = encodeURIComponent(message);

    let method = 'browser';
    let ok = false;
    let smsUrl = phone ? `sms:${phone}?body=${encoded}` : null;
    let whatsappUrl = norm ? `https://wa.me/${norm}?text=${encoded}` : null;
    let callUrl = phone ? `tel:${phone}` : null;

    // Try the edge function for each contact (server-side delivery).
    if (norm) {
      try {
        const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}${ALERT_FN}`;
        const res = await fetch(fnUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            type: 'sos',
            contact_phone: norm,
            contact_name: contact.name,
            message,
            lat: coords?.latitude,
            lon: coords?.longitude,
          }),
        });
        if (res.ok) {
          const body = await res.json();
          ok = body?.ok !== false;
          method = 'edge';
          // Update links from server response.
          if (body?.links) {
            smsUrl = body.links.sms || smsUrl;
            whatsappUrl = body.links.whatsapp || whatsappUrl;
          }
        }
      } catch {
        // network/edge error — fall back to browser links
      }
    }

    if (ok) {
      sentCount++;
    } else {
      failedCount++;
      // Mark that manual action is needed — but the browser fallback links
      // are available for the user to tap.
      ok = false;
    }

    results.push({ contact, method, ok, smsUrl, whatsappUrl, callUrl });
  }

  return {
    contacts,
    sentCount,
    failedCount,
    hasLocation,
    location: coords ? { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy } : null,
    message,
    results,
    mapsUrl: coords ? mapsUrl(coords.latitude, coords.longitude) : null,
  };
}
