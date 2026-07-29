// services/alarmService.js — real medicine reminder alarm system.
// Plays a continuous alarm sound, shows a fullscreen reminder dialog, and
// announces the reminder via voice (English + Telugu). The alarm keeps
// ringing until the user takes, snoozes, or dismisses it. If ignored it
// repeats every minute. After too many snoozes / time, a missed-dose alert
// is sent to the trusted contact.

import { h, clear } from '../utils/dom.js';
import { icon } from '../utils/dom.js';
import { t, isTelugu, currentLang } from '../utils/i18n.js';
import { getSettings } from '../utils/settings.js';
import { toast } from '../components/toast.js';
import {
  markTaken,
  snoozeReminder,
  markMissed,
  flagAlertSent,
} from './medicinesService.js';
import { sendMissedDoseAlert } from './missedAlertService.js';

// Snooze adds 5 minutes; after 3 snoozes we mark missed + alert contact.
const SNOOZE_MINUTES = 5;
const MAX_SNOOZES = 3;
const REPEAT_INTERVAL_MS = 60_000; // re-ring every minute if ignored

let _activeAlarm = null; // { med, resolve, overlay, audioCtx, interval, snoozeCount, scheduledTime }

// ── Audio: generate a continuous alarm tone via Web Audio API ────────────────

function createAlarmSound() {
  let audioCtx = null;
  let oscillator = null;
  let gainNode = null;
  let lfo = null;
  let lfoGain = null;

  function start() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      gainNode = audioCtx.createGain();
      gainNode.connect(audioCtx.destination);

      const { alarmVolume = 0.7, sound = true } = getSettings();
      const volume = sound ? Math.min(1, Math.max(0, alarmVolume)) : 0;
      gainNode.gain.value = volume * 0.4;

      // Two-tone siren effect via an LFO modulating the oscillator frequency.
      oscillator = audioCtx.createOscillator();
      oscillator.type = 'square';
      oscillator.frequency.value = 660;

      lfo = audioCtx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 3; // 3 Hz warble
      lfoGain = audioCtx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(oscillator.frequency);

      oscillator.connect(gainNode);
      oscillator.start();
      lfo.start();
    } catch {
      // Audio not available — continue with visual + voice alarm only.
    }
  }

  function stop() {
    try { oscillator?.stop(); } catch {}
    try { lfo?.stop(); } catch {}
    try { audioCtx?.close(); } catch {}
    oscillator = null;
    lfo = null;
    audioCtx = null;
  }

  return { start, stop };
}

// ── Voice announcement ───────────────────────────────────────────────────────

function announce() {
  if (!('speechSynthesis' in window)) return;
  const { voiceReading } = getSettings();
  if (!voiceReading) return;
  try {
    window.speechSynthesis.cancel();
    const lang = currentLang();
    const text = isTelugu() ? t('alarm.voiceTe') : t('alarm.voiceEn');
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = lang === 'te' ? 'te-IN' : 'en-US';
    const { speechSpeed } = getSettings();
    utt.rate = { slow: 0.8, normal: 0.95, fast: 1.1 }[speechSpeed] ?? 0.95;
    utt.volume = 1.0;
    // Repeated announcement while the alarm is active.
    window.speechSynthesis.speak(utt);
  } catch {
    /* ignore */
  }
}

// ── Fullscreen alarm dialog ──────────────────────────────────────────────────

export function isAlarmActive() {
  return !!_activeAlarm;
}

/**
 * Trigger the fullscreen medicine reminder alarm.
 * @param {object} med  medicine row
 * @returns {Promise<'taken'|'snoozed'|'dismissed'|'missed'>}
 */
export function triggerAlarm(med) {
  return new Promise((resolve) => {
    if (_activeAlarm) {
      // Already an alarm active — dismiss the old one first.
      _activeAlarm.resolve('dismissed');
      cleanupAlarm();
    }

    const scheduled = new Date();
    if (med.reminder_time) {
      const [hh, mm] = med.reminder_time.split(':').map(Number);
      scheduled.setHours(hh || 0, mm || 0, 0, 0);
    }

    const state = {
      med,
      resolve,
      scheduledTime: scheduled.toISOString(),
      snoozeCount: 0,
      audio: createAlarmSound(),
      interval: null,
      overlay: null,
    };
    _activeAlarm = state;

    renderDialog(state);
    state.audio.start();
    announce();

    // Re-announce every minute while ignored.
    state.interval = setInterval(() => {
      announce();
    }, REPEAT_INTERVAL_MS);
  });
}

function renderDialog(state) {
  const { med } = state;

  const overlay = h('div', {
    class: 'alarm-overlay',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': t('alarm.title'),
  });

  const card = h('div', { class: 'alarm-card' });

  const pillIcon = h('div', { class: 'alarm-pill-icon' }, icon('pill'));

  const title = h('h2', { class: 'alarm-title' }, t('alarm.title'));
  const medName = h('div', { class: 'alarm-med-name' }, med.name || '');
  const medDetails = h('div', { class: 'alarm-med-details' },
    med.dosage ? h('span', {}, med.dosage) : null,
    med.purpose ? h('span', { class: 'alarm-purpose' }, med.purpose) : null,
  );
  const body = h('p', { class: 'alarm-body' }, t('alarm.body'));

  const takeBtn = h('button', {
    class: 'btn btn-primary btn-lg btn-block alarm-btn-take',
    onclick: () => handleTake(state),
  }, icon('check'), ' ', t('alarm.take'));

  const snoozeBtn = h('button', {
    class: 'btn btn-secondary btn-lg btn-block',
    onclick: () => handleSnooze(state),
  }, t('alarm.snooze'));

  const dismissBtn = h('button', {
    class: 'btn btn-outline btn-lg btn-block',
    onclick: () => handleDismiss(state),
  }, t('alarm.dismiss'));

  const snoozeHint = h('div', { class: 'alarm-snooze-hint', style: { display: 'none' } });

  card.append(
    pillIcon,
    title,
    medName,
    medDetails,
    body,
    h('div', { class: 'alarm-actions' }, takeBtn, snoozeBtn, dismissBtn),
    snoozeHint,
  );
  overlay.append(card);
  document.body.append(overlay);
  document.body.style.overflow = 'hidden';

  state.overlay = overlay;
  state.snoozeHintEl = snoozeHint;

  // Vibrate if supported (future Android app will vibrate strongly).
  if (navigator.vibrate) {
    try { navigator.vibrate([400, 200, 400, 200, 400]); } catch {}
  }

  // Focus the Take button for accessibility.
  requestAnimationFrame(() => takeBtn.focus());
}

function updateSnoozeHint(state) {
  if (!state.snoozeHintEl) return;
  if (state.snoozeCount > 0) {
    state.snoozeHintEl.style.display = '';
    state.snoozeHintEl.textContent = `${t('common.missed')}? ${MAX_SNOOZES - state.snoozeCount} ${t('alarm.snooze')} left`;
  }
}

// ── Alarm actions ────────────────────────────────────────────────────────────

async function handleTake(state) {
  try {
    await markTaken(state.med.id, state.scheduledTime);
    toast.success(t('common.taken'), `${state.med.name} ✓`);
  } catch (err) {
    toast.error(t('toast.saveFailed'), err.message);
  }
  finishAlarm(state, 'taken');
}

async function handleSnooze(state) {
  state.snoozeCount += 1;
  try {
    await snoozeReminder(state.med.id, state.scheduledTime);
  } catch {
    // non-fatal
  }

  if (state.snoozeCount >= MAX_SNOOZES) {
    // Too many snoozes — mark missed and alert the trusted contact.
    await handleMissed(state);
    return;
  }

  toast.info(t('alarm.snoozed'), `${SNOOZE_MINUTES} min`);
  updateSnoozeHint(state);

  // Pause the alarm sound + dialog for the snooze window, then re-trigger.
  pauseAlarm(state);
  state.snoozeTimer = setTimeout(() => {
    resumeAlarm(state);
  }, SNOOZE_MINUTES * 60_000);
}

async function handleDismiss(state) {
  finishAlarm(state, 'dismissed');
}

async function handleMissed(state) {
  try {
    const log = await markMissed(state.med.id, state.scheduledTime);
    await sendMissedDoseAlert(state.med, state.scheduledTime, log?.id);
    if (log?.id) {
      try { await flagAlertSent(log.id); } catch {}
    }
  } catch (err) {
    toast.error(t('missed.title'), t('missed.failed'));
  }
  finishAlarm(state, 'missed');
}

function pauseAlarm(state) {
  state.audio.stop();
  if (state.overlay) state.overlay.style.display = 'none';
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

function resumeAlarm(state) {
  if (!_activeAlarm || _activeAlarm !== state) return;
  if (state.overlay) state.overlay.style.display = '';
  state.audio = createAlarmSound();
  state.audio.start();
  announce();
}

function finishAlarm(state, result) {
  cleanupAlarm();
  state.resolve(result);
}

function cleanupAlarm() {
  if (!_activeAlarm) return;
  const state = _activeAlarm;
  state.audio?.stop();
  if (state.interval) clearInterval(state.interval);
  if (state.snoozeTimer) clearTimeout(state.snoozeTimer);
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  if (state.overlay) state.overlay.remove();
  document.body.style.overflow = '';
  _activeAlarm = null;
}
