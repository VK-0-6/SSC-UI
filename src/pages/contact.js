// pages/contact.js — Contact page.

import { h, icon } from '../utils/dom.js';
import { pageLayout } from '../components/pageLayout.js';
import { field } from '../components/formField.js';
import toast from '../components/toast.js';
import { t } from '../utils/i18n.js';

export function contactPage() {
  const content = h('div', { class: 'stack-lg' },
    h('div', { class: 'page-header' },
      h('h1', {}, t('contact.title')),
      h('p', { class: 'text-muted' }, t('contact.subtitle'))
    ),
    h('div', { class: 'card', style: { maxWidth: '560px' } },
      h('form', { class: 'stack', onsubmit: (e) => {
        e.preventDefault();
        toast.success(t('contact.sent'), t('contact.sentBody'));
        e.target.reset();
      } },
        field({ label: t('contact.yourName'), name: 'name', placeholder: t('contact.yourName'), required: true }).group,
        field({ label: t('contact.email'), name: 'email', type: 'email', placeholder: 'you@example.com', required: true }).group,
        field({ label: t('contact.message'), name: 'message', type: 'textarea', placeholder: t('contact.subtitle'), required: true }).group,
        h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit' }, t('contact.send'))
      )
    ),
    h('div', { class: 'card' },
      h('h3', {}, t('contact.other')),
      h('ul', { class: 'list' },
        h('li', { class: 'list-item' }, icon('mail'), h('span', {}, 'support@seniorcareconnect.app')),
        h('li', { class: 'list-item' }, icon('info'), h('span', {}, t('contact.supportHours')))
      )
    )
  );
  return pageLayout(content);
}
