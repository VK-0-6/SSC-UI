// pages/about.js — About page.

import { h, icon } from '../utils/dom.js';
import { pageLayout } from '../components/pageLayout.js';
import { t } from '../utils/i18n.js';

export function aboutPage() {
  const content = h('div', { class: 'stack-lg' },
    h('div', { class: 'page-header' },
      h('h1', {}, t('about.title')),
      h('p', { class: 'text-muted' }, t('app.tagline'))
    ),
    h('div', { class: 'card' },
      h('h3', {}, t('about.mission')),
      h('p', { class: 'text-muted' }, t('about.missionBody'))
    ),
    h('div', { class: 'card' },
      h('h3', {}, t('about.included')),
      h('ul', { class: 'list' },
        listItem(t('landing.feat.medicines') + ' — ' + t('landing.feat.medicines.body')),
        listItem(t('landing.feat.sos') + ' — ' + t('landing.feat.sos.body')),
        listItem(t('landing.feat.health') + ' — ' + t('landing.feat.health.body')),
        listItem(t('landing.feat.qr') + ' — ' + t('landing.feat.qr.body')),
        listItem(t('landing.feat.ai') + ' — ' + t('landing.feat.ai.body')),
        listItem(t('landing.feat.voice') + ' — ' + t('landing.feat.voice.body'))
      )
    ),
    h('div', { class: 'card' },
      h('h3', {}, t('about.accessibility')),
      h('p', { class: 'text-muted' }, t('about.accessibilityBody'))
    )
  );
  return pageLayout(content);
}

function listItem(text) {
  return h('li', { class: 'list-item' }, icon('check'), h('span', {}, text));
}
