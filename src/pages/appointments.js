// pages/appointments.js — Appointments module.
// Track doctor visits, hospital, blood tests, vaccinations, and custom reminders.

import { h, icon, clear } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { createReadButton } from '../services/voiceService.js';
import { field, getFormData } from '../components/formField.js';
import { openModal, confirmDialog } from '../components/modal.js';
import { emptyState } from '../components/emptyState.js';
import { spinner } from '../components/spinner.js';
import toast from '../components/toast.js';
import { navigate } from '../router.js';
import { t } from '../utils/i18n.js';
import {
  listAppointments,
  createAppointment,
  updateAppointment,
  deleteAppointment,
  markCompleted,
  formatDateTime,
  isUpcoming,
  timeUntil,
} from '../services/appointmentsService.js';

function typeOptions() {
  return [
    { value: 'doctor', label: t('appt.typeDoctor') },
    { value: 'hospital', label: t('appt.typeHospital') },
    { value: 'blood_test', label: t('appt.typeBloodTest') },
    { value: 'vaccination', label: t('appt.typeVaccination') },
    { value: 'custom', label: t('appt.typeCustom') },
  ];
}

function typeBadgeClass(type) {
  return `appt-type-badge appt-type-${type || 'custom'}`;
}

function typeLabel(type) {
  const opt = typeOptions().find((o) => o.value === type);
  return opt ? opt.label : t('appt.typeCustom');
}

let viewState = { filter: 'upcoming' };

export async function appointmentsPage() {
  const root = h('div', { class: 'stack-lg' });
  root.append(spinner());

  try {
    await loadAndRender(root);
  } catch (err) {
    renderError(root, err);
  }

  return dashboardLayout(root);
}

async function loadAndRender(root) {
  const appointments = await listAppointments();
  clear(root);
  renderHeader(root);
  renderToolbar(root);

  const listContainer = h('div', { id: 'appt-list' });
  root.append(listContainer);
  renderList(listContainer, appointments);
}

function renderHeader(root) {
  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-between' },
      h('div', {},
        h('div', { class: 'row-center' },
          h('div', { class: 'widget-icon' }, icon('calendar')),
          h('h1', {}, t('appt.title'))
        ),
        h('p', { class: 'text-muted' }, t('appt.subtitle'))
      ),
      h('button', { class: 'btn btn-primary btn-lg', onclick: () => openForm(root) },
        icon('plus'), ' ', t('appt.add'))
    ),
    createReadButton(() => t('appt.subtitle'))
  );
  root.append(header);
}

function renderToolbar(root) {
  const filterBar = h('div', { class: 'row' });
  const filters = [
    { value: 'upcoming', label: t('common.upcoming') },
    { value: 'all', label: t('common.all') },
    { value: 'completed', label: t('common.completed') },
  ];
  for (const f of filters) {
    filterBar.append(h('button', {
      class: `btn btn-sm ${viewState.filter === f.value ? 'btn-primary' : 'btn-outline'}`,
      onclick: () => { viewState.filter = f.value; reload(root); },
    }, f.label));
  }
  root.append(h('div', { class: 'card' }, filterBar));
}

function reload(root) {
  const listEl = root.querySelector('#appt-list');
  if (!listEl) return;
  listEl.replaceChildren(spinner());
  listAppointments().then((appts) => {
    clear(listEl);
    renderList(listEl, appts);
  }).catch((err) => {
    clear(listEl);
    listEl.append(renderErrorCard(err));
  });
}

function renderList(container, appointments) {
  let filtered = appointments;
  if (viewState.filter === 'upcoming') {
    filtered = appointments.filter((a) => a.status === 'upcoming');
  } else if (viewState.filter === 'completed') {
    filtered = appointments.filter((a) => a.status === 'completed');
  }

  if (filtered.length === 0) {
    container.append(emptyState({
      icon: '📅',
      title: t('appt.noAppts'),
      message: t('appt.noApptsMsg'),
      action: h('button', { class: 'btn btn-primary btn-lg', onclick: () => {
        const root = container.closest('.stack-lg');
        openForm(root);
      } }, icon('plus'), ' ', t('appt.add')),
    }));
    return;
  }

  const list = h('div', { class: 'list' });
  for (const appt of filtered) {
    list.append(renderApptCard(appt, container));
  }
  container.append(list);
}

function renderApptCard(appt, container) {
  const isStillUpcoming = appt.status === 'upcoming';
  const upcoming = isUpcoming(appt) && isStillUpcoming;
  const statusBadge = appt.status === 'completed'
    ? h('span', { class: 'badge badge-success' }, t('common.completed'))
    : appt.status === 'cancelled'
      ? h('span', { class: 'badge' }, t('common.cancel'))
      : upcoming
        ? h('span', { class: 'badge badge-warning' }, timeUntil(appt))
        : h('span', { class: 'badge' }, t('common.scheduled'));

  const card = h('div', { class: 'card card-hover', style: { display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' } },
    h('div', { class: 'row-between' },
      h('div', { class: 'row-center' },
        h('div', { class: 'feature-icon-wrap', style: { width: '48px', height: '48px', marginBottom: '0' } }, icon('calendar')),
        h('div', {},
          h('h3', { style: { marginBottom: '0' } }, appt.title),
          h('div', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, formatDateTime(appt.date_time))
        )
      ),
      statusBadge
    ),
    h('div', { class: 'row', style: { fontSize: 'var(--font-size-sm)', flexWrap: 'wrap', gap: 'var(--space-2)' } },
      h('span', { class: typeBadgeClass(appt.type) }, typeLabel(appt.type)),
      appt.doctor ? h('span', { class: 'text-muted' }, `${t('appt.doctor')}: ${appt.doctor}`) : null,
      appt.location ? h('span', { class: 'text-muted' }, `${t('appt.location')}: ${appt.location}`) : null,
    ),
    appt.notes ? h('p', { class: 'text-muted', style: { fontSize: 'var(--font-size-sm)' } }, appt.notes) : null,
    h('div', { class: 'row', style: { marginTop: 'var(--space-2)' } },
      isStillUpcoming
        ? h('button', {
            class: 'btn btn-secondary',
            onclick: async () => {
              try {
                await markCompleted(appt.id);
                toast.success(t('common.completed'), `${appt.title} ✓`);
                reload(container.closest('.stack-lg'));
              } catch (err) { toast.error(t('toast.saveFailed'), err.message); }
            },
          }, icon('check'), ' ', t('appt.markComplete'))
        : null,
      h('button', { class: 'btn btn-outline', onclick: () => openForm(container.closest('.stack-lg'), appt) }, t('common.edit')),
      h('button', { class: 'btn btn-ghost', style: { color: 'var(--color-danger-600)' }, onclick: async () => {
        const ok = await confirmDialog({ title: t('appt.deleteTitle'), message: `"${appt.title}"?`, confirmLabel: t('common.delete'), danger: true });
        if (!ok) return;
        try {
          await deleteAppointment(appt.id);
          toast.success(t('appt.deleted'), `${appt.title} ✓`);
          reload(container.closest('.stack-lg'));
        } catch (err) { toast.error(t('toast.deleteFailed'), err.message); }
      } }, t('common.delete'))
    )
  );
  return card;
}

function openForm(root, appt = null) {
  const isEdit = !!appt;
  const form = h('form', { class: 'stack' });

  const title = field({ label: t('appt.titleField'), name: 'title', value: appt?.title || '', placeholder: t('appt.titleField'), required: true });
  const type = field({ label: t('appt.type'), name: 'type', type: 'select', value: appt?.type || 'doctor', options: typeOptions(), required: true });
  const doctor = field({ label: t('appt.doctor'), name: 'doctor', value: appt?.doctor || '', placeholder: 'Dr. Sharma' });
  const location = field({ label: t('appt.location'), name: 'location', value: appt?.location || '', placeholder: t('appt.location') });

  // Date-time field: use datetime-local for a native picker.
  let dtValue = '';
  if (appt?.date_time) {
    const d = new Date(appt.date_time);
    const off = d.getTimezoneOffset();
    const local = new Date(d.getTime() - off * 60000);
    dtValue = local.toISOString().slice(0, 16);
  }
  const dateTimeGroup = h('div', { class: 'form-group' });
  dateTimeGroup.append(h('label', { class: 'form-label', for: 'date_time' }, `${t('appt.dateTime')} *`));
  const dtInput = h('input', { class: 'input', id: 'date_time', name: 'date_time', type: 'datetime-local', value: dtValue, required: true });
  dateTimeGroup.append(dtInput);

  const reminder = field({ label: t('appt.reminder'), name: 'reminder_minutes', type: 'select', value: String(appt?.reminder_minutes ?? 30), options: [
    { value: '15', label: `15 ${t('appt.reminderMin')}` },
    { value: '30', label: `30 ${t('appt.reminderMin')}` },
    { value: '60', label: `60 ${t('appt.reminderMin')}` },
    { value: '120', label: `120 ${t('appt.reminderMin')}` },
    { value: '1440', label: `1 day` },
  ] });
  const notes = field({ label: t('appt.notes'), name: 'notes', type: 'textarea', value: appt?.notes || '', placeholder: t('appt.notes'), rows: 3 });

  form.append(title.group, type.group, dateTimeGroup, h('div', { class: 'grid grid-2' }, doctor.group, location.group), reminder.group, notes.group);

  const submitBtn = h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit' },
    isEdit ? t('common.save') : t('appt.add'));
  form.append(submitBtn);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = getFormData(form);
    if (!data.title?.trim() || !data.date_time) {
      toast.error(t('common.required'), t('common.required'));
      return;
    }
    submitBtn.disabled = true;
    submitBtn.replaceChildren(spinner(false));

    const payload = {
      title: data.title.trim(),
      type: data.type,
      doctor: data.doctor?.trim() || null,
      location: data.location?.trim() || null,
      date_time: new Date(data.date_time).toISOString(),
      notes: data.notes?.trim() || null,
      reminder_minutes: parseInt(data.reminder_minutes, 10) || 30,
      // Preserve existing status on edit; new appointments start upcoming.
      status: isEdit ? appt.status : 'upcoming',
    };

    try {
      if (isEdit) {
        await updateAppointment(appt.id, payload);
        toast.success(t('appt.updated'), `${payload.title} ✓`);
      } else {
        await createAppointment(payload);
        toast.success(t('appt.added'), `${payload.title} ✓`);
      }
      modal.close();
      reload(root);
    } catch (err) {
      toast.error(t('toast.saveFailed'), err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = isEdit ? t('common.save') : t('appt.add');
    }
  });

  const modal = openModal({ title: isEdit ? t('common.edit') : t('appt.add'), content: form, actions: [] });
}

function renderError(root, err) {
  clear(root);
  root.append(renderErrorCard(err));
}

function renderErrorCard(err) {
  return h('div', { class: 'card', style: { borderColor: 'var(--color-danger-500)' } },
    h('h3', { style: { color: 'var(--color-danger-600)' } }, t('toast.loadFailed')),
    h('p', { class: 'text-muted' }, err.message || ''),
    h('button', { class: 'btn btn-primary', style: { marginTop: 'var(--space-4)' }, onclick: () => navigate('/appointments') }, t('common.retry'))
  );
}
