// pages/water.js — Water Reminder module.
// Track daily water intake with a visual glass tracker and progress ring.
// Respects the user's daily goal setting.

import { h, icon, clear } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { createReadButton } from '../services/voiceService.js';
import { spinner } from '../components/spinner.js';
import toast from '../components/toast.js';
import { t } from '../utils/i18n.js';
import { getTodayLog, addGlass, removeGlass, resetToday } from '../services/waterService.js';
import { getSettings } from '../utils/settings.js';

export async function waterPage() {
  const root = h('div', { class: 'stack-lg' });
  root.append(spinner());

  try {
    await loadAndRender(root);
  } catch (err) {
    clear(root);
    root.append(errorCard(err));
  }

  return dashboardLayout(root);
}

async function loadAndRender(root) {
  const settings = getSettings();
  const target = settings.waterTarget || 8;
  let log;
  try {
    log = await getTodayLog();
  } catch {
    log = null;
  }
  const glasses = log?.glasses || 0;

  clear(root);

  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-center' },
      h('div', { class: 'widget-icon' }, icon('heart')),
      h('h1', {}, t('water.title'))
    ),
    h('p', { class: 'text-muted' }, t('water.subtitle')),
    createReadButton(() => `${t('water.title')}. ${glasses} ${t('dash.waterGlasses')}. ${t('water.target')}: ${target}.`)
  );
  root.append(header);

  // Progress ring
  const pct = Math.min(100, Math.round((glasses / target) * 100));
  const circumference = 2 * Math.PI * 70;
  const dashOffset = circumference - (pct / 100) * circumference;

  const ringWrap = h('div', { class: 'water-progress-ring' });
  const svg = `<svg width="160" height="160" viewBox="0 0 160 160">
    <circle cx="80" cy="80" r="70" fill="none" stroke="var(--color-gray-200)" stroke-width="12"/>
    <circle cx="80" cy="80" r="70" fill="none" stroke="var(--color-accent-500)" stroke-width="12"
      stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${dashOffset}"
      style="transition: stroke-dashoffset 0.5s ease;"/>
  </svg>`;
  const ringEl = h('div', { innerHTML: svg });
  ringWrap.append(ringEl);
  ringWrap.append(h('div', { class: 'water-progress-text' },
    h('div', { class: 'water-progress-num' }, `${glasses}/${target}`),
    h('div', { class: 'water-progress-label' }, t('water.progress'))
  ));

  root.append(h('div', { class: 'card water-tracker' },
    ringWrap,
    h('div', { class: 'water-glasses' },
      ...Array.from({ length: target }, (_, i) =>
        h('div', {
          class: `water-glass ${i < glasses ? 'filled' : ''}`,
          'aria-label': `Glass ${i + 1}`,
          onclick: () => handleAdd(root, target, i + 1, glasses),
        })
      )
    ),
    h('div', { class: 'row', style: { justifyContent: 'center', flexWrap: 'wrap', gap: 'var(--space-3)' } },
      h('button', {
        class: 'btn btn-primary btn-lg',
        onclick: () => handleAdd(root, target, glasses + 1, glasses),
      }, icon('plus'), ' ', t('water.add')),
      h('button', {
        class: 'btn btn-outline btn-lg',
        onclick: () => handleRemove(root, target),
      }, t('water.remove')),
      h('button', {
        class: 'btn btn-ghost btn-lg',
        onclick: () => handleReset(root),
      }, t('water.reset')),
    )
  ));

  // Goal info card
  root.append(h('div', { class: 'card' },
    h('h3', {}, t('water.target')),
    h('p', { class: 'text-muted', style: { marginBottom: 'var(--space-3)' } }, `${t('water.reminderEvery')} ${settings.waterReminderInterval || 2} ${t('water.hours')}`),
    h('p', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } },
      `${t('settings.waterReminderToggle')}: ${t('water.title')}. ${t('settings.waterRemindersHint')}`)
  ));
}

async function handleAdd(root, target, expected, currentGlasses) {
  if (currentGlasses >= target) {
    toast.success(t('water.title'), `${t('water.target')} ✓`);
    return;
  }
  try {
    await addGlass(target);
    await loadAndRender(root);
    const newGlasses = currentGlasses + 1;
    if (newGlasses >= target) {
      toast.success(t('water.title'), `${t('water.target')} ✓`);
    }
  } catch (err) {
    toast.error(t('toast.saveFailed'), err.message);
  }
}

async function handleRemove(root, target) {
  try {
    await removeGlass();
    await loadAndRender(root);
  } catch (err) {
    toast.error(t('toast.saveFailed'), err.message);
  }
}

async function handleReset(root) {
  try {
    await resetToday();
    await loadAndRender(root);
    toast.success(t('water.title'), t('water.reset'));
  } catch (err) {
    toast.error(t('toast.saveFailed'), err.message);
  }
}

function errorCard(err) {
  return h('div', { class: 'card', style: { borderColor: 'var(--color-danger-500)' } },
    h('h3', { style: { color: 'var(--color-danger-600)' } }, t('toast.loadFailed')),
    h('p', { class: 'text-muted' }, err.message || ''),
  );
}
