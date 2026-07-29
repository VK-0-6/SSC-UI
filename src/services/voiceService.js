// services/voiceService.js — browser-based voice assistant service.
// Uses Web Speech API only. No external libraries.
// Features: TTS, speech recognition, voice commands, Read This Page button, floating mic FAB.
// Supports English + Telugu voice announcements.

import { h, icon } from '../utils/dom.js';
import { toast } from '../components/toast.js';
import { navigate } from '../router.js';
import { getSettings } from '../utils/settings.js';
import { signOut } from './authService.js';
import { t, isTelugu, currentLang, ttsLang } from '../utils/i18n.js';

// ── Speech Synthesis ─────────────────────────────────────────────────────────

export function speak(text, langOverride) {
  if (!('speechSynthesis' in window)) return;

  window.speechSynthesis.cancel();

  const utt = new SpeechSynthesisUtterance(text);
  const lang = langOverride || ttsLang();

  utt.lang = lang;

  const { speechSpeed } = getSettings();

  utt.rate = {
    slow: 0.8,
    normal: 1.0,
    fast: 1.3
  }[speechSpeed] ?? 1.0;

  utt.pitch = 1.0;
  utt.volume = 1.0;

  const setVoice = () => {
    try {
      const voices = window.speechSynthesis.getVoices();
      const langBase = lang.split('-')[0].toLowerCase();

      const exactMatch = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
      const languageMatch = voices.find((v) => v.lang.toLowerCase().startsWith(langBase));
      const selectedVoice = exactMatch || languageMatch;

      if (selectedVoice) {
        utt.voice = selectedVoice;
      } else if (langBase === 'te') {
        // No Telugu voice available — gracefully fall back to an English voice
        // instead of failing, so Telugu text is still read aloud (with an English
        // accent). Silence would be worse for senior users.
        const enVoice = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
        if (enVoice) utt.voice = enVoice;
      }

      window.speechSynthesis.speak(utt);
    } catch {
      window.speechSynthesis.speak(utt);
    }
  };


  // Voices load asynchronously in many browsers
  const voices = window.speechSynthesis.getVoices();

  if (voices.length > 0) {
    setVoice();
  } else {
    window.speechSynthesis.onvoiceschanged = setVoice;
  }
}

// ── Speech Recognition ───────────────────────────────────────────────────────

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

export function isSpeechRecognitionSupported() {
  return !!SR;
}

let _recognition = null;
let _listening = false;

export function isListening() {
  return _listening;
}

export function startListening({ onResult, onError, onEnd } = {}) {
  if (!SR) {
    toast.error(t('voice.notSupported'), '');
    return;
  }
  if (_listening) return;

  const r = new SR();
  r.continuous = false;
  r.interimResults = false;
  r.lang = ttsLang();

  r.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    onResult?.(transcript);
  };

  r.onerror = (e) => {
    _listening = false;
    _recognition = null;
    const code = e.error;
    if (code === 'not-allowed' || code === 'denied') {
      toast.error(t('voice.micDenied'), '');
    } else if (code === 'no-speech') {
      toast.info(t('voice.noSpeech'), '');
    } else if (code === 'audio-capture') {
      toast.error(t('voice.notSupported'), '');
    } else if (code === 'aborted') {
      // user-triggered stop
    } else if (code === 'network') {
      toast.error(t('toast.loadFailed'), '');
    } else {
      toast.error(t('voice.notSupported'), code);
    }
    onError?.(code);
  };

  r.onend = () => {
    _listening = false;
    _recognition = null;
    onEnd?.();
  };

  try {
    r.start();
    _recognition = r;
    _listening = true;
    toast.info(t('voice.listening'), t('voice.speakNow'));
  } catch {
    _listening = false;
    toast.error(t('voice.notSupported'), '');
  }
}

export function stopListening() {
  if (_recognition && _listening) {
    _recognition.abort();
    _recognition = null;
    _listening = false;
  }
}

// ── Voice Command Map (English + Telugu) ──────────────────────────────────────

const COMMAND_MAP = () => [
  { phrases: ['open dashboard', 'go dashboard', 'డాష్‌బోర్డ్'], label: t('nav.dashboard'), route: '/dashboard' },
  { phrases: ['open medicines', 'open medicine', 'మందులు'], label: t('nav.medicines'), route: '/medicines' },
  { phrases: ['open health profile', 'open health', 'ఆరోగ్య ప్రొఫైల్'], label: t('nav.healthProfile'), route: '/health' },
  { phrases: ['open qr', 'open qr card', 'open health card', 'QR'], label: t('nav.qrCard'), route: '/qr' },
  { phrases: ['open trusted contacts', 'open contacts', 'open emergency contacts', 'పరిచయాలు'], label: t('nav.trustedContacts'), route: '/contacts' },
  { phrases: ['open sos', 'open emergency', 'emergency', 'అత్యవసర'], label: t('nav.sos'), route: '/sos' },
  { phrases: ['open settings', 'go to settings', 'సెట్టింగ్'], label: t('nav.settings'), route: '/settings' },
  { phrases: ['open appointments', 'appointment', 'అపాయింట్'], label: t('nav.appointments'), route: '/appointments' },
  { phrases: ['open water', 'water reminder', 'నీళ్లు', 'నీరు'], label: t('nav.waterReminder'), route: '/water' },
  { phrases: ['go home', 'open home', 'హోమ్'], label: t('nav.home'), route: '/' },
  { phrases: ['logout', 'log out', 'sign out', 'సైన్ అవుట్'], label: null, route: null },
];

export function processCommand(transcript) {
  if (!transcript || !transcript.trim()) {
    speak(isTelugu() ? 'అర్థం కాలేదు. మళ్లీ ప్రయత్నించండి.' : "I didn't catch that. Please try again.");
    toast.info(t('voice.notRecognized'), t('voice.noSpeech'));
    return;
  }
  const text = transcript.toLowerCase().trim().replace(/\s+/g, ' ');

  for (const cmd of COMMAND_MAP()) {
    if (cmd.phrases.some((p) => text.includes(p.toLowerCase()))) {
      if (cmd.route === null) {
        speak(isTelugu() ? 'సైన్ అవుట్ అవుతోంది.' : t('voice.signingOut'));
        signOut().then(() => navigate('/')).catch(() => {});
      } else {
        speak(`${t('voice.opening')} ${cmd.label}.`);
        navigate(cmd.route);
      }
      return;
    }
  }

  speak(isTelugu() ? 'ఆ కమాండ్ అర్థం కాలేదు.' : "I didn't understand that command.");
  toast.info(t('voice.notRecognized'), `"${transcript}"`);
}

// ── Read This Page Button ─────────────────────────────────────────────────────

export function createReadButton(getText) {
  const btn = h(
    'button',
    {
      type: 'button',
      class: 'btn btn-outline',
      'aria-label': t('voice.readPage'),
      style: { gap: 'var(--space-2)', marginTop: 'var(--space-3)' },
      onclick: async () => {
        if (!('speechSynthesis' in window)) {
          toast.error(t('voice.readNotSupported'), '');
          return;
        }
        const { voiceReading } = getSettings();
        if (!voiceReading) {
          toast.info(t('voice.readDisabled'), t('voice.readDisabledHint'));
          return;
        }
        btn.disabled = true;
        try {
          const text = typeof getText === 'function' ? await getText() : getText;
          speak(text);
        } catch {
          toast.error(t('voice.readNotSupported'), '');
        } finally {
          btn.disabled = false;
        }
      },
    },
    h('span', { 'aria-hidden': 'true' }, '🔊'),
    ' ', t('voice.readPage')
  );
  return btn;
}

// ── Floating Mic Button (FAB) ─────────────────────────────────────────────────

export function createMicButton() {
  if (!isSpeechRecognitionSupported()) return null;

  if (!document.getElementById('voice-fab-style')) {
    const style = document.createElement('style');
    style.id = 'voice-fab-style';
    style.textContent = `
      .voice-mic-fab {
        position: fixed; bottom: var(--space-6); right: var(--space-6); z-index: 500;
        width: 68px; height: 68px; border-radius: 50%;
        background: var(--color-primary-600); color: var(--color-white);
        border: 3px solid var(--color-primary-700); cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 4px 16px rgba(0,0,0,0.2);
        transition: transform 0.15s, box-shadow 0.15s; padding: 0;
      }
      .voice-mic-fab:hover { transform: scale(1.08); box-shadow: 0 6px 24px rgba(0,0,0,0.25); }
      .voice-mic-fab:active { transform: scale(0.95); }
      .voice-mic-fab .icon svg { width: 28px; height: 28px; }
      .voice-mic-fab[aria-pressed="true"] {
        background: var(--color-danger-600); border-color: var(--color-danger-700);
        animation: mic-fab-pulse 1.2s ease-in-out infinite;
      }
      @keyframes mic-fab-pulse {
        0%, 100% { box-shadow: 0 0 0 0   rgba(220,38,38,0.45); }
        50%       { box-shadow: 0 0 0 14px rgba(220,38,38,0);   }
      }
    `;
    document.head.append(style);
  }

  const btn = h(
    'button',
    {
      type: 'button',
      class: 'voice-mic-fab',
      'aria-label': t('voice.readPage'),
      'aria-pressed': 'false',
      title: t('voice.readPage'),
      onclick: () => _toggleMic(btn),
    },
    icon('mic')
  );

  return btn;
}

function _toggleMic(btn) {
  if (isListening()) {
    stopListening();
    _setMicState(btn, false);
    return;
  }

  const { voiceCommands } = getSettings();
  if (!voiceCommands) {
    toast.info(t('voice.cmdsDisabled'), t('voice.cmdsDisabledHint'));
    return;
  }

  startListening({
    onResult: (transcript) => processCommand(transcript),
    onError: () => _setMicState(btn, false),
    onEnd: () => _setMicState(btn, false),
  });

  _setMicState(btn, true);
}

function _setMicState(btn, listening) {
  btn.setAttribute('aria-pressed', String(listening));
  btn.setAttribute('aria-label', listening ? t('voice.listening') : t('voice.readPage'));
}
