// pages/dashboard.js — main dashboard with real user data widgets.

import { h, icon } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { createReadButton } from '../services/voiceService.js';
import { emptyState } from '../components/emptyState.js';
import { spinner } from '../components/spinner.js';
import { navigate } from '../router.js';
import { formatTime, timeFromNow, formatDate } from '../utils/format.js';
import { t } from '../utils/i18n.js';
import {
  listMedicines,
  listTodayLogs,
  isMedicineActiveToday,
  isMissed,
  isUpcoming,
  isLowStock,
  isOutOfStock,
} from '../services/medicinesService.js';
import { getProfile } from '../services/healthService.js';
import { listContacts } from '../services/contactsService.js';
import { listUpcoming as listUpcomingAppts, formatDateTime, timeUntil as apptTimeUntil } from '../services/appointmentsService.js';
import { getTodayLog } from '../services/waterService.js';
import { getPublicProfile } from '../services/publicHealthService.js';
import { getSettings } from '../utils/settings.js';

const QUICK_ACTIONS = [
  { route: '/sos', label: '', icon: 'sos' },
  { route: '/medicines', label: '', icon: 'pill' },
  { route: '/qr', label: '', icon: 'qr' },
  { route: '/contacts', label: '', icon: 'users' },
  { route: '/ai-reader', label: '', icon: 'ai' },
  { route: '/appointments', label: '', icon: 'calendar' },
];

function quickActions() {
  return [
    { route: '/sos', label: t('nav.sos'), icon: 'sos' },
    { route: '/medicines', label: t('nav.medicines'), icon: 'pill' },
    { route: '/qr', label: t('nav.qrCard'), icon: 'qr' },
    { route: '/contacts', label: t('nav.trustedContacts'), icon: 'users' },
    { route: '/ai-reader', label: t('nav.aiReader'), icon: 'ai' },
    { route: '/appointments', label: t('nav.appointments'), icon: 'calendar' },
  ];
}

export async function dashboardPage() {
  const root = h('div', { class: 'stack-lg' });
  root.append(spinner());

  try {
    const [medicines, todayLogs, healthProfile, contacts, appts, waterLog, publicProfile] = await Promise.all([
      listMedicines(),
      listTodayLogs(),
      getProfile(),
      listContacts(),
      listUpcomingAppts(5),
      getTodayLog(),
      getPublicProfile().catch(() => null),
    ]);

    const takenIds = new Set(todayLogs.filter((l) => l.status === 'taken').map((l) => l.medicine_id));
    const activeMeds = medicines.filter((m) => isMedicineActiveToday(m));
    const upcomingMeds = activeMeds
      .filter((m) => isUpcoming(m, takenIds.has(m.id)))
      .sort((a, b) => (a.reminder_time || '').localeCompare(b.reminder_time || ''));
    const missedMeds = activeMeds.filter((m) => isMissed(m, takenIds.has(m.id)));
    const takenCount = activeMeds.filter((m) => takenIds.has(m.id)).length;
    const totalCount = activeMeds.length;
    const progressPct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;
    const lowStockMeds = medicines.filter((m) => isLowStock(m) || isOutOfStock(m));
    const nextMed = upcomingMeds[0] || null;
    const nextAppt = appts[0] || null;
    const waterGlasses = waterLog?.glasses || 0;
    const waterTarget = getSettings().waterTarget || 8;

    clear(root);
    renderDashboard(root, {
      activeMeds, upcomingMeds, missedMeds, takenCount, totalCount, progressPct, takenIds,
      healthProfile, contacts, nextMed, nextAppt, lowStockMeds, waterGlasses, waterTarget, publicProfile,
    });
  } catch (err) {
    clear(root);
    root.append(h('div', { class: 'card', style: { borderColor: 'var(--color-danger-500)' } },
      h('h3', { style: { color: 'var(--color-danger-600)' } }, t('toast.loadFailed')),
      h('p', { class: 'text-muted' }, err.message || ''),
      h('button', { class: 'btn btn-primary', style: { marginTop: 'var(--space-4)' }, onclick: () => navigate('/dashboard') }, t('common.retry'))
    ));
  }

  return dashboardLayout(root);
}

function renderDashboard(root, data) {
  const {
    activeMeds, upcomingMeds, missedMeds, takenCount, totalCount, progressPct, takenIds,
    healthProfile, contacts, nextMed, nextAppt, lowStockMeds, waterGlasses, waterTarget, publicProfile,
  } = data;

  const header = h('div', { class: 'page-header' },
    h('h1', {}, t('dash.greeting')),
    h('p', { class: 'text-muted' }, t('dash.subtitle')),
    createReadButton(() => `${t('dash.welcomePrefix')} ${totalCount} ${t('med.name').toLowerCase()}.`)
  );

  // ── Progress + stats row ──
  const progressWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.progress')),
      h('span', { class: 'badge badge-success' }, `${progressPct}%`)
    ),
    h('div', { style: { marginTop: 'var(--space-3)' } },
      h('div', { style: { height: '24px', borderRadius: 'var(--radius-full)', background: 'var(--color-gray-200)', overflow: 'hidden' } },
        h('div', { style: { height: '100%', width: `${progressPct}%`, background: 'linear-gradient(90deg, var(--color-secondary-500), var(--color-primary-500))', borderRadius: 'var(--radius-full)', transition: 'width 0.6s ease' } })
      ),
      h('p', { class: 'text-muted', style: { marginTop: 'var(--space-3)', fontSize: 'var(--font-size-lg)' } },
        h('strong', {}, `${takenCount}`), ` / ${totalCount} ${t('dash.progressDesc')}`
      )
    )
  );

  // Today's counts widget (Taken / Upcoming / Missed)
  const countsWidget = h('div', { class: 'card widget' },
    h('h3', {}, t('dash.todayMeds')),
    h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 'var(--space-3)', marginTop: 'var(--space-3)' } },
      countTile('✔', takenCount, t('common.taken'), 'var(--color-secondary-500)'),
      countTile('⏰', upcomingMeds.length, t('common.upcoming'), 'var(--color-primary-600)'),
      countTile('❌', missedMeds.length, t('common.missed'), 'var(--color-danger-500)'),
    )
  );

  // Next medicine widget
  const nextMedWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.nextMedicine')),
      h('a', { href: '#/medicines', onclick: (e) => { e.preventDefault(); navigate('/medicines'); } }, t('common.viewAll'))
    ),
    nextMed
      ? h('div', { class: 'list-item' },
          h('div', { class: 'feature-icon-wrap', style: { width: '40px', height: '40px', marginBottom: '0' } }, icon('pill')),
          h('div', { class: 'grow' },
            h('div', { style: { fontWeight: '700' } }, nextMed.name),
            h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } },
              formatTime(nextMed.reminder_time), ' · ', timeFromNow(nextMed.reminder_time ? `${nextMed.reminder_time}` : new Date()))
          )
        )
      : emptyState({ icon: '⏰', title: t('dash.noUpcoming') })
  );

  // Upcoming appointments widget
  const apptWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.appointments')),
      h('a', { href: '#/appointments', onclick: (e) => { e.preventDefault(); navigate('/appointments'); } }, t('common.viewAll'))
    ),
    nextAppt
      ? h('div', { class: 'list-item' },
          h('div', { class: 'feature-icon-wrap', style: { width: '40px', height: '40px', marginBottom: '0' } }, icon('calendar')),
          h('div', { class: 'grow' },
            h('div', { style: { fontWeight: '700' } }, nextAppt.title),
            h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } },
              formatDateTime(nextAppt.date_time), ' · ', apptTimeUntil(nextAppt))
          )
        )
      : emptyState({ icon: '📅', title: t('dash.noAppointments') })
  );

  // Trusted contacts count widget
  const contactsWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.contactsCount')),
      h('a', { href: '#/contacts', onclick: (e) => { e.preventDefault(); navigate('/contacts'); } }, t('common.viewAll'))
    ),
    contacts.length > 0
      ? h('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-3)' } },
          h('div', { class: 'feature-icon-wrap', style: { width: '48px', height: '48px', marginBottom: '0' } }, icon('users')),
          h('div', {},
            h('div', { style: { fontSize: 'var(--font-size-2xl)', fontWeight: '700', color: 'var(--color-primary-700)' } }, contacts.length),
            h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, contacts[0]?.name || '')
          )
        )
      : emptyState({ icon: '👥', title: t('contacts.noContacts'), message: t('contacts.noContactsMsg') })
  );

  // Water reminder widget
  const waterPct = Math.min(100, Math.round((waterGlasses / waterTarget) * 100));
  const waterWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.water')),
      h('a', { href: '#/water', onclick: (e) => { e.preventDefault(); navigate('/water'); } }, t('common.open'))
    ),
    h('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-4)' } },
      h('div', { style: { fontSize: 'var(--font-size-2xl)', fontWeight: '700', color: 'var(--color-accent-600)' } }, `${waterGlasses}/${waterTarget}`),
      h('div', { class: 'grow' },
        h('div', { style: { height: '12px', borderRadius: '6px', background: 'var(--color-gray-200)', overflow: 'hidden' } },
          h('div', { style: { height: '100%', width: `${waterPct}%`, background: 'var(--color-accent-500)', borderRadius: '6px', transition: 'width 0.5s ease' } })
        ),
        h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)', marginTop: 'var(--space-2)' } }, t('dash.waterGlasses'))
      )
    ),
    h('button', { class: 'btn btn-outline btn-block', onclick: () => navigate('/water') }, icon('plus'), ' ', t('dash.addWater'))
  );

  // Health profile completion widget
  const profilePct = calcProfileCompletion(healthProfile);
  const healthWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.healthSummary')),
      h('a', { href: '#/health', onclick: (e) => { e.preventDefault(); navigate('/health'); } }, healthProfile ? t('common.edit') : t('common.create'))
    ),
    healthProfile
      ? h('div', { class: 'stack' },
          h('div', {},
            h('div', { class: 'row-between', style: { marginBottom: 'var(--space-2)' } },
              h('span', { class: 'text-muted' }, t('dash.profileCompletion')),
              h('span', { class: profilePct === 100 ? 'badge badge-success' : 'badge badge-warning' }, `${profilePct}%`)
            ),
            h('div', { style: { height: '8px', borderRadius: '4px', background: 'var(--color-gray-200)', overflow: 'hidden' } },
              h('div', { style: { height: '100%', width: `${profilePct}%`, background: profilePct === 100 ? 'var(--color-secondary-500)' : 'var(--color-primary-600)', transition: 'width 0.5s ease' } })
            )
          ),
          h('div', { class: 'row-between' },
            h('span', { class: 'text-muted' }, t('dash.bloodGroup')),
            h('span', { class: 'badge badge-primary', style: { fontSize: 'var(--font-size-lg)' } }, healthProfile.blood_group || '—')
          ),
          h('div', { class: 'row-between' },
            h('span', { class: 'text-muted' }, t('dash.emergencyContact')),
            healthProfile.emergency_contact_name
              ? h('span', { style: { fontWeight: '700', textAlign: 'right' } },
                  healthProfile.emergency_contact_name,
                  healthProfile.emergency_contact_phone ? ` · ${healthProfile.emergency_contact_phone}` : '')
              : h('span', { class: 'badge badge-warning' }, t('common.notSet'))
          ),
          h('div', { class: 'row-between' },
            h('span', { class: 'text-muted' }, t('dash.lastUpdated')),
            h('span', { class: 'text-muted' }, formatDate(healthProfile.updated_at))
          )
        )
      : emptyState({ icon: '❤️', title: t('dash.noMedsToday'), message: t('dash.qrCreateMsg'), action: h('button', { class: 'btn btn-primary', onclick: () => navigate('/health') }, t('dash.createProfile')) })
  );

  // QR health card widget
  const qrWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.qrCard')),
      h('a', { href: '#/qr', onclick: (e) => { e.preventDefault(); navigate('/qr'); } }, t('common.open'))
    ),
    publicProfile
      ? h('div', { class: 'stack' },
          h('div', { class: 'row-between' },
            h('span', { class: 'text-muted' }, t('common.completed')),
            h('span', { class: 'badge badge-success' }, t('dash.qrAvailable'))
          ),
          h('p', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, t('dash.qrReady')),
          h('button', { class: 'btn btn-primary btn-block', onclick: () => navigate('/qr') }, icon('qr'), ' ', t('dash.qrViewCard'))
        )
      : h('div', { class: 'stack' },
          h('div', { class: 'row-between' },
            h('span', { class: 'text-muted' }, t('common.completed')),
            h('span', { class: 'badge badge-warning' }, t('dash.qrNotAvail'))
          ),
          h('p', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, t('dash.qrCreateMsg')),
          h('button', { class: 'btn btn-outline btn-block', onclick: () => navigate('/health') }, t('dash.createProfile'))
        )
  );

  // SOS widget
  const sos = h('div', { class: 'card widget' },
    h('h3', {}, t('dash.sos')),
    h('p', { class: 'text-muted' }, t('dash.sosBody')),
    h('button', { class: 'sos-button', onclick: () => navigate('/sos') }, icon('sos'), ' SOS')
  );

  // Low stock widget
  const lowStockWidget = h('div', { class: 'card widget' },
    h('div', { class: 'widget-header' },
      h('h3', {}, t('dash.lowStock')),
      lowStockMeds.length > 0 ? h('span', { class: 'badge badge-warning' }, lowStockMeds.length) : null
    ),
    lowStockMeds.length === 0
      ? emptyState({ icon: '✅', title: t('dash.noLowStock') })
      : h('div', { class: 'list' }, ...lowStockMeds.slice(0, 4).map((med) =>
          h('div', { class: 'list-item' },
            h('div', { class: 'feature-icon-wrap', style: { width: '40px', height: '40px', marginBottom: '0', background: 'var(--color-warning-500)' } }, icon('pill')),
            h('div', { class: 'grow' },
              h('div', { style: { fontWeight: '700' } }, med.name),
              h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, `${med.stock_quantity ?? 0} ${t('med.dosesLeft')}`)
            )
          )
        ))
  );

  // Quick actions
  const quick = h('div', { class: 'card widget' },
    h('h3', {}, t('dash.quickActions')),
    h('div', { class: 'grid grid-2' }, ...quickActions().map((a) =>
      h('button', { class: 'btn btn-ghost card card-hover quick-action', onclick: () => navigate(a.route) },
        h('div', { class: 'quick-action-icon' }, icon(a.icon)), h('div', { class: 'quick-action-label' }, a.label))
    ))
  );

  root.append(header);
  root.append(h('div', { class: 'widget-grid' }, progressWidget, countsWidget));
  root.append(h('div', { class: 'widget-grid' }, nextMedWidget, apptWidget));
  root.append(h('div', { class: 'widget-grid' }, contactsWidget, waterWidget));
  root.append(h('div', { class: 'widget-grid' }, healthWidget, qrWidget));
  root.append(h('div', { class: 'widget-grid' }, sos, lowStockWidget));
  root.append(quick);
}

function countTile(emoji, count, label, color) {
  return h('div', { style: { textAlign: 'center', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', background: 'var(--bg-subtle)' } },
    h('div', { style: { fontSize: 'var(--font-size-xl)' } }, emoji),
    h('div', { style: { fontSize: 'var(--font-size-2xl)', fontWeight: '700', color } }, count),
    h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, label)
  );
}

function calcProfileCompletion(profile) {
  if (!profile) return 0;
  const fields = [
    'full_name', 'date_of_birth', 'blood_group',
    'allergies', 'medical_conditions',
    'emergency_contact_name', 'emergency_contact_phone',
  ];
  const filled = fields.filter((f) => {
    const v = profile[f];
    if (v == null || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    return true;
  }).length;
  return Math.round((filled / fields.length) * 100);
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}
