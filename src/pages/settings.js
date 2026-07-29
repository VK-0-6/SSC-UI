// pages/settings.js — Settings (theme, font size, language, notifications, water, voice).

import { h, icon } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { getSettings, updateSettings } from '../utils/settings.js';
import toast from '../components/toast.js';
import { signOut } from '../services/authService.js';
import { navigate } from '../router.js';
import { createReadButton } from '../services/voiceService.js';
import { t, setLanguage, currentLang, onLanguageChange } from '../utils/i18n.js';
import { render } from '../router.js';

export function settingsPage() {
  const settings = getSettings();

  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-center' }, h('div', { class: 'widget-icon' }, icon('settings')), h('h1', {}, t('settings.title'))),
    h('p', { class: 'text-muted' }, t('settings.subtitle')),
    createReadButton(() => `${t('settings.title')}. ${t('settings.subtitle')}`)
  );

  // Theme + font size
  const themeCard = h('div', { class: 'card' },
    h('h3', {}, t('settings.appearance')),
    h('div', { class: 'form-group' },
      h('label', { class: 'form-label' }, t('settings.theme')),
      h('div', { class: 'row' },
        themeButton('light', t('settings.themeLight'), settings.theme),
        themeButton('dark', t('settings.themeDark'), settings.theme)
      )
    ),
    h('div', { class: 'form-group' },
      h('label', { class: 'form-label' }, t('settings.fontSize')),
      h('div', { class: 'row' },
        fontButton('normal', t('settings.fontNormal'), settings.fontSize),
        fontButton('large', t('settings.fontLarge'), settings.fontSize),
        fontButton('xlarge', t('settings.fontXLarge'), settings.fontSize)
      )
    )
  );

  // Language
  const langCard = h('div', { class: 'card' },
    h('h3', {}, t('settings.language')),
    h('div', { class: 'form-group' },
      h('label', { class: 'form-label' }, t('settings.displayLang')),
      h('div', { class: 'row' },
        langButton('en', t('settings.english'), settings.language),
        langButton('te', t('settings.telugu'), settings.language)
      )
    )
  );

  // Notification settings
  const notifCard = h('div', { class: 'card' },
    h('h3', {}, t('settings.notifCard')),
    notifRow(t('settings.medicineReminders'), t('settings.medicineRemindersHint'), settings.medicineReminders, (checked) => {
      updateSettings({ medicineReminders: checked });
      toast.success(t('settings.saved'), '');
    }),
    notifRow(t('settings.appointmentReminders'), t('settings.appointmentRemindersHint'), settings.appointmentReminders, (checked) => {
      updateSettings({ appointmentReminders: checked });
      toast.success(t('settings.saved'), '');
    }),
    notifRow(t('settings.waterReminders'), t('settings.waterRemindersHint'), settings.waterReminders, (checked) => {
      updateSettings({ waterReminders: checked });
      toast.success(t('settings.saved'), '');
    }),
    notifRow(t('settings.emergencyAlerts'), t('settings.emergencyAlertsHint'), settings.emergencyAlerts, (checked) => {
      updateSettings({ emergencyAlerts: checked });
      toast.success(t('settings.saved'), '');
    }),
    notifRow(t('settings.sound'), t('settings.soundHint'), settings.sound, (checked) => {
      updateSettings({ sound: checked });
      toast.success(t('settings.saved'), '');
    }),
    // Alarm volume slider
    h('div', { class: 'notif-row' },
      h('div', {},
        h('div', { class: 'notif-row-label' }, t('settings.alarmVolume')),
        //h('div', { class: 'notif-row-hint' }, `${Math.round(settings.alarmVolume * 100)}%`)
        h('div', { class: 'notif-row-hint', id: 'alarm-volume-value' },
          `${Math.round(settings.alarmVolume * 100)}%`)
        
      ),
      h('input', {
        type: 'range', class: 'range-slider',
        min: '0', max: '100', value: String(Math.round(settings.alarmVolume * 100)),
        // oninput: (e) => {
        //   const vol = parseInt(e.target.value, 10) / 100;
        //   updateSettings({ alarmVolume: vol });
        // },
        oninput: (e) => {
          const percentage = parseInt(e.target.value, 10);
          const vol = percentage / 100;

          updateSettings({ alarmVolume: vol });

          const valueText = document.getElementById('alarm-volume-value');
          if (valueText) {
            valueText.textContent = `${percentage}%`;
          }
        },
        onchange: (e) => {
          toast.success(t('settings.saved'), `${Math.round(e.target.value)}%`);
        },
      })
    )
  );

  // Water reminder settings
  const waterCard = h('div', { class: 'card' },
    h('h3', {}, t('settings.waterReminderToggle')),
    h('div', { class: 'form-group' },
      h('label', { class: 'form-label' }, t('water.target')),
      h('div', { class: 'row' },
        ...[6, 8, 10, 12].map((n) =>
          h('button', {
            class: `btn ${settings.waterTarget === n ? 'btn-primary' : 'btn-outline'}`,
            onclick: () => { updateSettings({ waterTarget: n }); toast.success(t('settings.saved'), `${n}`); navigate('/settings'); },
          }, String(n))
        )
      )
    ),
    h('div', { class: 'form-group' },
      h('label', { class: 'form-label' }, `${t('water.reminderEvery')} (${t('water.hours')})`),
      h('div', { class: 'row' },
        ...[1, 2, 3, 4].map((n) =>
          h('button', {
            class: `btn ${settings.waterReminderInterval === n ? 'btn-primary' : 'btn-outline'}`,
            onclick: () => { updateSettings({ waterReminderInterval: n }); toast.success(t('settings.saved'), `${n} ${t('water.hours')}`); navigate('/settings'); },
          }, String(n))
        )
      )
    )
  );

  // Voice
  const voiceCard = h('div', { class: 'card' },
    h('h3', {}, t('settings.voice')),
    notifRow(t('settings.voiceCommands'), t('settings.voiceCommandsHint'), settings.voiceCommands, (checked) => {
      updateSettings({ voiceCommands: checked });
      toast.success(t('settings.saved'), `${checked ? t('common.on') : t('common.off')}`);
    }),
    notifRow(t('settings.voiceReading'), t('settings.voiceReadingHint'), settings.voiceReading, (checked) => {
      updateSettings({ voiceReading: checked });
      toast.success(t('settings.saved'), `${checked ? t('common.on') : t('common.off')}`);
    }),
    h('div', { class: 'form-group', style: { marginBottom: '0' } },
      h('label', { class: 'form-label' }, t('settings.speechSpeed')),
      h('div', { class: 'row' },
        speedButton('slow', t('settings.speedSlow'), settings.speechSpeed),
        speedButton('normal', t('settings.speedNormal'), settings.speechSpeed),
        speedButton('fast', t('settings.speedFast'), settings.speechSpeed)
      )
    )
  );

  // Privacy
  const privacyCard = h('div', { class: 'card' },
    h('h3', {}, t('settings.privacy')),
    h('p', { class: 'text-muted' }, t('settings.privacyBody'))
  );

  // Sign out
  const signOutCard = h('div', { class: 'card' },
    h('h3', {}, t('settings.account')),
    h('button', { class: 'btn btn-danger btn-block', onclick: async () => {
      try { await signOut(); toast.success(t('auth.signedOut')); navigate('/'); }
      catch (err) { toast.error(t('auth.signedOut'), err.message); }
    } }, icon('logout'), ' ', t('settings.signOut'))
  );

  const content = h('div', { class: 'stack-lg' },
    header, themeCard, langCard, notifCard, waterCard, voiceCard, privacyCard, signOutCard
  );
  return dashboardLayout(content);
}

function themeButton(value, label, current) {
  return h('button', {
    class: `btn ${current === value ? 'btn-primary' : 'btn-outline'}`,
    onclick: () => { updateSettings({ theme: value }); toast.success(t('settings.saved'), label); navigate('/settings'); },
  }, label);
}

function fontButton(value, label, current) {
  return h('button', {
    class: `btn ${current === value ? 'btn-primary' : 'btn-outline'}`,
    onclick: () => { updateSettings({ fontSize: value }); toast.success(t('settings.saved'), label); navigate('/settings'); },
  }, label);
}

function speedButton(value, label, current) {
  return h('button', {
    class: `btn ${current === value ? 'btn-primary' : 'btn-outline'}`,
    onclick: () => { updateSettings({ speechSpeed: value }); toast.success(t('settings.saved'), label); navigate('/settings'); },
  }, label);
}

function langButton(value, label, current) {
  return h('button', {
    class: `btn ${current === value ? 'btn-primary' : 'btn-outline'}`,
    onclick: () => {
      setLanguage(value);
      // Re-render the whole app so all text updates instantly.
      setTimeout(() => render(), 50);
      toast.success(t('settings.saved'), label);
    },
  }, label);
}

function notifRow(label, hint, checked, onChange) {
  return h('div', { class: 'notif-row' },
    h('div', {},
      h('div', { class: 'notif-row-label' }, label),
      h('div', { class: 'notif-row-hint' }, hint)
    ),
    toggleSwitch(checked, onChange)
  );
}

function toggleSwitch(checked, onChange) {
  const checkbox = h('input', {
    type: 'checkbox',
    checked,
    onchange: (e) => onChange(e.target.checked),
    'aria-label': 'Toggle setting',
  });
  const slider = h('span', { class: 'toggle-slider' });
  const wrap = h('label', { class: 'toggle' }, checkbox, slider);
  return wrap;
}
