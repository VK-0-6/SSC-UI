// pages/login.js — sign in with email/password.

import { h } from '../utils/dom.js';
import { pageLayout } from '../components/pageLayout.js';
import { field } from '../components/formField.js';
import { spinner } from '../components/spinner.js';
import toast from '../components/toast.js';
import { signIn } from '../services/authService.js';
import { navigate } from '../router.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { t } from '../utils/i18n.js';

export function loginPage() {
  const card = h('div', { class: 'card auth-card' });
  card.append(h('h1', { class: 'auth-title' }, t('auth.welcome')));
  card.append(h('p', { class: 'auth-subtitle' }, t('auth.welcomeSub')));

  if (!isSupabaseConfigured) {
    card.append(h('div', { class: 'badge badge-warning', style: { marginBottom: 'var(--space-4)' } },
      t('toast.notConfigured')
    ));
  }

  const form = h('form', { class: 'stack' });
  const email = field({ label: t('auth.email'), name: 'email', type: 'email', placeholder: 'you@example.com', required: true });
  const password = field({ label: t('auth.password'), name: 'password', type: 'password', placeholder: '••••••', required: true });
  form.append(email.group, password.group);

  const submit = h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit' }, t('auth.signIn'));
  form.append(submit);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isSupabaseConfigured) { toast.error(t('toast.notConfigured'), t('toast.notConfiguredBody')); return; }
    submit.disabled = true;
    submit.replaceChildren(spinner(false));
    try {
      await signIn({ email: email.control.value.trim(), password: password.control.value });
      toast.success(t('auth.signedIn'), t('auth.welcome'));
      navigate('/dashboard');
    } catch (err) {
      toast.error(t('auth.signIn'), err.message);
      submit.disabled = false;
      submit.textContent = t('auth.signIn');
    }
  });

  card.append(form);
  card.append(h('p', { class: 'auth-alt' },
    t('auth.newHere'), ' ',
    h('a', { href: '#/register', onclick: (e) => { e.preventDefault(); navigate('/register'); } }, t('auth.createAccount'))
  ));

  return pageLayout(h('div', { class: 'auth-wrap' }, card));
}
