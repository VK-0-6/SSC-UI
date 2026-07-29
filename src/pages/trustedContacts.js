// pages/trustedContacts.js — Trusted Contacts page with call/SMS/WhatsApp actions.

import { h, icon } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { createReadButton } from '../services/voiceService.js';
import { spinner } from '../components/spinner.js';
import { emptyState } from '../components/emptyState.js';
import { field } from '../components/formField.js';
import { openModal, confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { listContacts, createContact, updateContact, deleteContact } from '../services/contactsService.js';
import { t } from '../utils/i18n.js';

function normalizePhone(phone) {
  return (phone || '').replace(/\D/g, '');
}

export function trustedContactsPage() {
  const listContainer = h('div', { class: 'stack' });

  async function loadContacts() {
    while (listContainer.firstChild) listContainer.removeChild(listContainer.firstChild);
    listContainer.appendChild(spinner());

    try {
      const contacts = await listContacts();
      while (listContainer.firstChild) listContainer.removeChild(listContainer.firstChild);

      if (!contacts || contacts.length === 0) {
        listContainer.appendChild(
          emptyState({
            title: t('contacts.noContacts'),
            message: t('contacts.noContactsMsg'),
            icon: '👥',
            action: h('button', { class: 'btn btn-primary btn-lg', onclick: () => openContactModal() },
              icon('plus'), ' ', t('contacts.add')),
          })
        );
        return;
      }

      contacts.forEach((contact) => {
        const norm = normalizePhone(contact.phone);
        const enc = encodeURIComponent(`${t('app.name')} — ${t('contacts.title')}`);

        const actionBtns = h('div', { class: 'row', style: { gap: 'var(--space-2)', flexWrap: 'wrap' } });
        if (contact.phone) {
          actionBtns.append(
            h('a', { href: `tel:${contact.phone}`, class: 'btn btn-danger btn-sm', title: t('contacts.call') }, icon('phone'), ' ', t('contacts.call')),
            h('a', { href: `sms:${contact.phone}`, class: 'btn btn-outline btn-sm', title: t('contacts.sms') }, icon('mail'), ' ', t('contacts.sms')),
          );
        }
        if (norm) {
          actionBtns.append(
            h('a', { href: `https://wa.me/${norm}?text=${enc}`, target: '_blank', rel: 'noopener', class: 'btn btn-secondary btn-sm', title: t('contacts.whatsapp') }, icon('whatsapp'), ' ', t('contacts.whatsapp')),
          );
        }

        const contactCard = h('div', { class: 'card' },
          h('div', { class: 'row-between' },
            h('div', { class: 'stack' },
              h('h3', { style: { marginBottom: '0' } }, contact.name),
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' } },
                contact.relationship
                  ? h('span', { class: 'rel-badge' }, icon('users'), ' ', contact.relationship)
                  : null,
              ),
              h('a', {
                href: `tel:${contact.phone}`,
                class: 'row-center',
                style: { gap: 'var(--space-2)', color: 'var(--color-primary-600)', fontWeight: '700', textDecoration: 'none' },
              },
                icon('phone'),
                h('span', {}, contact.phone)
              )
            ),
            h('div', { class: 'row', style: { gap: 'var(--space-2)', alignItems: 'flex-start' } },
              h('button', { class: 'btn btn-outline', title: t('common.edit'), onclick: () => openContactModal(contact) }, t('common.edit')),
              h('button', {
                class: 'btn btn-ghost', style: { color: 'var(--color-danger-600)' }, title: t('common.delete'),
                onclick: async () => {
                  const ok = await confirmDialog({ title: t('contacts.deleteTitle'), message: `"${contact.name}"?`, confirmLabel: t('common.delete'), danger: true });
                  if (!ok) return;
                  try {
                    await deleteContact(contact.id);
                    toast.success(t('contacts.deleted'), `${contact.name} ✓`);
                    loadContacts();
                  } catch (err) { toast.error(t('toast.deleteFailed'), err.message); }
                },
              }, icon('trash'), ' ', t('common.delete'))
            )
          ),
          actionBtns
        );
        listContainer.appendChild(contactCard);
      });
    } catch (error) {
      while (listContainer.firstChild) listContainer.removeChild(listContainer.firstChild);
      listContainer.appendChild(
        h('div', { class: 'card' }, h('p', { class: 'text-muted' }, t('toast.loadFailed')))
      );
    }
  }

  function openContactModal(contact = null) {
    const isEdit = !!contact;

    const nameField = field({ label: t('contacts.name'), name: 'name', placeholder: t('contacts.name'), required: true });
    const relationshipField = field({ label: t('contacts.relationship'), name: 'relationship', placeholder: t('contacts.relationship'), required: true });
    const phoneField = field({ label: t('contacts.phone'), name: 'phone', type: 'tel', placeholder: '+91 98765 43210', required: true });

    if (isEdit) {
      nameField.control.value = contact.name || '';
      relationshipField.control.value = contact.relationship || '';
      phoneField.control.value = contact.phone || '';
    }

    const form = h('form', { class: 'stack' },
      nameField.group, relationshipField.group, phoneField.group
    );

    openModal({
      title: isEdit ? t('contacts.editContact') : t('contacts.addContact'),
      content: form,
      actions: [
        {
          label: isEdit ? t('contacts.updateContact') : t('contacts.saveContact'),
          variant: 'primary',
          onClick: async ({ close }) => {
            const formData = new FormData(form);
            const contactData = {
              name: formData.get('name')?.trim(),
              relationship: formData.get('relationship')?.trim(),
              phone: formData.get('phone')?.trim(),
            };

            if (!contactData.name || !contactData.relationship || !contactData.phone) {
              toast.error(t('common.required'), t('common.required'));
              return;
            }

            try {
              if (isEdit) {
                await updateContact(contact.id, contactData);
                toast.success(t('contacts.updated'), `${contactData.name} ✓`);
              } else {
                await createContact(contactData);
                toast.success(t('contacts.added'), `${contactData.name} ✓`);
              }
              loadContacts();
              close();
            } catch (error) {
              toast.error(t('toast.saveFailed'), isEdit ? '' : '');
            }
          },
        },
      ],
    });
  }

  loadContacts();

  const content = h('div', { class: 'stack-lg' },
    h('div', { class: 'page-header' },
      h('div', {},
        h('div', { class: 'row-center' },
          h('div', { class: 'widget-icon' }, icon('users')),
          h('h1', {}, t('contacts.title'))
        ),
        h('p', { class: 'text-muted' }, t('contacts.subtitle'))
      ),
      h('button', { class: 'btn btn-primary btn-lg', onclick: () => openContactModal() },
        icon('plus'), h('span', {}, ' ', t('contacts.add'))),
      createReadButton(async () => {
        const contacts = await listContacts();
        return `${t('contacts.title')}. ${contacts.length} ${t('nav.trustedContacts').toLowerCase()}.`;
      })
    ),
    listContainer
  );

  return dashboardLayout(content);
}
