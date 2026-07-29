// pages/health.js — Health Profile module.
// View, create, and edit a single health profile per user.
// On save, also syncs the public emergency profile (for QR scanning).

import { h, icon, clear } from '../utils/dom.js';
import { createReadButton } from '../services/voiceService.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { field, getFormData } from '../components/formField.js';
import { openModal } from '../components/modal.js';
import { emptyState } from '../components/emptyState.js';
import { spinner } from '../components/spinner.js';
import toast from '../components/toast.js';
import { navigate } from '../router.js';
import { formatDate } from '../utils/format.js';
import { t } from '../utils/i18n.js';
import {
  getProfile,
  upsertProfile,
  calculateAge,
  parseList,
  listToString,
} from '../services/healthService.js';
import { syncPublicProfile } from '../services/publicHealthService.js';

const GENDER_OPTIONS = () => [
  { value: '', label: '...' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

const BLOOD_GROUP_OPTIONS = () => [
  { value: '', label: '...' },
  { value: 'A+', label: 'A+' },
  { value: 'A-', label: 'A-' },
  { value: 'B+', label: 'B+' },
  { value: 'B-', label: 'B-' },
  { value: 'AB+', label: 'AB+' },
  { value: 'AB-', label: 'AB-' },
  { value: 'O+', label: 'O+' },
  { value: 'O-', label: 'O-' },
];

export async function healthPage() {
  const root = h('div', { class: 'stack-lg' });
  root.append(spinner());

  try {
    const profile = await getProfile();
    clear(root);
    if (profile) {
      renderViewMode(root, profile);
    } else {
      renderEmpty(root);
    }
  } catch (err) {
    clear(root);
    root.append(errorCard(err));
  }

  return dashboardLayout(root);
}

function renderEmpty(root) {
  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-center' },
      h('div', { class: 'widget-icon' }, icon('heart')),
      h('h1', {}, t('health.title'))
    ),
    h('p', { class: 'text-muted' }, t('health.subtitle'))
  );
  root.append(header);

  root.append(emptyState({
    icon: '❤️',
    title: t('health.noProfile'),
    message: t('health.noProfileMsg'),
    action: h('button', { class: 'btn btn-primary btn-lg', onclick: () => openForm(root, null) },
      icon('plus'), ' ', t('health.createProfile')),
  }));
}

function renderViewMode(root, profile) {
  const age = profile.age || calculateAge(profile.date_of_birth);
  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-between' },
      h('div', {},
        h('div', { class: 'row-center' },
          h('div', { class: 'widget-icon' }, icon('heart')),
          h('h1', {}, t('health.title'))
        ),
        h('p', { class: 'text-muted' }, `${t('dash.lastUpdated')} ${formatDate(profile.updated_at)}`)
      ),
      h('button', { class: 'btn btn-primary btn-lg', onclick: () => openForm(root, profile) },
        icon('settings'), ' ', t('health.editProfile'))
    ),
    createReadButton(() => {
      const bg = profile.blood_group || '—';
      const name = profile.full_name ? `${profile.full_name}. ` : '';
      return `${name}${t('dash.bloodGroup')}: ${bg}.`;
    })
  );
  root.append(header);

  root.append(sectionCard(t('health.personal'), [
    row(t('health.fullName'), profile.full_name),
    row(t('health.dob'), profile.date_of_birth ? formatDate(profile.date_of_birth) : null),
    row(t('health.dob').replace('Date of Birth', 'Age'), age != null ? `${age}` : null),
    row(t('health.gender'), profile.gender ? capitalize(profile.gender) : null),
    row(t('health.bloodGroup'), profile.blood_group),
    row(t('health.height'), profile.height),
    row(t('health.weight'), profile.weight),
  ]));

  root.append(sectionCard(t('health.medical'), [
    row(t('health.allergies'), profile.allergies?.length ? profile.allergies.join(', ') : null),
    row(t('health.conditions'), profile.medical_conditions?.length ? profile.medical_conditions.join(', ') : null),
    row(t('health.currentMeds'), profile.current_medications?.length ? profile.current_medications.join(', ') : null),
    row(t('health.disabilities'), profile.disabilities?.length ? profile.disabilities.join(', ') : null),
    row(t('health.notes'), profile.notes),
  ]));

  root.append(sectionCard(t('health.emergency'), [
    row(t('health.ecName'), profile.emergency_contact_name),
    row(t('health.ecRel'), profile.emergency_contact_relationship),
    row(t('health.ecPhone'), profile.emergency_contact_phone),
    row(t('health.docName'), profile.doctor_name),
    row(t('health.docPhone'), profile.doctor_phone),
  ]));

  root.append(sectionCard(t('health.insuranceOptional'), [
    row(t('health.insProvider'), profile.insurance_provider),
    row(t('health.insNumber'), profile.insurance_number),
  ]));
}

function openForm(root, profile) {
  const isEdit = !!profile;
  const form = h('form', { class: 'stack' });

  const fullName = field({ label: t('health.fullName'), name: 'full_name', value: profile?.full_name || '', placeholder: t('health.fullName'), required: true });
  const dob = field({ label: t('health.dob'), name: 'date_of_birth', type: 'date', value: profile?.date_of_birth || '', hint: t('health.dobHint') });
  const gender = field({ label: t('health.gender'), name: 'gender', type: 'select', value: profile?.gender || '', options: GENDER_OPTIONS() });
  const bloodGroup = field({ label: t('health.bloodGroup'), name: 'blood_group', type: 'select', value: profile?.blood_group || '', options: BLOOD_GROUP_OPTIONS(), required: true });
  const height = field({ label: t('health.height'), name: 'height', value: profile?.height || '', placeholder: '168 cm' });
  const weight = field({ label: t('health.weight'), name: 'weight', value: profile?.weight || '', placeholder: '70 kg' });

  const allergies = field({ label: t('health.allergies'), name: 'allergies', value: listToString(profile?.allergies), placeholder: 'Penicillin, Dust' });
  const conditions = field({ label: t('health.conditions'), name: 'medical_conditions', value: listToString(profile?.medical_conditions), placeholder: 'Diabetes' });
  const medications = field({ label: t('health.currentMeds'), name: 'current_medications', value: listToString(profile?.current_medications), placeholder: 'Metformin' });
  const disabilities = field({ label: t('health.disabilities'), name: 'disabilities', value: listToString(profile?.disabilities), placeholder: '—' });
  const notes = field({ label: t('health.notes'), name: 'notes', type: 'textarea', value: profile?.notes || '', placeholder: t('health.notes'), rows: 3 });

  const ecName = field({ label: t('health.ecName'), name: 'emergency_contact_name', value: profile?.emergency_contact_name || '', placeholder: t('health.ecName'), required: true });
  const ecRel = field({ label: t('health.ecRel'), name: 'emergency_contact_relationship', value: profile?.emergency_contact_relationship || '', placeholder: t('health.ecRel') });
  const ecPhone = field({ label: t('health.ecPhone'), name: 'emergency_contact_phone', value: profile?.emergency_contact_phone || '', placeholder: '9876543210', required: true });
  const docName = field({ label: t('health.docName'), name: 'doctor_name', value: profile?.doctor_name || '', placeholder: 'Dr. Sharma' });
  const docPhone = field({ label: t('health.docPhone'), name: 'doctor_phone', value: profile?.doctor_phone || '', placeholder: '9876543210' });

  const insProvider = field({ label: t('health.insProvider'), name: 'insurance_provider', value: profile?.insurance_provider || '', placeholder: t('health.insProvider') });
  const insNumber = field({ label: t('health.insNumber'), name: 'insurance_number', value: profile?.insurance_number || '', placeholder: t('health.insNumber') });

  form.append(
    sectionLabel(t('health.personal')),
    fullName.group,
    h('div', { class: 'grid grid-2' }, dob.group, gender.group),
    h('div', { class: 'grid grid-3' }, bloodGroup.group, height.group, weight.group),

    sectionLabel(t('health.medical')),
    allergies.group, conditions.group, medications.group, disabilities.group, notes.group,

    sectionLabel(t('health.emergency')),
    ecName.group,
    h('div', { class: 'grid grid-2' }, ecRel.group, ecPhone.group),
    h('div', { class: 'grid grid-2' }, docName.group, docPhone.group),

    sectionLabel(t('health.insuranceOptional')),
    h('div', { class: 'grid grid-2' }, insProvider.group, insNumber.group),
  );

  const submitBtn = h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'submit' },
    isEdit ? t('common.save') : t('health.createProfile'));
  form.append(submitBtn);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = getFormData(form);

    const errors = validate(data);
    if (errors.length) {
      toast.error(t('common.required'), errors.join(' · '));
      return;
    }

    submitBtn.disabled = true;
    submitBtn.replaceChildren(spinner(false));

    const payload = {
      full_name: data.full_name.trim(),
      date_of_birth: data.date_of_birth || null,
      age: calculateAge(data.date_of_birth),
      gender: data.gender || null,
      blood_group: data.blood_group,
      height: data.height?.trim() || null,
      weight: data.weight?.trim() || null,
      allergies: parseList(data.allergies),
      medical_conditions: parseList(data.medical_conditions),
      current_medications: parseList(data.current_medications),
      disabilities: parseList(data.disabilities),
      notes: data.notes?.trim() || null,
      emergency_contact_name: data.emergency_contact_name.trim(),
      emergency_contact_relationship: data.emergency_contact_relationship?.trim() || null,
      emergency_contact_phone: data.emergency_contact_phone.trim(),
      doctor_name: data.doctor_name?.trim() || null,
      doctor_phone: data.doctor_phone?.trim() || null,
      insurance_provider: data.insurance_provider?.trim() || null,
      insurance_number: data.insurance_number?.trim() || null,
    };

    try {
      const saved = await upsertProfile(payload);
      // Sync the public emergency profile for QR scanning.
      try { await syncPublicProfile(saved); } catch { /* non-fatal */ }

      toast.success(isEdit ? t('health.updated') : t('health.created'),
        isEdit ? t('health.saved') : t('health.noProfileMsg'));
      modal.close();
      await reload(root);
    } catch (err) {
      toast.error(t('toast.saveFailed'), err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = isEdit ? t('common.save') : t('health.createProfile');
    }
  });

  const modal = openModal({
    title: isEdit ? t('health.editProfile') : t('health.createProfile'),
    content: form,
    actions: [],
  });
}

function validate(data) {
  const errors = [];
  if (!data.full_name?.trim()) errors.push(t('health.fullName'));
  if (!data.blood_group) errors.push(t('health.bloodGroup'));
  if (!data.emergency_contact_name?.trim()) errors.push(t('health.ecName'));
  if (!data.emergency_contact_phone?.trim()) errors.push(t('health.ecPhone'));
  if (data.date_of_birth) {
    const dob = new Date(data.date_of_birth);
    if (isNaN(dob.getTime())) errors.push(t('health.dob'));
    else if (dob > new Date()) errors.push(t('health.dob'));
  }
  return errors;
}

function sectionCard(title, rows) {
  const items = rows.filter((r) => r.value != null && r.value !== '');
  return h('div', { class: 'card' },
    h('h3', { style: { marginBottom: 'var(--space-4)' } }, title),
    items.length === 0
      ? h('p', { class: 'text-muted' }, t('common.notProvided'))
      : h('div', { class: 'stack' }, ...items.map((r) =>
          h('div', { class: 'row-between', style: { paddingBlock: 'var(--space-2)', borderBottom: '1px solid var(--border)' } },
            h('span', { class: 'text-muted' }, r.label),
            h('span', { style: { fontWeight: '700', textAlign: 'right' } }, r.value)
          )
        ))
  );
}

function row(label, value) {
  return { label, value };
}

function sectionLabel(text) {
  return h('div', { style: {
    fontWeight: '700', fontSize: 'var(--font-size-lg)',
    color: 'var(--color-primary-700)',
    marginTop: 'var(--space-2)', marginBottom: 'var(--space-1)',
  } }, text);
}

function errorCard(err) {
  return h('div', { class: 'card', style: { borderColor: 'var(--color-danger-500)' } },
    h('h3', { style: { color: 'var(--color-danger-600)' } }, t('toast.loadFailed')),
    h('p', { class: 'text-muted' }, err.message || ''),
    h('button', { class: 'btn btn-primary', style: { marginTop: 'var(--space-4)' }, onclick: () => navigate('/health') }, t('common.retry'))
  );
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

async function reload(root) {
  clear(root);
  root.append(spinner());
  try {
    const profile = await getProfile();
    clear(root);
    if (profile) renderViewMode(root, profile);
    else renderEmpty(root);
  } catch (err) {
    clear(root);
    root.append(errorCard(err));
  }
}
