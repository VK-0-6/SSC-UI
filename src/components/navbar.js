// components/navbar.js — top navigation bar.
// Renders different links depending on auth state.

import { h, icon } from '../utils/dom.js';
import { navigate, currentRoute } from '../router.js';
import { getCachedUser } from '../services/authService.js';
import { t } from '../utils/i18n.js';

export function renderNavbar() {
  const user = getCachedUser();
  const publicLinks = [
    { route: '/', label: t('nav.home') },
    { route: '/about', label: t('nav.about') },
    { route: '/contact', label: t('nav.contact') },
  ];

  const links = user
    ? [{ route: '/dashboard', label: t('nav.dashboard') }, ...publicLinks.slice(1)]
    : publicLinks;

  const linksEl = h('nav', { class: 'navbar-links', 'aria-label': 'Main' });
  for (const link of links) {
    linksEl.append(h('a', {
      class: `navbar-link ${currentRoute() === link.route ? 'active' : ''}`,
      href: `#${link.route}`,
      onclick: (e) => { e.preventDefault(); navigate(link.route); },
    }, link.label));
  }
  if (!user) {
    linksEl.append(h('a', {
      class: 'navbar-link',
      href: '#/login',
      onclick: (e) => { e.preventDefault(); navigate('/login'); },
    }, t('nav.signIn')));
    linksEl.append(h('a', {
      class: 'navbar-link btn btn-primary',
      href: '#/register',
      onclick: (e) => { e.preventDefault(); navigate('/register'); },
    }, t('nav.getStarted')));
  } else {
    linksEl.append(h('a', {
      class: 'navbar-link btn btn-outline',
      href: '#/settings',
      onclick: (e) => { e.preventDefault(); navigate('/settings'); },
    }, icon('settings'), ' ', t('nav.settings')));
  }

  const brand = h('a', { class: 'navbar-brand', href: '#/', onclick: (e) => { e.preventDefault(); navigate('/'); } },
    h('img', { class: 'navbar-brand-icon', src: '/favicon.svg', alt: '' }),
    h('span', {}, t('app.name'))
  );

  const toggle = h('button', {
    class: 'btn btn-ghost btn-icon navbar-toggle',
    'aria-label': 'Toggle menu',
    'aria-expanded': 'false',
    onclick: (e) => {
      const open = linksEl.classList.toggle('open');
      e.currentTarget.setAttribute('aria-expanded', String(open));
    },
  }, icon('menu'));

  return h('header', { class: 'navbar' },
    h('div', { class: 'container navbar-inner' }, brand, toggle, linksEl)
  );
}
