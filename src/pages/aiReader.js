// pages/aiReader.js — AI Medicine Reader page.
// Upload or capture an image, run browser-side OCR (Tesseract.js) with image
// pre-processing, analyse the extracted text with rule-based logic, show an
// editable result that the user can correct and save directly into Medicines,
// and read the result aloud.

import { h, icon, clear } from '../utils/dom.js';
import { dashboardLayout } from '../components/pageLayout.js';
import { emptyState } from '../components/emptyState.js';
import { spinner } from '../components/spinner.js';
import { toast } from '../components/toast.js';
import { field, getFormData } from '../components/formField.js';
import { extractText } from '../services/ocrService.js';
import { analyzeText } from '../services/aiReaderService.js';
import { createMedicine } from '../services/medicinesService.js';
import { formatTime } from '../utils/format.js';
import { t } from '../utils/i18n.js';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const LOW_CONFIDENCE_THRESHOLD = 55;

const FOOD_OPTIONS = [
  { value: '', label: 'Anytime' },
  { value: 'before_food', label: 'Before food' },
  { value: 'after_food', label: 'After food' },
  { value: 'with_food', label: 'With food' },
];

export function aiReaderPage() {
  // ── State ──
  let currentFile = null;
  let currentAnalysis = null;
  let lastConfidence = null;
  let resultFontSize = 16;
  let ttsState = 'stopped';

  // ── Hidden file inputs ──
  const galleryInput = h('input', {
    type: 'file', accept: 'image/jpeg,image/png,image/webp',
    style: { display: 'none' },
    onchange: (e) => handleFile(e.target.files[0]),
  });
  const cameraInput = h('input', {
    type: 'file', accept: 'image/*', capture: 'environment',
    style: { display: 'none' },
    onchange: (e) => handleFile(e.target.files[0]),
  });

  const header = h('div', { class: 'page-header' },
    h('div', { class: 'row-center' },
      h('div', { class: 'widget-icon' }, icon('ai')),
      h('h1', {}, t('ai.title')),
    ),
    h('p', { class: 'text-muted' }, t('ai.subtitle'))
  );

  const previewImg = h('img', {
    style: {
      display: 'none', maxWidth: '100%', maxHeight: '320px',
      borderRadius: '8px', marginTop: 'var(--space-4)', objectFit: 'contain',
      border: 'var(--border)',
    },
    alt: 'Selected medicine image',
  });

  const fileNameLabel = h('p', { class: 'text-muted', style: { display: 'none', marginTop: 'var(--space-2)', fontSize: '0.9em' } });

  const clearBtn = h('button', {
    class: 'btn btn-ghost btn-sm',
    style: { display: 'none', marginTop: 'var(--space-2)' },
    onclick: () => clearSelection(),
  }, `✕ ${t('common.close')}`);

  const uploadCard = h('div', { class: 'card' },
    h('h3', {}, t('ai.select')),
    h('p', { class: 'text-muted' }, t('ai.selectHint')),
    h('div', { class: 'row', style: { flexWrap: 'wrap', gap: 'var(--space-3)' } },
      h('button', {
        class: 'btn btn-primary btn-lg',
        style: { flex: '1 1 180px' },
        onclick: () => { galleryInput.value = ''; galleryInput.click(); },
      }, '📁 ', t('ai.upload')),
      h('button', {
        class: 'btn btn-secondary btn-lg',
        style: { flex: '1 1 180px' },
        onclick: () => { cameraInput.value = ''; cameraInput.click(); },
      }, '📷 ', t('ai.camera')),
    ),
    previewImg,
    fileNameLabel,
    clearBtn,
  );

  const analyzeBtn = h('button', {
    class: 'btn btn-primary btn-lg btn-block',
    style: { display: 'none' },
    onclick: () => runAnalysis(),
  }, icon('ai'), ' ', t('ai.analyze'));

  const progressLabel = h('p', {
    class: 'text-muted',
    style: { textAlign: 'center', marginTop: 'var(--space-2)' },
  }, 'Preparing OCR engine…');
  const progressBar = h('div', {
    style: { height: '6px', background: 'var(--color-primary-50)', borderRadius: '3px', overflow: 'hidden', margin: 'var(--space-2) 0' },
  });
  const progressFill = h('div', {
    style: { height: '100%', width: '0%', background: 'var(--color-primary-600)', transition: 'width 0.3s' },
  });
  progressBar.append(progressFill);
  const spinnerSection = h('div', {
    class: 'card',
    style: { display: 'none', textAlign: 'center', padding: 'var(--space-6)' },
  },
    spinner(false),
    progressLabel,
    progressBar,
  );

  const emptySection = emptyState({
    icon: '🔬',
    title: t('ai.noImage'),
    message: t('ai.noImageMsg'),
  });

  const resultsContainer = h('div', { style: { display: 'none' } });

  const root = h('div', { class: 'stack-lg' },
    header,
    galleryInput,
    cameraInput,
    uploadCard,
    analyzeBtn,
    spinnerSection,
    resultsContainer,
    emptySection,
  );

  // ── File handling ──

  function handleFile(file) {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error(t('ai.select'), 'JPG, PNG, WEBP');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      toast.error(t('ai.select'), '10 MB max');
      return;
    }
    currentFile = file;
    const url = URL.createObjectURL(file);
    previewImg.src = url;
    previewImg.style.display = 'block';
    fileNameLabel.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
    fileNameLabel.style.display = 'block';
    clearBtn.style.display = 'inline-flex';
    analyzeBtn.style.display = 'flex';
    emptySection.style.display = 'none';
    clear(resultsContainer);
    resultsContainer.style.display = 'none';
    currentAnalysis = null;
  }

  function clearSelection() {
    currentFile = null;
    currentAnalysis = null;
    lastConfidence = null;
    previewImg.src = '';
    previewImg.style.display = 'none';
    fileNameLabel.style.display = 'none';
    clearBtn.style.display = 'none';
    analyzeBtn.style.display = 'none';
    spinnerSection.style.display = 'none';
    clear(resultsContainer);
    resultsContainer.style.display = 'none';
    emptySection.style.display = 'flex';
    stopTts();
    galleryInput.value = '';
    cameraInput.value = '';
  }

  // ── Analysis ──

  async function runAnalysis() {
    if (!currentFile) {
      toast.warning(t('ai.noImage'), t('ai.noImageMsg'));
      return;
    }
    try {
      analyzeBtn.disabled = true;
      spinnerSection.style.display = 'block';
      emptySection.style.display = 'none';
      clear(resultsContainer);
      resultsContainer.style.display = 'none';
      stopTts();

      const { text: rawText, confidence, processedDataUrl } = await extractText(currentFile, (pct, status) => {
        progressFill.style.width = `${pct}%`;
        progressLabel.textContent = status || t('common.loading');
      });

      const analysis = analyzeText(rawText);
      analysis.confidence = confidence;
      analysis.processedDataUrl = processedDataUrl;
      currentAnalysis = analysis;
      lastConfidence = confidence;
      spinnerSection.style.display = 'none';
      analyzeBtn.disabled = false;
      progressFill.style.width = '0%';

      if (confidence < LOW_CONFIDENCE_THRESHOLD) {
        toast.warning(t('ai.lowConfidence'), t('ai.lowConfidenceMsg'));
      } else {
        toast.success(t('ai.results'), `${confidence}%`);
      }

      const card = buildResultsCard(analysis);
      clear(resultsContainer);
      resultsContainer.append(card);
      resultsContainer.style.display = 'block';
      resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      spinnerSection.style.display = 'none';
      analyzeBtn.disabled = false;
      progressFill.style.width = '0%';
      toast.error(t('ai.analyze'), err.message || '');
      emptySection.style.display = 'flex';
    }
  }

  // ── TTS ──

  let _utterance = null;
  let _playBtn = null, _pauseBtn = null, _resumeBtn = null, _stopBtn = null, _voiceSelect = null;

  function getTtsText() {
    return currentAnalysis?.summary || '';
  }

  function populateVoices(sel) {
    const voices = window.speechSynthesis?.getVoices() ?? [];
    const en = voices.filter((v) => v.lang.startsWith('en'));
    const list = en.length ? en : voices;
    clear(sel);
    sel.append(h('option', { value: '' }, t('ai.voiceDefault')));
    for (const v of list) {
      const opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = `${v.name} (${v.lang})`;
      sel.append(opt);
    }
  }

  function setTtsState(state) {
    ttsState = state;
    if (!_playBtn) return;
    _playBtn.style.display = state === 'stopped' ? 'inline-flex' : 'none';
    _pauseBtn.style.display = state === 'playing' ? 'inline-flex' : 'none';
    _resumeBtn.style.display = state === 'paused' ? 'inline-flex' : 'none';
    _stopBtn.style.display = state !== 'stopped' ? 'inline-flex' : 'none';
  }

  function playTts() {
    if (!('speechSynthesis' in window)) { toast.error(t('voice.readNotSupported'), ''); return; }
    const text = getTtsText();
    if (!text) return;
    stopTts();
    _utterance = new SpeechSynthesisUtterance(text);
    _utterance.rate = 0.9;
    _utterance.pitch = 1.0;
    if (_voiceSelect?.value) {
      const voice = window.speechSynthesis.getVoices().find((v) => v.voiceURI === _voiceSelect.value);
      if (voice) _utterance.voice = voice;
    }
    _utterance.onend = () => { _utterance = null; setTtsState('stopped'); };
    _utterance.onerror = () => { _utterance = null; setTtsState('stopped'); };
    window.speechSynthesis.speak(_utterance);
    setTtsState('playing');
  }

  function pauseTts() { if (ttsState === 'playing') { window.speechSynthesis.pause(); setTtsState('paused'); } }
  function resumeTts() { if (ttsState === 'paused') { window.speechSynthesis.resume(); setTtsState('playing'); } }
  function stopTts() { window.speechSynthesis?.cancel(); _utterance = null; setTtsState('stopped'); }

  // ── Results card builder (with editable fields + save to medicines) ──

  function buildResultsCard(analysis) {
    resultFontSize = 16;
    const lowConfidence = (analysis.confidence ?? 0) < LOW_CONFIDENCE_THRESHOLD;

    // Read-aloud controls
    const voiceSel = h('select', { class: 'btn btn-outline btn-sm', style: { minWidth: '160px', fontWeight: 'normal' } });
    _voiceSelect = voiceSel;
    populateVoices(voiceSel);
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = () => populateVoices(voiceSel);
    }

    _playBtn = h('button', { class: 'btn btn-primary', onclick: playTts }, `▶ ${t('ai.play')}`);
    _pauseBtn = h('button', { class: 'btn btn-secondary', onclick: pauseTts, style: { display: 'none' } }, `⏸ ${t('ai.pause')}`);
    _resumeBtn = h('button', { class: 'btn btn-secondary', onclick: resumeTts, style: { display: 'none' } }, `▶ ${t('ai.resume')}`);
    _stopBtn = h('button', { class: 'btn btn-outline', onclick: stopTts, style: { display: 'none' } }, `⏹ ${t('ai.stop')}`);

    const ttsRow = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' } },
      h('span', { style: { fontWeight: '600', marginRight: 'var(--space-1)' } }, `🔊 ${t('ai.readAloud')}`),
      _playBtn, _pauseBtn, _resumeBtn, _stopBtn, voiceSel,
    );

    // Confidence banner
    const confBadge = h('span', {
      class: `badge ${lowConfidence ? 'badge-warning' : 'badge-success'}`,
    }, `${t('ai.confidence')}: ${analysis.confidence ?? 0}%`);

    // Editable form so the user can correct OCR mistakes before saving.
    const form = h('form', { class: 'stack' });
    const nameField = field({ label: t('ai.medName'), name: 'name', value: analysis.name || '', placeholder: t('med.name') });
    const dosageField = field({ label: t('ai.dosage'), name: 'dosage', value: analysis.dosage || '', placeholder: t('med.dosage') });
    const purposeField = field({ label: t('med.purpose'), name: 'purpose', value: '', placeholder: t('med.purpose') });
    const frequencyField = field({
      label: t('ai.frequency'), name: 'frequency', type: 'select', value: mapFrequency(analysis.frequency), required: true,
      options: [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }],
    });
    const reminderTimeField = field({ label: t('med.reminderTime'), name: 'reminder_time', type: 'time', value: '', required: true });
    const foodTimingField = field({
      label: t('ai.foodTiming'), name: 'food_timing', type: 'select', value: mapFoodTiming(analysis.foodTiming),
      options: FOOD_OPTIONS,
    });
    const stockField = field({ label: t('med.stock'), name: 'stock_quantity', type: 'number', value: '0', placeholder: '0', hint: t('med.stockHint') });
    const notesField = field({ label: t('ai.warnings'), name: 'notes', type: 'textarea', value: analysis.warnings || '', placeholder: t('med.notes'), rows: 3 });

    form.append(
      nameField.group,
      h('div', { class: 'grid grid-2' }, dosageField.group, purposeField.group),
      h('div', { class: 'grid grid-2' }, frequencyField.group, reminderTimeField.group),
      foodTimingField.group,
      stockField.group,
      notesField.group,
    );

    const saveBtn = h('button', { class: 'btn btn-primary btn-lg btn-block', type: 'submit' },
      icon('plus'), ' ', t('ai.saveToMedicines'));
    form.append(saveBtn);

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = getFormData(form);
      if (!data.name?.trim() || !data.reminder_time) {
        toast.error(t('common.required'), `${t('ai.medName')} · ${t('med.reminderTime')}`);
        return;
      }
      saveBtn.disabled = true;
      saveBtn.replaceChildren(spinner(false));
      const payload = {
        name: data.name.trim(),
        dosage: data.dosage?.trim() || null,
        purpose: data.purpose?.trim() || null,
        frequency: data.frequency || 'daily',
        reminder_time: data.reminder_time,
        food_timing: data.food_timing || null,
        stock_quantity: parseInt(data.stock_quantity, 10) || 0,
        low_stock_threshold: 5,
        notes: data.notes?.trim() || null,
        active: true,
      };
      try {
        await createMedicine(payload);
        toast.success(t('med.added'), `${payload.name} · ${formatTime(payload.reminder_time)}`);
        saveBtn.textContent = '✓';
      } catch (err) {
        toast.error(t('toast.saveFailed'), err.message);
        saveBtn.disabled = false;
        saveBtn.replaceChildren(icon('plus'), ' ', t('ai.saveToMedicines'));
      }
    });

    // Raw OCR text (collapsible)
    const rawBody = h('pre', {
      style: {
        whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.85em', lineHeight: '1.7',
        background: 'var(--surface)', borderRadius: '6px', padding: 'var(--space-4)',
        maxHeight: '200px', overflowY: 'auto', border: 'var(--border)',
      },
    }, analysis.rawText || '');
    const details = h('details', { style: { marginTop: 'var(--space-4)' } },
      h('summary', { style: { cursor: 'pointer', fontWeight: '600', padding: 'var(--space-2) 0', userSelect: 'none', color: 'var(--color-primary-600)' } },
        `📄 ${t('ai.rawOcr')}`),
      rawBody,
    );

    const accessRow = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: 'var(--space-2)', marginTop: 'var(--space-4)' } },
      h('button', { class: 'btn btn-outline btn-sm', onclick: () => copyToClipboard(analysis.rawText, t('ai.copyText')) }, `📋 ${t('ai.copyText')}`),
      h('button', { class: 'btn btn-outline btn-sm', onclick: () => copyToClipboard(analysis.summary, t('ai.copySummary')) }, `📋 ${t('ai.copySummary')}`),
      h('button', { class: 'btn btn-outline btn-sm', title: 'Increase font size', onclick: () => { resultFontSize = Math.min(resultFontSize + 2, 28); contentArea.style.fontSize = resultFontSize + 'px'; } }, 'A+'),
      h('button', { class: 'btn btn-outline btn-sm', title: 'Decrease font size', onclick: () => { resultFontSize = Math.max(resultFontSize - 2, 12); contentArea.style.fontSize = resultFontSize + 'px'; } }, 'A−'),
    );

    const summaryBox = h('div', {
      style: { background: 'var(--color-primary-50)', border: '2px solid var(--color-primary-600)', borderRadius: '10px', padding: 'var(--space-5)', lineHeight: '1.8', marginTop: 'var(--space-5)' },
    },
      h('div', { style: { fontWeight: '700', marginBottom: 'var(--space-2)', fontSize: '1.05em' } }, `✨ ${t('ai.easySummary')}`),
      h('p', { style: { margin: 0 } }, analysis.summary || ''),
    );

    const contentArea = h('div');
    contentArea.append(form, details, summaryBox);

    const reanalyzeBtn = h('button', {
      class: 'btn btn-outline', style: { marginTop: 'var(--space-4)' }, onclick: () => runAnalysis(),
    }, `↩ ${t('ai.analyzeAgain')}`);

    return h('div', { class: 'card' },
      h('div', { class: 'row-between', style: { marginBottom: 'var(--space-4)' } },
        h('h3', { style: { margin: 0 } }, `📋 ${t('ai.results')}`),
        confBadge,
      ),
      lowConfidence ? h('div', { class: 'badge badge-warning', style: { marginBottom: 'var(--space-4)' } }, t('ai.lowConfidenceMsg')) : null,
      accessRow,
      h('div', { style: { marginTop: 'var(--space-4)' } }, ttsRow),
      h('div', { style: { marginTop: 'var(--space-5)' } }, contentArea),
      reanalyzeBtn,
    );
  }

  function copyToClipboard(text, label) {
    navigator.clipboard.writeText(text)
      .then(() => toast.success(t('common.copied'), label))
      .catch(() => toast.error(t('toast.copyFailed'), ''));
  }

  return dashboardLayout(root);
}

// Map a free-text frequency label from the analyser to the DB enum.
function mapFrequency(label) {
  if (!label) return 'daily';
  const l = label.toLowerCase();
  if (l.includes('weekly')) return 'weekly';
  return 'daily';
}

// Map a free-text food-timing label to the DB enum.
function mapFoodTiming(label) {
  if (!label) return '';
  const l = label.toLowerCase();
  if (l.includes('before')) return 'before_food';
  if (l.includes('after')) return 'after_food';
  if (l.includes('with')) return 'with_food';
  return '';
}
