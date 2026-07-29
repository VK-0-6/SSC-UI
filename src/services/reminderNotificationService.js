// services/reminderNotificationService.js — medicine reminder alarm + notifications.
// When a reminder time arrives, triggers the real fullscreen alarm system
// (alarmService) and shows a browser notification. Also checks appointments
// and water reminders. Runs entirely client-side; no backend required.
// Wired up from main.js after auth.

import { listMedicines, listTodayLogs, isMedicineActiveToday } from './medicinesService.js';
import { listUpcoming } from './appointmentsService.js';
import { getTodayLog } from './waterService.js';
import { getSettings } from '../utils/settings.js';
import { triggerAlarm, isAlarmActive } from './alarmService.js';
import { t } from '../utils/i18n.js';

// ── Constants ─────────────────────────────────────────────────────────────────

const CHECK_INTERVAL_MS = 30_000; // 30 seconds — responsive enough for alarms
const GRACE_WINDOW_BEFORE_MIN = 0; // fire exactly at scheduled time
const GRACE_WINDOW_AFTER_MIN = 2;  // still fire if checked up to 2 min late

// Track what we've already triggered this session so we don't double-fire.
const _fired = new Set(); // keys: `med-<id>-<dateKey>`
const _firedAppts = new Set();
const _firedWater = new Set(); // keys: dateKey + hour bucket

let _interval = null;

// ── Public API ────────────────────────────────────────────────────────────────

export function isSupported() {
  return 'Notification' in window;
}

export function getPermissionStatus() {
  if (!isSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestPermission() {
  if (!isSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function startReminderCheck() {
  if (_interval) return;
  _runCheck();
  _interval = setInterval(_runCheck, CHECK_INTERVAL_MS);
}

export function stopReminderCheck() {
  if (_interval) {
    clearInterval(_interval);
    _interval = null;
  }
  _fired.clear();
  _firedAppts.clear();
  _firedWater.clear();
}

// ── Internal ──────────────────────────────────────────────────────────────────

async function _runCheck() {
  const settings = getSettings();
  // At least one reminder category must be on.
  const anyEnabled = settings.medicineReminders || settings.appointmentReminders ||
    settings.waterReminders || settings.notifications;
  if (!anyEnabled) return;

  if (settings.medicineReminders !== false) {
    await checkMedicineReminders();
  }
  if (settings.appointmentReminders !== false) {
    await checkAppointmentReminders();
  }
  if (settings.waterReminders) {
    await checkWaterReminder(settings);
  }
}

async function checkMedicineReminders() {
  let medicines, todayLogs;
  try {
    [medicines, todayLogs] = await Promise.all([listMedicines(), listTodayLogs()]);
  } catch {
    return;
  }

  const takenIds = new Set(
    todayLogs.filter((l) => l.status === 'taken').map((l) => l.medicine_id)
  );

  const now = new Date();
  const dateKey = now.toDateString();

  for (const med of medicines) {
    if (!isMedicineActiveToday(med)) continue;
    if (takenIds.has(med.id)) continue;
    if (!med.reminder_time) continue;
    if (isAlarmActive()) continue; // one alarm at a time

    const [hh, mm] = med.reminder_time.split(':').map(Number);
    const scheduled = new Date();
    scheduled.setHours(hh, mm, 0, 0);

    const diffMin = (now - scheduled) / 60_000;
    if (diffMin < -GRACE_WINDOW_BEFORE_MIN || diffMin > GRACE_WINDOW_AFTER_MIN) continue;

    const key = `med-${med.id}-${dateKey}`;
    if (_fired.has(key)) continue;
    _fired.add(key);

    // Show a browser notification (background tab / minimized).
    _showNotification(med);
    // Trigger the real fullscreen alarm + voice.
    triggerAlarm(med);
  }
}

async function checkAppointmentReminders() {
  let appts;
  try {
    appts = await listUpcoming(50);
  } catch {
    return;
  }
  const now = Date.now();
  const dateKey = new Date().toDateString();

  for (const appt of appts) {
    if (appt.status !== 'upcoming') continue;
    const apptTime = new Date(appt.date_time).getTime();
    const remindAt = apptTime - (appt.reminder_minutes || 30) * 60_000;
    const diff = now - remindAt;
    // Fire within a 30-second window of the reminder time.
    if (diff < 0 || diff > 30_000) continue;
    const key = `appt-${appt.id}-${dateKey}`;
    if (_firedAppts.has(key)) continue;
    _firedAppts.add(key);
    _showAppointmentNotification(appt);
  }
}

async function checkWaterReminder(settings) {
  const intervalHrs = settings.waterReminderInterval || 2;
  const now = new Date();
  const bucketKey = `${now.toDateString()}-${Math.floor(now.getHours() / intervalHrs)}`;
  if (_firedWater.has(bucketKey)) return;

  let log;
  try {
    log = await getTodayLog();
  } catch {
    return;
  }
  const glasses = log?.glasses || 0;
  const target = settings.waterTarget || 8;
  if (glasses >= target) return; // already hit goal

  _firedWater.add(bucketKey);
  _showWaterNotification(glasses, target);
}

// ── Notifications ─────────────────────────────────────────────────────────────

function _showNotification(med) {
  if (!isSupported() || Notification.permission !== 'granted') return;
  const body = [
    `Time to take ${med.name}`,
    med.dosage ? `Dosage: ${med.dosage}` : '',
    med.notes ? med.notes : '',
  ].filter(Boolean).join('\n');

  try {
    const notif = new Notification('💊 ' + t('alarm.title'), {
      body,
      icon: '/favicon.svg',
      tag: `scc-medicine-${med.id}`,
      requireInteraction: true,
    });
    notif.onclick = () => {
      window.focus();
      window.location.hash = '/medicines';
      notif.close();
    };
  } catch {
    /* ignore */
  }
}

function _showAppointmentNotification(appt) {
  if (!isSupported() || Notification.permission !== 'granted') return;
  const time = new Date(appt.date_time).toLocaleTimeString(undefined, {
    hour: '2-digit', minute: '2-digit',
  });
  const body = `${appt.title} at ${time}${appt.location ? ` · ${appt.location}` : ''}`;
  try {
    const notif = new Notification('📅 ' + t('appt.next'), {
      body,
      icon: '/favicon.svg',
      tag: `scc-appt-${appt.id}`,
      requireInteraction: true,
    });
    notif.onclick = () => {
      window.focus();
      window.location.hash = '/appointments';
      notif.close();
    };
  } catch {
    /* ignore */
  }
}

function _showWaterNotification(glasses, target) {
  if (!isSupported() || Notification.permission !== 'granted') return;
  const body = `${glasses}/${target} glasses today. Time to drink water!`;
  try {
    const notif = new Notification('💧 ' + t('water.title'), {
      body,
      icon: '/favicon.svg',
      tag: 'scc-water',
    });
    notif.onclick = () => {
      window.focus();
      window.location.hash = '/water';
      notif.close();
    };
  } catch {
    /* ignore */
  }
}
