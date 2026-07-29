// services/waterService.js — daily water intake tracking.

import { supabase } from './supabaseClient.js';
import { toFriendlyError } from '../utils/friendlyError.js';

const TABLE = 'water_logs';

export async function getTodayLog() {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('date', today)
    .maybeSingle();
  if (error) throw toFriendlyError(error);
  return data;
}

export async function addGlass(target = 8) {
  const today = new Date().toISOString().slice(0, 10);
  const existing = await getTodayLog();
  if (existing) {
    const { data, error } = await supabase
      .from(TABLE)
      .update({ glasses: existing.glasses + 1 })
      .eq('id', existing.id)
      .select()
      .single();
    if (error) throw toFriendlyError(error);
    return data;
  }
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ glasses: 1, target, date: today })
    .select()
    .single();
  if (error) throw toFriendlyError(error);
  return data;
}

export async function removeGlass() {
  const existing = await getTodayLog();
  if (!existing || existing.glasses <= 0) return existing;
  const { data, error } = await supabase
    .from(TABLE)
    .update({ glasses: existing.glasses - 1 })
    .eq('id', existing.id)
    .select()
    .single();
  if (error) throw toFriendlyError(error);
  return data;
}

export async function resetToday() {
  const existing = await getTodayLog();
  if (!existing) return null;
  const { data, error } = await supabase
    .from(TABLE)
    .update({ glasses: 0 })
    .eq('id', existing.id)
    .select()
    .single();
  if (error) throw toFriendlyError(error);
  return data;
}
