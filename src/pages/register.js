// pages/register.js — sign up with email/password.

import { h } from '../utils/dom.js';
import { pageLayout } from '../components/pageLayout.js';
import { field } from '../components/formField.js';
import { spinner } from '../components/spinner.js';
import toast from '../components/toast.js';
import { signUp } from '../services/authService.js';
import { navigate } from '../router.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { t } from '../utils/i18n.js';

export function registerPage() {
  const card = h('div', { class: 'card auth-card' });
  card.append(h('h1', { class: 'auth-title' }, t('auth.createTitle')));
  card.append(h('p', { class: 'auth-subtitle' }, t('auth.createSub')));

  if (!isSupabaseConfigured) {
    card.append(h('div', { class: 'badge badge-warning', style: { marginBottom: 'var(--space-4)' } },
      t('toast.notConfigured')
    ));
  }

  const form = h('form', { class: 'stack' });
  const email = field({ label: t('auth.email'), name: 'email', type: 'email', placeholder: 'you@example.com', required: true });
  const password = field({ label: t('auth.password'), name: 'password', type: 'password', placeholder: '••••••', required: true, hint: '6+' });
  const confirm = field({ label: t('auth.confirm'), name: 'confirm', type: 'password', placeholder: '••••••', required: true });
  form.append(email.group, password.group, confirm.group);

  const submit = h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit' }, t('auth.createAccount'));
  form.append(submit);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isSupabaseConfigured) { toast.error(t('toast.notConfigured'), t('toast.notConfiguredBody')); return; }
    if (password.control.value !== confirm.control.value) {
      toast.error(t('auth.confirm'), t('auth.confirm'));
      return;
    }
    submit.disabled = true;
    submit.replaceChildren(spinner(false));
    try {
      await signUp({ email: email.control.value.trim(), password: password.control.value });
      toast.success(t('auth.created'), t('auth.signedIn'));
      navigate('/dashboard');
    } catch (err) {
      toast.error(t('auth.createAccount'), err.message);
      submit.disabled = false;
      submit.textContent = t('auth.createAccount');
    }
  });

  card.append(form);
  card.append(h('p', { class: 'auth-alt' },
    t('auth.haveAccount'), ' ',
    h('a', { href: '#/login', onclick: (e) => { e.preventDefault(); navigate('/login'); } }, t('auth.signIn'))
  ));

  return pageLayout(h('div', { class: 'auth-wrap' }, card));
}
