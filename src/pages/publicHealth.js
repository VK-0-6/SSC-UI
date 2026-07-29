// pages/publicHealth.js — public emergency health profile (no login required).
// Reached by scanning a QR code. Shows only emergency-relevant fields in a
// large, readable UI. Anyone can view; only the profile owner can edit (via
// the authenticated Health Profile page).

import { h, icon } from '../utils/dom.js';
import { pageLayout } from '../components/pageLayout.js';
import { getPublicProfileById } from '../services/publicHealthService.js';
import { t } from '../utils/i18n.js';

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function listToText(arr) {
  if (!arr || !Array.isArray(arr) || arr.length === 0) return null;
  return arr.join(', ');
}

function dataRow(label, value, isLast = false) {
  if (!value) return null;
  return h('div', {
    style: {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: 'var(--space-3) 0', borderBottom: isLast ? 'none' : '1px solid var(--border)',
      gap: 'var(--space-4)', flexWrap: 'wrap',
    },
  },
    h('span', { style: { fontWeight: '700', fontSize: 'var(--font-size-base)' } }, label),
    h('span', { style: { fontSize: 'var(--font-size-base)', color: 'var(--color-primary-700)', fontWeight: '700', textAlign: 'right', wordBreak: 'break-word' } }, value)
  );
}

export async function publicHealthPage(profileId) {
  const root = h('div', { class: 'stack-lg', style: { maxWidth: '640px', margin: '0 auto' } });

  const loadingEl = h('div', { class: 'spinner-wrap' });
  loadingEl.append(h('div', { class: 'spinner' }));
  root.append(loadingEl);

  try {
    const profile = await getPublicProfileById(profileId);
    clearNode(root);

    if (!profile) {
      root.append(renderEmpty());
      return pageLayout(root);
    }

    root.append(renderProfile(profile));
  } catch (err) {
    clearNode(root);
    root.append(renderError(err));
  }

  return pageLayout(root);
}

function renderEmpty() {
  return h('div', { class: 'empty-state', style: { minHeight: '50vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' } },
    h('div', { class: 'empty-state-icon', style: { fontSize: '64px' } }, '📋'),
    h('h1', { class: 'empty-state-title', style: { fontSize: 'var(--font-size-2xl)' } }, t('public.title')),
    h('p', { class: 'text-muted', style: { marginBottom: 'var(--space-4)', fontSize: 'var(--font-size-lg)' } }, t('public.noData')),
    h('p', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, t('public.scanNotice'))
  );
}

function renderError(err) {
  return h('div', { class: 'card', style: { borderColor: 'var(--color-danger-500)', maxWidth: '640px', margin: '0 auto' } },
    h('h3', { style: { color: 'var(--color-danger-600)' } }, t('toast.loadFailed')),
    h('p', { class: 'text-muted' }, err.message || ''),
  );
}

function renderProfile(profile) {
  const name = profile.full_name || t('public.title');
  const bloodGroup = profile.blood_group || null;

  // Header card with name + blood group.
  const headerCard = h('div', {
    class: 'card',
    style: {
      background: 'linear-gradient(135deg, var(--color-primary-600), var(--color-primary-800))',
      color: '#fff', textAlign: 'center',
    },
  },
    h('div', { style: { fontSize: 'var(--font-size-sm)', opacity: '0.8', marginBottom: 'var(--space-2)' } }, t('app.name')),
    h('div', { style: { fontSize: 'var(--font-size-2xl)', fontWeight: '700', marginBottom: 'var(--space-3)' } }, name),
    bloodGroup
      ? h('div', { style: { display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', background: 'rgba(255,255,255,0.2)', borderRadius: 'var(--radius-full)', padding: 'var(--space-2) var(--space-5)' } },
          icon('heart'),
          h('span', { style: { fontSize: 'var(--font-size-xl)', fontWeight: '700' } }, `${t('dash.bloodGroup')}: ${bloodGroup}`)
        )
      : null
  );

  // Emergency contact card with Call / SMS buttons.
  const ecName = profile.emergency_contact_name;
  const ecPhone = profile.emergency_contact_phone;
  const ecRel = profile.emergency_contact_relationship;

  const ecActions = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: 'var(--space-3)', marginTop: 'var(--space-3)' } });
  if (ecPhone) {
    ecActions.append(
      h('a', { href: `tel:${ecPhone}`, class: 'btn btn-danger btn-lg', style: { flex: '1 1 140px' } }, icon('phone'), ' ', t('public.call')),
      h('a', { href: `sms:${ecPhone}`, class: 'btn btn-outline btn-lg', style: { flex: '1 1 140px' } }, icon('mail'), ' ', t('public.sms')),
    );
  }

  const ecCard = h('div', { class: 'card' },
    h('h3', { style: { marginBottom: 'var(--space-4)' } }, t('health.emergency')),
    ecName
      ? dataRow(t('health.ecName'), ecName)
      : h('p', { class: 'text-muted' }, t('common.notProvided')),
    ecRel ? dataRow(t('health.ecRel'), ecRel) : null,
    ecPhone ? dataRow(t('health.ecPhone'), ecPhone, true) : null,
    ecActions
  );

  // Medical info card.
  const medRows = [
    dataRow(t('health.conditions'), listToText(profile.medical_conditions)),
    dataRow(t('health.allergies'), listToText(profile.allergies)),
    dataRow(t('health.currentMeds'), listToText(profile.current_medications)),
  ].filter(Boolean);

  const medCard = h('div', { class: 'card' },
    h('h3', { style: { marginBottom: 'var(--space-4)' } }, t('health.medical')),
    medRows.length > 0
      ? h('div', { class: 'stack' }, ...medRows)
      : h('p', { class: 'text-muted' }, t('common.notProvided'))
  );

  // Doctor card.
  const docRows = [
    dataRow(t('health.docName'), profile.doctor_name),
    dataRow(t('health.docPhone'), profile.doctor_phone),
  ].filter(Boolean);

  const docCard = h('div', { class: 'card' },
    h('h3', { style: { marginBottom: 'var(--space-4)' } }, t('health.docName')),
    docRows.length > 0
      ? h('div', { class: 'stack' }, ...docRows)
      : h('p', { class: 'text-muted' }, t('common.notProvided'))
  );

  // Emergency instructions card.
  const instrCard = profile.emergency_instructions
    ? h('div', { class: 'card', style: { borderColor: 'var(--color-warning-500)', background: 'var(--color-warning-50)' } },
        h('h3', { style: { marginBottom: 'var(--space-3)', color: 'var(--color-warning-600)' } }, t('health.notes')),
        h('p', { style: { fontSize: 'var(--font-size-base)', lineHeight: '1.7' } }, profile.emergency_instructions)
      )
    : null;

  const scanNotice = h('p', { class: 'text-muted', style: { textAlign: 'center', fontSize: 'var(--font-size-sm)', marginTop: 'var(--space-4)' } }, t('public.scanNotice'));

  return h('div', { class: 'stack-lg' },
    headerCard,
    ecCard,
    medCard,
    docCard,
    instrCard,
    scanNotice,
  );
}
