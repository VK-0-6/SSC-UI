// services/appointmentsService.js — CRUD for health appointments.
// Matches the `appointments` table: doctor, location, date_time, status.

import { supabase } from './supabaseClient.js';
import { toFriendlyError } from '../utils/friendlyError.js';

const TABLE = 'appointments';

export async function listAppointments() {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('date_time', { ascending: true });
  if (error) throw toFriendlyError(error, 'Unable to load appointments. Please try again.');
  return data || [];
}

export async function listUpcoming(limit = 50) {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('status', 'upcoming')
    .gte('date_time', now)
    .order('date_time', { ascending: true })
    .limit(limit);
  if (error) throw toFriendlyError(error, 'Unable to load appointments. Please try again.');
  return data || [];
}

export async function createAppointment(appt) {
  // Set user_id explicitly (in addition to the column default) so the
  // insert is always scoped to the signed-in user, even if the client
  // session hasn't attached a default yet.
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData?.user?.id;

  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...serialize(appt), ...(userId ? { user_id: userId } : {}) })
    .select()
    .maybeSingle();
  if (error) throw toFriendlyError(error, 'Unable to save this appointment. Please try again.');
  if (!data) throw toFriendlyError(null, 'Unable to save this appointment. Please try again.');
  return data;
}

export async function updateAppointment(id, patch) {
  const { data, error } = await supabase
    .from(TABLE)
    //.update({ ...serialize(patch), updated_at: new Date().toISOString() })
    .update(patch)
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error) throw toFriendlyError(error, 'Unable to save your changes. Please try again.');
  // A successful call with no returned row means RLS blocked the write or
  // the row no longer exists — treat this as a failure instead of a silent
  // no-op so the UI never shows "saved" when nothing actually changed.
  if (!data) throw toFriendlyError(null, 'Unable to save your changes. Please try again.');
  return data;
}

export async function markCompleted(id) {
  return updateAppointment(id, { status: 'completed' });
}

export async function deleteAppointment(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id);
  if (error) throw toFriendlyError(error, 'Unable to delete this appointment. Please try again.');
}

// Coerce frontend values into DB-safe column types.
function serialize(appt) {
  const out = {};
  if (appt.title !== undefined) out.title = appt.title;
  if (appt.type !== undefined) out.type = appt.type;
  if (appt.doctor !== undefined) out.doctor = appt.doctor?.trim() || null;
  if (appt.location !== undefined) out.location = appt.location?.trim() || null;
  if (appt.notes !== undefined) out.notes = appt.notes?.trim() || null;
  if (appt.status !== undefined) out.status = appt.status;
  if (appt.reminder_minutes !== undefined)
    out.reminder_minutes = parseInt(appt.reminder_minutes, 10) || 30;
  if (appt.date_time !== undefined) {
    out.date_time = appt.date_time ? new Date(appt.date_time).toISOString() : null;
  }
  return out;
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isUpcoming(appt) {
  if (!appt.date_time) return false;
  return new Date(appt.date_time).getTime() > Date.now();
}

export function timeUntil(appt) {
  if (!appt.date_time) return '';
  const diff = new Date(appt.date_time).getTime() - Date.now();
  const mins = Math.round(diff / 60000);
  if (mins < 0) return 'now';
  if (mins < 60) return `in ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `in ${hrs} hr`;
  const days = Math.round(hrs / 24);
  return `in ${days} day${days > 1 ? 's' : ''}`;
}
