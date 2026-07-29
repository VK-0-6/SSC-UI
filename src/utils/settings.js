// utils/settings.js — user preferences (theme, font size, language, notifications, water).
// Persisted in localStorage; applied to <html> data-attributes so CSS variables react.

const STORAGE_KEY = 'scc_settings';

const defaults = {
  theme: 'light', // 'light' | 'dark'
  fontSize: 'normal', // 'normal' | 'large' | 'xlarge'
  language: 'en', // 'en' | 'te'
  // Notification toggles
  notifications: true,             // master medicine reminders switch (kept for back-compat)
  medicineReminders: true,
  appointmentReminders: true,
  waterReminders: false,
  emergencyAlerts: true,
  sound: true,                     // play alarm sound for reminders
  alarmVolume: 0.7,                // 0..1
  // Voice
  voiceCommands: true,             // floating mic button enabled
  voiceReading: true,              // 'Read This Page' button enabled
  speechSpeed: 'normal',           // 'slow' | 'normal' | 'fast'
  // Water reminder
  waterTarget: 8,                  // glasses per day
  waterReminderInterval: 2,        // hours between reminders
};

let state = load();

function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { ...defaults, ...stored };
  } catch {
    return { ...defaults };
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage may be unavailable (private mode) — ignore */
  }
}

function apply() {
  const html = document.documentElement;
  html.dataset.theme = state.theme;
  html.dataset.fontSize = state.fontSize;
  html.lang = state.language;
}

export function getSettings() {
  return { ...state };
}

export function updateSettings(patch) {
  state = { ...state, ...patch };
  persist();
  apply();
}

export function initSettings() {
  apply();
}
