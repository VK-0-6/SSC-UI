// components/sidebar.js — dashboard sidebar navigation.

import { h, icon } from '../utils/dom.js';
import { navigate, currentRoute } from '../router.js';
import { t, onLanguageChange } from '../utils/i18n.js';

const SECTIONS = () => [
  {
    title: t('section.health'),
    links: [
      { route: '/dashboard', label: t('nav.dashboard'), icon: 'home' },
      { route: '/medicines', label: t('nav.medicines'), icon: 'pill' },
      { route: '/medicines/history', label: t('nav.reminderHistory'), icon: 'clock' },
      { route: '/health', label: t('nav.healthProfile'), icon: 'heart' },
      { route: '/qr', label: t('nav.qrCard'), icon: 'qr' },
      { route: '/appointments', label: t('nav.appointments'), icon: 'calendar' },
      { route: '/water', label: t('nav.waterReminder'), icon: 'droplet' },
    ],
  },
  {
    title: t('section.tools'),
    links: [
      { route: '/ai-reader', label: t('nav.aiReader'), icon: 'ai' },
      { route: '/sos', label: t('nav.sos'), icon: 'sos' },
      { route: '/contacts', label: t('nav.trustedContacts'), icon: 'users' },
    ],
  },
  {
    title: t('section.account'),
    links: [
      { route: '/settings', label: t('nav.settings'), icon: 'settings' },
      { route: '/about', label: t('nav.about'), icon: 'info' },
      { route: '/contact', label: t('nav.contact'), icon: 'mail' },
    ],
  },
];

export function renderSidebar() {
  const nav = h('nav', { 'aria-label': 'Dashboard' });
  for (const section of SECTIONS()) {
    nav.append(h('div', { class: 'sidebar-section-title' }, section.title));
    for (const link of section.links) {
      nav.append(h('a', {
        class: `sidebar-link ${currentRoute() === link.route ? 'active' : ''}`,
        href: `#${link.route}`,
        onclick: (e) => { e.preventDefault(); navigate(link.route); },
      }, icon(link.icon), h('span', {}, link.label)));
    }
  }
  return h('aside', { class: 'sidebar' }, nav);
}
