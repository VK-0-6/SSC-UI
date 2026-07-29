// services/missedAlertService.js — alert a trusted contact when a dose is missed.
// Attempts to send via the Supabase edge function (server-side, reliable).
// Falls back to opening SMS / WhatsApp links in the browser if the edge
// function is unavailable or browser restrictions block automatic sending.

import { supabase } from './supabaseClient.js';
import { listContacts } from './contactsService.js';
import { t, currentLang } from '../utils/i18n.js';
import { toast } from '../components/toast.js';
import { getSettings } from '../utils/settings.js';

function mapsUrl(lat, lon) {
  return `https://maps.google.com/?q=${lat},${lon}`;
}

function buildMissedMessage(med, scheduledTime, name, includeLocation, lat, lon) {
  const time = scheduledTime
    ? new Date(scheduledTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : '';
  const lines = [
    '⚠️ MISSED MEDICINE ALERT',
    '',
    t('missed.body', { name: name || 'User', medicine: med.name, time }),
  ];
  if (med.dosage) lines.push(`Dosage: ${med.dosage}`);
  if (med.purpose) lines.push(`Purpose: ${med.purpose}`);
  if (includeLocation && lat != null && lon != null) {
    lines.push('', 'Last known location:', mapsUrl(lat, lon));
  }
  lines.push('', 'Please check on them.');
  return lines.join('\n');
}

function normalizePhone(phone) {
  return (phone || '').replace(/\D/g, '');
}

/**
 * Send a missed-dose alert to the primary trusted contact.
 * Tries the edge function first; falls back to browser links.
 */
export async function sendMissedDoseAlert(med, scheduledTime, logId) {
  const { emergencyAlerts } = getSettings();
  if (!emergencyAlerts) return { sent: false, reason: 'disabled' };

  let contacts = [];
  try {
    contacts = await listContacts();
  } catch {
    contacts = [];
  }
  if (contacts.length === 0) {
    toast.warning(t('missed.title'), t('sos.noContactMsg'));
    return { sent: false, reason: 'no-contacts' };
  }

  const contact = contacts[0];
  const userName = await getUserName();

  // Attempt to include location (best-effort, non-blocking).
  let lat = null, lon = null;
  try {
    const pos = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 4000,
        maximumAge: 60000,
      });
    });
    lat = pos.coords.latitude;
    lon = pos.coords.longitude;
  } catch {
    // location optional
  }

  const message = buildMissedMessage(med, scheduledTime, userName, lat != null, lat, lon);

  // Try the edge function for server-side delivery (designed for the
  // future Android app to send SMS automatically).
  let edgeOk = false;
  try {
    const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-alert`;
    const res = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        type: 'missed_dose',
        contact_phone: normalizePhone(contact.phone),
        contact_name: contact.name,
        message,
      }),
    });
    if (res.ok) {
      const body = await res.json();
      edgeOk = body?.ok !== false;
    }
  } catch {
    // edge function not deployed or network error — fall through to fallback
  }

  if (edgeOk) {
    toast.success(t('missed.title'), t('missed.sent'));
    return { sent: true, method: 'edge' };
  }

  // Browser fallback: open SMS / WhatsApp compose links.
  // The user taps send — browsers cannot send SMS without user action.
  return browserFallback(contact, message);
}

async function browserFallback(contact, message) {
  const phone = contact.phone || '';
  const norm = normalizePhone(phone);
  const encoded = encodeURIComponent(message);

  // Prefer WhatsApp (works well on mobile), then SMS.
  let opened = false;
  if (norm) {
    const waUrl = `https://wa.me/${norm}?text=${encoded}`;
    try {
      window.open(waUrl, '_blank');
      opened = true;
    } catch {}
  }

  toast.warning(t('missed.title'), t('missed.failed'));

  return {
    sent: opened,
    method: 'browser',
    smsUrl: phone ? `sms:${phone}?body=${encoded}` : null,
    whatsappUrl: norm ? `https://wa.me/${norm}?text=${encoded}` : null,
    message,
  };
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
 * Build the browser fallback links for a missed-dose alert (used by callers
 * that want to present manual send buttons).
 */
export function buildMissedLinks(med, scheduledTime, contact, name) {
  const message = buildMissedMessage(med, scheduledTime, name, false, null, null);
  const phone = contact?.phone || '';
  const norm = normalizePhone(phone);
  const encoded = encodeURIComponent(message);
  return {
    message,
    callUrl: phone ? `tel:${phone}` : null,
    smsUrl: phone ? `sms:${phone}?body=${encoded}` : null,
    whatsappUrl: norm ? `https://wa.me/${norm}?text=${encoded}` : null,
  };
}
