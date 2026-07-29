// components/toast.js — toast notifications (singleton container).
// Usage: toast.show({ title, body, type: 'success' | 'error' | 'warning' | 'info' });

import { h, icon } from '../utils/dom.js';

let container;

const TYPE_ICONS = {
  success: 'check',
  error: 'warning',
  warning: 'warning',
  info: 'info',
};

function ensureContainer() {
  if (container) return container;
  container = h('div', { class: 'toast-container', 'aria-live': 'polite', 'aria-atomic': 'true' });
  document.body.append(container);
  return container;
}

export function show({ title, body, type = 'info', duration = 4000 }) {
  const node = h('div', { class: `toast toast-${type}`, role: 'status' });
  const iconName = TYPE_ICONS[type] || 'info';
  node.append(h('div', { class: 'toast-icon' }, icon(iconName)));
  const content = h('div', { class: 'toast-content' });
  if (title) content.append(h('div', { class: 'toast-title' }, title));
  if (body) content.append(h('div', { class: 'toast-body' }, body));
  node.append(content);
  ensureContainer().append(node);
  if (duration > 0) {
    setTimeout(() => {
      node.style.opacity = '0';
      node.style.transform = 'translateX(24px)';
      setTimeout(() => node.remove(), 200);
    }, duration);
  }
  return node;
}

export const toast = {
  show,
  success: (title, body) => show({ title, body, type: 'success' }),
  error: (title, body) => show({ title, body, type: 'error', duration: 6000 }),
  warning: (title, body) => show({ title, body, type: 'warning' }),
  info: (title, body) => show({ title, body, type: 'info' }),
};

export default toast;
