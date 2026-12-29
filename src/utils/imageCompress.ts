export interface CompressedRxImage {
  dataUrl: string;
  mimeType: 'image/jpeg';
  sizeBytes: number;
}

const MAX_DIMENSION = 640;
const MAX_DATA_URL_CHARS = 240000; // Safely below Firestore rule limit of 250000

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode prescription image.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file.'));
      }
    };
    reader.onerror = () => reject(new Error('File read error.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses an uploaded prescription photo on a client canvas so staff can
 * inspect it directly inside Firestore subcollection `/attachments/rx` (<250KB).
 * Returns null for PDFs or non-image inputs, or if it still exceeds the cap.
 */
export async function compressRxImage(
  fileOrDataUrl: File | string
): Promise<CompressedRxImage | null> {
  try {
    let sourceUrl = '';
    if (typeof fileOrDataUrl === 'string') {
      if (!fileOrDataUrl.startsWith('data:image/')) return null;
      sourceUrl = fileOrDataUrl;
    } else {
      if (!fileOrDataUrl.type.startsWith('image/')) return null;
      sourceUrl = await readFileAsDataUrl(fileOrDataUrl);
    }

    const img = await loadImage(sourceUrl);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // White background so transparent PNGs compress cleanly as JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.55);
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.38);
    }
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      // One more downscale pass for extremely dense scans
      const smallCanvas = document.createElement('canvas');
      smallCanvas.width = Math.max(1, Math.round(width * 0.72));
      smallCanvas.height = Math.max(1, Math.round(height * 0.72));
      const smallCtx = smallCanvas.getContext('2d');
      if (!smallCtx) return null;
      smallCtx.fillStyle = '#FFFFFF';
      smallCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
      smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      dataUrl = smallCanvas.toDataURL('image/jpeg', 0.42);
    }

    if (dataUrl.length > MAX_DATA_URL_CHARS) return null;
    if (!dataUrl.startsWith('data:image/jpeg;base64,')) return null;

    return {
      dataUrl,
      mimeType: 'image/jpeg',
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
    };
  } catch {
    return null;
  }
}
