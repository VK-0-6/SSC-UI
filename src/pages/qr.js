// pages/qr.js — QR Health Card module.
// Generates a scannable QR that encodes the PUBLIC emergency profile ID.
// Scanning opens the public emergency profile page WITHOUT login.
// Also syncs the public profile from the private health profile so the
// emergency fields stay current. Single health card + single download/share.

import { h, icon, clear } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { emptyState } from '../components/emptyState.js';
import { spinner } from '../components/spinner.js';
import toast from '../components/toast.js';
import { navigate } from '../router.js';
import { formatDate } from '../utils/format.js';
import { getProfile } from '../services/healthService.js';
import { getPublicProfile, syncPublicProfile } from '../services/publicHealthService.js';
import { t } from '../utils/i18n.js';
import QRCode from 'qrcode';
import { toPng } from 'html-to-image';

export async function qrPage() {
  const root = h('div', { class: 'stack-lg' });
  root.append(spinner());

  try {
    const profile = await getProfile();
    clear(root);

    if (!profile) {
      renderEmpty(root);
    } else {
      await renderCard(root, profile);
    }
  } catch (err) {
    clear(root);
    root.append(errorCard(err));
  }

  return dashboardLayout(root);
}

function renderEmpty(root) {
  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-center' },
      h('div', { class: 'widget-icon' }, icon('qr')),
      h('h1', {}, t('qr.title'))
    ),
    h('p', { class: 'text-muted' }, t('qr.subtitle'))
  );
  root.append(header);

  root.append(emptyState({
    icon: '📋',
    title: t('qr.noProfile'),
    message: t('qr.noProfileMsg'),
    action: h('button', { class: 'btn btn-primary btn-lg', onclick: () => navigate('/health') },
      icon('plus'), ' ', t('health.createProfile')),
  }));
}

async function renderCard(root, profile) {
  // Sync the public emergency profile from the private one.
  let publicProfile = null;
  try {
    publicProfile = await syncPublicProfile(profile);
  } catch {
    try { publicProfile = await getPublicProfile(); } catch { /* non-fatal */ }
  }

  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-between' },
      h('div', {},
        h('div', { class: 'row-center' },
          h('div', { class: 'widget-icon' }, icon('qr')),
          h('h1', {}, t('qr.title'))
        ),
        h('p', { class: 'text-muted' }, t('qr.subtitle2'))
      ),
      publicProfile
        ? h('a', { href: `#/public/${publicProfile.id}`, onclick: (e) => { e.preventDefault(); navigate(`/public/${publicProfile.id}`); }, class: 'btn btn-outline btn-lg' },
            icon('home'), ' ', t('qr.viewPublic'))
        : null
    )
  );
  root.append(header);

  // The QR encodes a URL to the public profile page (no login required).
  // Use a relative hash route so it works on any hosting domain (no localhost hardcode).
  const publicId = publicProfile?.id || profile.id;
  const baseUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
  const qrPayload = `${baseUrl}#/public/${publicId}`;

  let qrDataUrl;
  try {
    qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 220,
      margin: 2,
      color: { dark: '#1e293b', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    });
  } catch (err) {
    root.append(errorCard(err));
    return;
  }

  // Public profile info banner
  root.append(h('div', { class: 'card', style: { background: 'var(--color-primary-50)', borderColor: 'var(--color-primary-100)' } },
    h('div', { class: 'row-center', style: { gap: 'var(--space-3)' } },
      h('div', { class: 'feature-icon-wrap', style: { width: '48px', height: '48px', marginBottom: '0' } }, icon('info')),
      h('div', {},
        h('h3', { style: { marginBottom: 'var(--space-1)' } }, t('qr.public')),
        h('p', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, t('qr.publicHint'))
      )
    )
  ));

  // Single digital health card (contains the only QR)
  const cardRef = h('div', { class: 'card health-card', style: {
    background: 'linear-gradient(135deg, var(--color-primary-600), var(--color-primary-800))',
    color: '#fff',
    display: 'flex', flexDirection: 'column', gap: 'var(--space-4)',
  } });

  cardRef.append(
    h('div', { class: 'row-between' },
      h('div', {},
        h('div', { style: { fontSize: 'var(--font-size-sm)', opacity: '0.8' } }, t('app.name')),
        h('div', { style: { fontSize: 'var(--font-size-lg)', fontWeight: '700' } }, t('qr.healthCard'))
      ),
      h('div', { class: 'feature-icon-wrap', style: { width: '40px', height: '40px', marginBottom: '0', background: 'rgba(255,255,255,0.2)' } }, icon('heart'))
    ),
    h('div', { style: { fontSize: 'var(--font-size-xl)', fontWeight: '700' } }, profile.full_name || ''),
    h('div', { class: 'grid grid-2', style: { gap: 'var(--space-3)' } },
      cardField(t('dash.bloodGroup'), profile.blood_group || '—'),
      cardField(t('dash.emergencyContact'), profile.emergency_contact_name
        ? `${profile.emergency_contact_name}${profile.emergency_contact_phone ? ` · ${profile.emergency_contact_phone}` : ''}`
        : '—'),
      cardField(t('qr.profileId'), shortId(publicId)),
    ),
    h('div', { style: { display: 'flex', justifyContent: 'center', padding: 'var(--space-3)', background: '#fff', borderRadius: 'var(--radius-lg)' } },
      h('img', { src: qrDataUrl, alt: 'QR code', style: { width: '180px', height: '180px' } })
    ),
    h('div', { style: { fontSize: 'var(--font-size-sm)', opacity: '0.7', textAlign: 'center' } },
      `${t('qr.lastUpdated')} ${formatDate(profile.updated_at)}`)
  );

  root.append(h('div', {},
    h('h3', { style: { marginBottom: 'var(--space-4)' } }, t('qr.healthCard')),
    cardRef
  ));

  // Single action row: Download Health Card + Share
  root.append(h('div', { class: 'card' },
    h('h3', {}, t('qr.download')),
    h('p', { class: 'text-muted' }, t('qr.downloadDesc')),
    h('div', { class: 'row', style: { flexWrap: 'wrap', gap: 'var(--space-3)', marginTop: 'var(--space-4)' } },
      h('button', { class: 'btn btn-primary btn-lg', onclick: () => downloadCard(cardRef, profile) },
        icon('qr'), ' ', t('qr.downloadImg')),
      h('button', { class: 'btn btn-outline btn-lg', onclick: () => shareCard(qrDataUrl, profile) },
        t('qr.share'))
    )
  ));
}

function cardField(label, value) {
  return h('div', {},
    h('div', { style: { fontSize: 'var(--font-size-sm)', opacity: '0.7', marginBottom: 'var(--space-1)' } }, label),
    h('div', { style: { fontWeight: '700' } }, value)
  );
}

function shortId(id) {
  if (!id) return '—';
  return id.substring(0, 8).toUpperCase();
}

async function downloadCard(cardEl, profile) {
  try {
    const dataUrl = await toPng(cardEl, { pixelRatio: 2, cacheBust: true, backgroundColor: '#ffffff' });
    const link = document.createElement('a');
    link.download = `health-card-${(profile.full_name || 'profile').replace(/\s+/g, '-').toLowerCase()}.png`;
    link.href = dataUrl;
    link.click();
    toast.success(t('qr.downloaded'), `${t('qr.healthCard')} ✓`);
  } catch (err) {
    toast.error(t('toast.saveFailed'), err.message || '');
  }
}

async function shareCard(qrDataUrl, profile) {
  const shareText = `${t('qr.healthCard')} — ${profile.full_name || ''} (${t('dash.bloodGroup')}: ${profile.blood_group || '—'})`;

  if (navigator.share) {
    try {
      if (navigator.canShare) {
        const file = await urlToFile(qrDataUrl, 'health-qr.png');
        if (file && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: t('qr.healthCard'), text: shareText, files: [file] });
          return;
        }
      }
      await navigator.share({ title: t('qr.healthCard'), text: shareText });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(shareText);
    toast.success(t('common.copied'), t('qr.copied'));
  } catch {
    toast.info(t('qr.share'), shareText);
  }
}

async function urlToFile(dataUrl, filename) {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], filename, { type: 'image/png' });
  } catch {
    return null;
  }
}

function errorCard(err) {
  return h('div', { class: 'card', style: { borderColor: 'var(--color-danger-500)' } },
    h('h3', { style: { color: 'var(--color-danger-600)' } }, t('toast.loadFailed')),
    h('p', { class: 'text-muted' }, err.message || ''),
    h('button', { class: 'btn btn-primary', style: { marginTop: 'var(--space-4)' }, onclick: () => navigate('/qr') }, t('common.retry'))
  );
}
