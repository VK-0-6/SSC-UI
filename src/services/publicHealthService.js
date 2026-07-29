// services/publicHealthService.js — public emergency profile for QR scanning.
// The public profile stores ONLY emergency-relevant fields (no full record).
// Anyone can read it via the QR code — no login required.

import { supabase } from './supabaseClient.js';
import { toFriendlyError } from '../utils/friendlyError.js';

const TABLE = 'public_health_profiles';

/**
 * Get the current user's public emergency profile.
 */
export async function getPublicProfile() {
  const { data, error } = await supabase.from(TABLE).select('*').maybeSingle();
  if (error) throw toFriendlyError(error);
  return data;
}

/**
 * Fetch a public emergency profile by its ID.
 * Works WITHOUT authentication (anon role) so scanned QR codes resolve.
 * @param {string} id
 */
export async function getPublicProfileById(id) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw toFriendlyError(error);
  return data;
}

/**
 * Sync the public emergency profile from the user's private health profile.
 * Only emergency-relevant fields are copied. Returns the upserted row.
 */
export async function syncPublicProfile(profile) {
  if (!profile) return null;
  const payload = {
    full_name: profile.full_name || null,
    blood_group: profile.blood_group || null,
    emergency_contact_name: profile.emergency_contact_name || null,
    emergency_contact_phone: profile.emergency_contact_phone || null,
    emergency_contact_relationship: profile.emergency_contact_relationship || null,
    medical_conditions: profile.medical_conditions || [],
    allergies: profile.allergies || [],
    current_medications: profile.current_medications || [],
    doctor_name: profile.doctor_name || null,
    doctor_phone: profile.doctor_phone || null,
    emergency_instructions: profile.notes || null,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from(TABLE)
    .upsert(payload, { onConflict: 'owner_user_id' })
    .select()
    .single();
  if (error) throw toFriendlyError(error);
  return data;
}

/**
 * Remove the public emergency profile.
 */
export async function deletePublicProfile() {
  const { error } = await supabase.from(TABLE).delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (error) throw toFriendlyError(error);
}
