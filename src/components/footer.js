// components/footer.js — site footer.

import { h } from '../utils/dom.js';
import { navigate } from '../router.js';
import { t } from '../utils/i18n.js';

export function renderFooter() {
  const links = [
    { route: '/about', label: t('nav.about') },
    { route: '/contact', label: t('nav.contact') },
    { route: '/settings', label: t('nav.settings') },
  ];
  const linksEl = h('div', { class: 'footer-links' });
  for (const l of links) {
    linksEl.append(h('a', { href: `#${l.route}`, onclick: (e) => { e.preventDefault(); navigate(l.route); } }, l.label));
  }
  return h('footer', { class: 'footer' },
    h('div', { class: 'container footer-inner' },
      h('div', { class: 'footer-copy' }, '© ', new Date().getFullYear(), ' ', t('app.name')),
      linksEl
    )
  );
}
