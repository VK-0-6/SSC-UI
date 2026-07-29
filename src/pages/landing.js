// pages/landing.js — public landing page.
// Honest, feature-focused marketing page (no fake stats or testimonials).

import { h, icon } from '../utils/dom.js';
import { pageLayout } from '../components/pageLayout.js';
import { navigate } from '../router.js';
import { t } from '../utils/i18n.js';

function FEATURES() {
  return [
    { icon: 'pill', title: t('landing.feat.medicines'), body: t('landing.feat.medicines.body') },
    { icon: 'sos', title: t('landing.feat.sos'), body: t('landing.feat.sos.body') },
    { icon: 'heart', title: t('landing.feat.health'), body: t('landing.feat.health.body') },
    { icon: 'qr', title: t('landing.feat.qr'), body: t('landing.feat.qr.body') },
    { icon: 'ai', title: t('landing.feat.ai'), body: t('landing.feat.ai.body') },
    { icon: 'mic', title: t('landing.feat.voice'), body: t('landing.feat.voice.body') },
    { icon: 'calendar', title: t('landing.feat.appt'), body: t('landing.feat.appt.body') },
    { icon: 'heart', title: t('landing.feat.water'), body: t('landing.feat.water.body') },
  ];
}

const FAQS = [
  { q: 'Is SeniorCare Connect free to use?', a: 'Yes. Creating an account and using the core features — medicine reminders, health profile, and emergency SOS — is free.' },
  { q: 'Do I need to be good with technology?', a: 'No. Every screen is designed for seniors: large fonts, big buttons, clear labels, and voice controls. If you can make a phone call, you can use SeniorCare.' },
  { q: 'Is my health information safe?', a: 'Yes. Your data is encrypted and only visible to you. We never share your information with anyone unless you choose to share your QR health card.' },
  { q: 'Can I use it in Telugu?', a: 'Yes! The entire app supports English and Telugu with instant switching. Voice announcements work in both languages.' },
  { q: 'Will it work on my phone?', a: 'SeniorCare Connect works in any web browser on your phone, tablet, or computer. An Android app is coming soon.' },
];

export function landingPage() {
  const root = h('div', { class: 'landing' });

  // Hero
  const hero = h('section', { class: 'hero' },
    h('div', { class: 'container hero-inner' },
      h('div', { class: 'hero-text' },
        h('span', { class: 'hero-badge' }, h('span', { class: 'dot' }), t('landing.badge')),
        h('h1', { class: 'hero-title' }, t('landing.title')),
        h('p', { class: 'hero-subtitle' }, t('landing.subtitle')),
        h('div', { class: 'hero-actions' },
          h('button', { class: 'btn btn-primary btn-lg', onclick: () => navigate('/register') }, icon('plus'), ' ', t('landing.cta.start')),
          h('button', { class: 'btn btn-outline btn-lg', onclick: () => navigate('/login') }, t('landing.cta.signIn'))
        ),
        h('div', { class: 'hero-trust' },
          h('div', { class: 'avatars' },
            h('div', { class: 'avatar', style: { background: 'var(--color-primary-600)' } }, 'LR'),
            h('div', { class: 'avatar', style: { background: 'var(--color-secondary-600)' } }, 'RK'),
            h('div', { class: 'avatar', style: { background: 'var(--color-accent-500)' } }, 'SD'),
            h('div', { class: 'avatar', style: { background: 'var(--color-warning-500)' } }, '+')
          ),
          h('span', {}, t('landing.trust'))
        )
      ),
      h('div', { class: 'hero-visual' },
        h('div', { class: 'hero-blob b1' }),
        h('div', { class: 'hero-blob b2' }),
        h('div', { class: 'hero-card' },
          h('div', { class: 'ring' },
            h('div', { class: 'ring-inner' },
              h('div', { class: 'num' }, '72%'),
              h('div', { class: 'lbl' }, 'On-time doses')
            )
          ),
          h('div', { class: 'vitals' },
            h('div', { class: 'vital' }, h('div', { class: 'v' }, '120/80'), h('div', { class: 'k' }, 'Blood pressure')),
            h('div', { class: 'vital' }, h('div', { class: 'v' }, '8:00 PM'), h('div', { class: 'k' }, 'Next: BP tablet')),
            h('div', { class: 'vital' }, h('div', { class: 'v' }, 'O+'), h('div', { class: 'k' }, 'Blood group')),
            h('div', { class: 'vital' }, h('div', { class: 'v' }, 'Active'), h('div', { class: 'k' }, 'SOS ready'))
          )
        )
      )
    )
  );

  // Features (honest highlights — no fake numbers)
  const features = h('section', { class: 'section' },
    h('div', { class: 'container' },
      h('div', { class: 'section-head reveal' },
        h('span', { class: 'section-eyebrow' }, t('landing.features.eyebrow')),
        h('h2', { class: 'section-title' }, t('landing.features.title')),
        h('p', { class: 'section-sub' }, t('landing.features.sub'))
      ),
      h('div', { class: 'grid grid-3' }, ...FEATURES().map((f) =>
        h('div', { class: 'feature-card reveal' },
          h('div', { class: 'feature-icon-wrap' }, icon(f.icon)),
          h('h3', {}, f.title),
          h('p', {}, f.body)
        )
      ))
    )
  );

  // How it works (replaces fake testimonials with a simple honest section)
  const howItWorks = h('section', { class: 'section', style: { background: 'var(--bg-subtle)' } },
    h('div', { class: 'container' },
      h('div', { class: 'section-head reveal' },
        h('span', { class: 'section-eyebrow' }, t('landing.how.eyebrow')),
        h('h2', { class: 'section-title' }, t('landing.how.title')),
        h('p', { class: 'section-sub' }, t('landing.how.sub'))
      ),
      h('div', { class: 'grid grid-3' },
        h('div', { class: 'feature-card reveal' },
          h('div', { class: 'feature-icon-wrap' }, '1'),
          h('h3', {}, t('landing.how.step1')),
          h('p', {}, t('landing.how.step1Body'))
        ),
        h('div', { class: 'feature-card reveal' },
          h('div', { class: 'feature-icon-wrap' }, '2'),
          h('h3', {}, t('landing.how.step2')),
          h('p', {}, t('landing.how.step2Body'))
        ),
        h('div', { class: 'feature-card reveal' },
          h('div', { class: 'feature-icon-wrap' }, '3'),
          h('h3', {}, t('landing.how.step3')),
          h('p', {}, t('landing.how.step3Body'))
        )
      )
    )
  );

  // FAQ
  const faq = h('section', { class: 'section' },
    h('div', { class: 'container', style: { maxWidth: '760px' } },
      h('div', { class: 'section-head reveal' },
        h('span', { class: 'section-eyebrow' }, t('landing.faq.eyebrow')),
        h('h2', { class: 'section-title' }, t('landing.faq.title')),
        h('p', { class: 'section-sub' }, t('landing.faq.sub'))
      ),
      h('div', { class: 'reveal' }, ...FAQS.map((f) => {
        const item = h('div', { class: 'faq-item' },
          h('button', { class: 'faq-q', onclick: () => item.classList.toggle('open') },
            f.q,
            h('span', { class: 'chev' }, '⌄')
          ),
          h('div', { class: 'faq-a' }, h('p', {}, f.a))
        );
        return item;
      }))
    )
  );

  // CTA
  const cta = h('section', { class: 'section', style: { paddingTop: '0' } },
    h('div', { class: 'container' },
      h('div', { class: 'cta-band reveal' },
        h('h2', {}, t('landing.ctaBand.title')),
        h('p', {}, t('landing.ctaBand.body')),
        h('button', { class: 'btn btn-secondary btn-lg', onclick: () => navigate('/register') }, icon('plus'), ' ', t('landing.ctaBand.btn'))
      )
    )
  );

  root.append(hero, features, howItWorks, faq, cta);

  // Reveal-on-scroll observer.
  requestAnimationFrame(() => {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      }
    }, { threshold: 0.12 });
    root.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  });

  return pageLayout(root);
}
