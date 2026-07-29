// services/ocrService.js — browser-side OCR via Tesseract.js (no backend required).
// Loads Tesseract.js from CDN on first use and caches the worker for the session.
// Before OCR, the image is pre-processed on a canvas to improve recognition
// accuracy: auto orientation correction (EXIF) → upscale → grayscale →
// brightness/contrast normalization → denoise (median filter) → sharpen
// (unsharp mask) → adaptive (Otsu) threshold.

const CDN_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

let _loaded = false;
let _worker = null;
let _workerLang = null;

/** Load Tesseract.js from CDN (once per session). */
async function loadTesseract() {
  if (_loaded) return;
  await new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${CDN_URL}"]`)) {
      resolve();
      return;
    }
    const s = document.createElement('script');
    s.src = CDN_URL;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load OCR engine. Please check your internet connection.'));
    document.head.append(s);
  });
  _loaded = true;
}

/** Load an image File/Blob/data-URL into an HTMLImageElement. */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the selected image.'));
    img.src = src;
  });
}

/**
 * Load a drawable image source with automatic orientation correction.
 * Phone photos often carry an EXIF orientation tag; drawing them straight
 * to a canvas ignores it, so upside-down/rotated photos hurt OCR accuracy.
 * `createImageBitmap` with `imageOrientation: 'from-image'` applies the
 * EXIF rotation automatically wherever the browser supports it; otherwise
 * we fall back to a plain <img> (already-upright images are unaffected).
 */
async function loadOrientedImage(dataUrl) {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    if (typeof createImageBitmap === 'function') {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    }
  } catch {
    // Fall through to the plain <img> loader below.
  }
  return loadImage(dataUrl);
}

/**
 * Pre-process the image on a canvas to improve OCR accuracy.
 * Steps: upscale small images → grayscale → brightness/contrast →
 * denoise (median filter) → unsharp mask → adaptive threshold.
 * (Orientation correction happens earlier, in loadOrientedImage.)
 * Returns a data URL (PNG).
 */
async function preprocessImage(img) {
  // Upscale so the shortest side is at least ~900px — Tesseract works best
  // with reasonably large text.
  const MIN_SIDE = 900;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  const scale = Math.max(1, MIN_SIDE / Math.min(w, h));
  w = Math.round(w * scale);
  h = Math.round(h * scale);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Grayscale + brightness/contrast.
  const brightness = 8;   // 0-100
  const contrast = 1.35;  // 1 = none, >1 increases contrast
  const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));

  for (let i = 0; i < data.length; i += 4) {
    let gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray = factor * (gray - 128) + 128 + brightness;
    gray = gray < 0 ? 0 : gray > 255 ? 255 : gray;
    data[i] = data[i + 1] = data[i + 2] = gray;
  }

  // Denoise: 3x3 median filter removes speckle/sensor noise (common in low-light
  // phone photos) without blurring text edges the way a mean/gaussian blur would.
  const denoised = new Uint8ClampedArray(data);
  {
    const window = new Uint8ClampedArray(9);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            window[n++] = data[((y + dy) * w + (x + dx)) * 4];
          }
        }
        window.sort();
        const idx = (y * w + x) * 4;
        denoised[idx] = denoised[idx + 1] = denoised[idx + 2] = window[4]; // median
      }
    }
  }
  data.set(denoised);

  // Unsharp mask (simple high-pass) to sharpen text edges.
  const out = new Uint8ClampedArray(data);
  const radius = 1;
  const amount = 0.6;
  for (let y = radius; y < h - radius; y++) {
    for (let x = radius; x < w - radius; x++) {
      const idx = (y * w + x) * 4;
      // Center + 4-neighbour blur
      let sum = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nidx = ((y + dy) * w + (x + dx)) * 4;
          sum += data[nidx];
          count++;
        }
      }
      const blurred = sum / count;
      const sharpened = data[idx] + amount * (data[idx] - blurred);
      out[idx] = out[idx + 1] = out[idx + 2] =
        sharpened < 0 ? 0 : sharpened > 255 ? 255 : sharpened;
    }
  }
  imageData.data.set(out);

  // Otsu adaptive threshold → crisp black/white text.
  const grayArr = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    grayArr[j] = data[i];
  }
  const threshold = otsuThreshold(grayArr);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    const v = grayArr[j] > threshold ? 255 : 0;
    data[i] = data[i + 1] = data[i + 2] = v;
  }
  ctx.putImageData(imageData, 0, 0);

  return canvas.toDataURL('image/png');
}

/** Compute Otsu's threshold for a grayscale array. */
function otsuThreshold(gray) {
  const hist = new Array(256).fill(0);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, maxVar = 0, threshold = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) { maxVar = between; threshold = t; }
  }
  return threshold;
}

async function getWorker(lang = 'eng') {
  if (_worker && _workerLang === lang) return _worker;
  if (_worker) { try { await _worker.terminate(); } catch { /* ignore */ } }
  const Tesseract = window.Tesseract;
  _worker = await Tesseract.createWorker(lang, 1, {
    logger: undefined,
  });
  _workerLang = lang;
  return _worker;
}

/**
 * Extract plain text from an image file using Tesseract.js with pre-processing.
 *
 * @param {File|Blob|string} image  File object, Blob, or a data URL.
 * @param {(pct: number, status: string) => void} [onProgress]  Optional progress callback.
 * @returns {Promise<{ text: string, confidence: number, processedDataUrl: string }>}
 */
export async function extractText(image, onProgress) {
  await loadTesseract();

  const Tesseract = window.Tesseract;
  if (!Tesseract) throw new Error('OCR engine unavailable. Please refresh and try again.');

  // Normalise input to a data URL for both <img> loading and Tesseract.
  let sourceDataUrl;
  if (typeof image === 'string') {
    sourceDataUrl = image;
  } else {
    sourceDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read the selected image.'));
      reader.readAsDataURL(image);
    });
  }

  // Pre-process the image for better accuracy (auto-corrects EXIF rotation).
  const img = await loadOrientedImage(sourceDataUrl);
  let processedDataUrl;
  try {
    processedDataUrl = await preprocessImage(img);
  } catch {
    // If pre-processing fails, fall back to the original image.
    processedDataUrl = sourceDataUrl;
  }

  const worker = await getWorker('eng');
  // Attach a logger only for this run.
  if (onProgress) {
    worker.setLogger?.((m) => {
      if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100), 'Reading text…');
      else if (m.status === 'loading language traineddata') onProgress(0, 'Loading language model…');
      else if (m.status === 'initializing api') onProgress(10, 'Initializing OCR…');
    });
  }

  try {
    const { data } = await worker.recognize(processedDataUrl);
    const text = (data?.text || '').trim();
    const confidence = Math.round(data?.confidence || 0);
    if (!text) {
      throw new Error('No readable text was found in this image. Please try a clearer photo with good lighting and the text in focus.');
    }
    return { text, confidence, processedDataUrl };
  } finally {
    // Do not terminate — the worker is cached for the session.
  }
}
