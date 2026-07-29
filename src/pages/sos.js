// pages/sos.js — Emergency SOS page.
// On SOS press: gets GPS location, sends alerts to ALL trusted contacts via
// the edge function, and shows Call / SMS / WhatsApp buttons for each contact.
// If automatic sending fails (browser restrictions), provides manual buttons.

import { h, icon } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { toast } from '../components/toast.js';
import { t } from '../utils/i18n.js';
import { sendSosAlerts } from '../services/sosService.js';
import { createReadButton } from '../services/voiceService.js';

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function sectionHeader(iconName, title, accentColor) {
  return h('div', { class: 'row-center', style: { marginBottom: 'var(--space-4)', gap: 'var(--space-3)' } },
    h('span', { style: { color: accentColor, display: 'flex', alignItems: 'center' } }, icon(iconName)),
    h('h2', { style: { fontSize: 'var(--font-size-lg)', fontWeight: '700', margin: '0' } }, title)
  );
}

function dataRow(label, value, isLast = false) {
  return h('div', {
    style: {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: 'var(--space-3) 0', borderBottom: isLast ? 'none' : '1px solid var(--border)',
      gap: 'var(--space-4)', flexWrap: 'wrap',
    },
  },
    h('span', { style: { fontWeight: '700', fontSize: 'var(--font-size-base)' } }, label),
    typeof value === 'string'
      ? h('span', { style: { fontSize: 'var(--font-size-base)', color: 'var(--color-primary-700)', wordBreak: 'break-all' } }, value)
      : value
  );
}

function bulletList(items) {
  return h('ul', { style: { listStyle: 'none', padding: '0', margin: '0' } },
    ...items.map((text) =>
      h('li', { style: { display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)', padding: 'var(--space-2) 0', fontSize: 'var(--font-size-base)', lineHeight: '1.5' } },
        h('span', { 'aria-hidden': 'true', style: { flexShrink: '0', fontSize: 'var(--font-size-lg)', lineHeight: '1.4' } }, '•'),
        h('span', {}, text)
      )
    )
  );
}

export function sosPage() {
  // Inject pulse animation once.
  if (!document.getElementById('sos-pulse-style')) {
    const style = document.createElement('style');
    style.id = 'sos-pulse-style';
    style.textContent = `
      @keyframes sos-pulse {
        0%   { box-shadow: 0 0 0 8px var(--color-danger-100), 0 8px 32px rgba(220,38,38,0.35); }
        50%  { box-shadow: 0 0 0 16px var(--color-danger-50), 0 8px 40px rgba(220,38,38,0.25); }
        100% { box-shadow: 0 0 0 8px var(--color-danger-100), 0 8px 32px rgba(220,38,38,0.35); }
      }
      .sos-btn-animated { animation: sos-pulse 2.4s ease-in-out infinite; }
      .sos-btn-animated:hover, .sos-btn-animated:focus-visible {
        animation: none; transform: scale(1.05);
        box-shadow: 0 0 0 12px var(--color-danger-100), 0 12px 40px rgba(220,38,38,0.45);
        outline: 4px solid var(--color-danger-600); outline-offset: 4px;
      }
      .sos-btn-animated:active { transform: scale(0.97); }
      .sos-btn-animated:disabled { animation: none; opacity: 0.7; cursor: not-allowed; transform: none; }
    `;
    document.head.append(style);
  }

  const labelSpan = h('span', { style: { fontSize: 'var(--font-size-3xl)', fontWeight: '900' } }, 'SOS');
  const subtitleSpan = h('span', { style: { fontSize: 'var(--font-size-sm)', fontWeight: '600', letterSpacing: '0.02em', opacity: '0.92' } }, t('sos.help'));

  const btn = h('button', {
    type: 'button', class: 'btn btn-danger sos-btn-animated',
    'aria-label': t('sos.title'),
    style: {
      width: '220px', height: '220px', borderRadius: '50%',
      flexDirection: 'column', gap: 'var(--space-2)',
      fontSize: 'var(--font-size-3xl)', fontWeight: '900', letterSpacing: '0.05em',
      border: '4px solid var(--color-danger-700)', cursor: 'pointer', lineHeight: '1',
    },
    onclick: handleSOS,
  }, labelSpan, subtitleSpan);

  // Dynamic result cards.
  const statusCard = h('div', { class: 'card', style: { display: 'none' } });
  const locationCard = h('div', { class: 'card', style: { display: 'none' } });
  const contactsCard = h('div', { class: 'card', style: { display: 'none' } });
  const actionsCard = h('div', { class: 'card', style: { display: 'none' } });

  const resultsSection = h('div', { class: 'stack', style: { display: 'none', textAlign: 'left' } },
    statusCard, locationCard, contactsCard, actionsCard
  );

  function setLoading() {
    btn.disabled = true;
    labelSpan.textContent = t('sos.locating');
    subtitleSpan.style.display = 'none';
  }

  function restoreButton() {
    btn.disabled = false;
    labelSpan.textContent = 'SOS';
    subtitleSpan.style.display = '';
  }

  function renderStatusCard(success, sentCount, failedCount) {
    clearNode(statusCard);
    statusCard.style.display = '';
    statusCard.style.border = success
      ? '2px solid var(--color-secondary-500)'
      : failedCount > 0 && sentCount > 0
        ? '2px solid var(--color-warning-500)'
        : '2px solid var(--color-danger-500)';

    const iconColor = success ? 'var(--color-secondary-600)' : 'var(--color-danger-600)';
    const text = success
      ? `✓ ${t('sos.alerted')}`
      : failedCount > 0 && sentCount > 0
        ? t('sos.alertPartial')
        : t('sos.alertPartial');

    statusCard.append(
      h('div', { class: 'row-center', style: { gap: 'var(--space-3)' } },
        h('span', { style: { display: 'flex', alignItems: 'center', color: iconColor } }, icon(success ? 'check' : 'warning')),
        h('p', { style: { fontSize: 'var(--font-size-lg)', fontWeight: '700', margin: '0', color: iconColor } }, text)
      )
    );
  }

  function renderLocationCard(loc) {
    clearNode(locationCard);
    if (!loc) {
      locationCard.style.display = 'none';
      return;
    }
    locationCard.style.display = '';
    locationCard.style.border = '2px solid var(--color-primary-600)';
    const timestamp = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const mapsLink = h('a', {
      href: `https://maps.google.com/?q=${loc.lat},${loc.lon}`,
      target: '_blank', rel: 'noopener noreferrer',
      style: { display: 'block', marginTop: 'var(--space-2)', fontSize: 'var(--font-size-base)', color: 'var(--color-primary-600)', wordBreak: 'break-all', lineHeight: '1.5' },
    }, `https://maps.google.com/?q=${loc.lat},${loc.lon}`);

    locationCard.append(
      sectionHeader('location', t('sos.currentLocation'), 'var(--color-primary-600)'),
      dataRow(t('sos.latitude'), loc.lat.toFixed(6)),
      dataRow(t('sos.longitude'), loc.lon.toFixed(6)),
      dataRow(t('sos.accuracy'), `${Math.round(loc.accuracy)} meters`),
      dataRow(t('sos.retrieved'), timestamp),
      h('div', { style: { paddingTop: 'var(--space-3)', borderTop: '1px solid var(--border)' } },
        h('span', { style: { fontWeight: '700', fontSize: 'var(--font-size-base)' } }, t('sos.googleMaps')),
        mapsLink
      )
    );
  }

  function renderContactsCard(result) {
    clearNode(contactsCard);
    contactsCard.style.display = '';

    if (!result.contacts || result.contacts.length === 0) {
      contactsCard.style.border = '2px solid var(--color-warning-400)';
      contactsCard.append(
        sectionHeader('info', t('sos.primaryContact'), 'var(--color-warning-600)'),
        h('p', { class: 'text-muted' }, t('sos.noContact')),
        h('p', { class: 'text-muted', style: { marginTop: 'var(--space-2)' } }, t('sos.noContactMsg'))
      );
      return;
    }

    contactsCard.style.border = '2px solid var(--color-primary-600)';
    contactsCard.append(sectionHeader('users', t('sos.emergencyActions'), 'var(--color-primary-600)'));

    const list = h('div', { class: 'stack' });
    for (const r of result.results) {
      const c = r.contact;
      const statusBadge = r.ok
        ? h('span', { class: 'badge badge-success' }, t('common.completed'))
        : h('span', { class: 'badge badge-warning' }, t('common.pending'));

      const actionBtns = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: 'var(--space-2)' } });
      if (r.callUrl) {
        actionBtns.append(h('a', { href: r.callUrl, class: 'btn btn-danger btn-sm', target: '_blank', rel: 'noopener' }, icon('phone'), ' ', t('public.call')));
      }
      if (r.smsUrl) {
        actionBtns.append(h('a', { href: r.smsUrl, class: 'btn btn-outline btn-sm', target: '_blank', rel: 'noopener' }, icon('mail'), ' ', t('public.sms')));
      }
      if (r.whatsappUrl) {
        actionBtns.append(h('a', { href: r.whatsappUrl, class: 'btn btn-secondary btn-sm', target: '_blank', rel: 'noopener' }, icon('whatsapp'), ' ', t('sos.whatsapp')));
      }

      list.append(h('div', { class: 'list-item', style: { flexDirection: 'column', alignItems: 'stretch', gap: 'var(--space-2)' } },
        h('div', { class: 'row-between' },
          h('div', {},
            h('div', { style: { fontWeight: '700' } }, c.name),
            h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, c.phone)
          ),
          statusBadge
        ),
        actionBtns
      ));
    }
    contactsCard.append(list);
  }

  function renderActionsCard(result) {
    clearNode(actionsCard);
    actionsCard.style.display = '';
    actionsCard.style.border = '2px solid var(--color-danger-200)';

    async function copyText(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(t('common.copied'), `${label} ${t('common.copied').toLowerCase()}.`);
      } catch {
        toast.error(t('toast.copyFailed'));
      }
    }

    const mapsBtn = result.mapsUrl
      ? h('a', { href: result.mapsUrl, target: '_blank', rel: 'noopener noreferrer', class: 'btn btn-outline btn-lg btn-block', style: { flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-4) var(--space-3)', minHeight: '88px', textDecoration: 'none' } },
          icon('location'), h('span', { style: { fontSize: 'var(--font-size-sm)', fontWeight: '700' } }, t('sos.openMaps')))
      : null;

    const copyMsgBtn = h('button', {
      type: 'button', class: 'btn btn-ghost btn-lg btn-block',
      style: { flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-4) var(--space-3)', minHeight: '88px' },
      onclick: () => copyText(result.message, t('sos.copyMsg')),
    }, icon('check'), h('span', { style: { fontSize: 'var(--font-size-sm)', fontWeight: '700' } }, t('sos.copyMsg')));

    actionsCard.append(
      sectionHeader('sos', t('sos.emergencyActions'), 'var(--color-danger-600)'),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-4)' } },
        mapsBtn, copyMsgBtn
      )
    );
  }

  async function handleSOS() {
    setLoading();
    resultsSection.style.display = '';
    toast.info(t('sos.alerting'));

    try {
      const result = await sendSosAlerts();

      const success = result.sentCount > 0 && result.failedCount === 0;
      renderStatusCard(success, result.sentCount, result.failedCount);
      renderLocationCard(result.location);
      renderContactsCard(result);
      renderActionsCard(result);

      if (success) {
        toast.success(t('sos.title'), t('sos.alerted'));
      } else if (result.sentCount > 0) {
        toast.warning(t('sos.title'), t('sos.alertPartial'));
      } else if (result.contacts.length === 0) {
        toast.warning(t('sos.noContact'), t('sos.noContactMsg'));
      } else {
        toast.warning(t('sos.title'), t('sos.alertPartial'));
      }
    } catch (err) {
      renderStatusCard(false, 0, 0);
      toast.error(t('sos.title'), err.message || t('sos.locFail'));
    }

    restoreButton();
  }

  // Static info cards.
  const whatHappensCard = h('div', { class: 'card', style: { marginTop: 'var(--space-5)' } },
    sectionHeader('info', t('sos.whatHappens'), 'var(--color-primary-600)'),
    bulletList([
      `${t('sos.tip1')} ${t('sos.currentLocation').toLowerCase()}.`,
      `${t('sos.emergencyActions').toLowerCase()}.`,
      t('sos.tip2'),
      t('sos.tip4'),
    ])
  );

  const tipsCard = h('div', { class: 'card', style: { marginTop: 'var(--space-5)' } },
    sectionHeader('heart', t('sos.tips'), 'var(--color-danger-600)'),
    bulletList([t('sos.tip1'), t('sos.tip2'), t('sos.tip3'), t('sos.tip4')])
  );

  const header = h('div', { class: 'page-header' },
    h('h1', {}, t('sos.title')),
    h('p', { class: 'text-muted' }, t('sos.subtitle')),
    createReadButton(() => `${t('sos.title')}. ${t('sos.subtitle')} ${t('sos.press')}.`)
  );

  const buttonWrapper = h('div', { style: { display: 'flex', justifyContent: 'center', padding: 'var(--space-6) 0' } }, btn);

  const emergencyCard = h('div', {
    class: 'card',
    style: {
      textAlign: 'center',
      background: 'linear-gradient(135deg, var(--color-danger-50) 0%, var(--bg-card) 100%)',
      border: '2px solid var(--color-danger-100)',
    },
  },
    h('p', { style: { fontSize: 'var(--font-size-lg)', fontWeight: '600', color: 'var(--color-danger-700)', marginBottom: '0' } }, t('sos.press')),
    buttonWrapper,
    resultsSection
  );

  const content = h('div', { class: 'stack-lg', style: { maxWidth: '640px', margin: '0 auto' } },
    header, emergencyCard, whatHappensCard, tipsCard
  );

  return dashboardLayout(content);
}
