import { api, SessionExpiredError } from '../core/api.js';
import { loadImage, scaledDataURL } from '../core/image.js';
import { h } from '../core/dom.js';
import { button } from './button.js';

// Upload button for receipts. The photo is read on the server and the results are passed back.
// The form stays usable even if reading fails.
export function receiptUploader({ onStart, onThumb, onResult, onError, onSessionExpired }) {
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    hidden: true,
    on: {
      change: (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (file) process(file);
      },
    },
  });

  const uploadButton = button({
    label: 'Upload receipt',
    variant: 'secondary',
    onClick: () => fileInput.click(),
  });

  async function process(file) {
    if (file.size > 15 * 1024 * 1024) {
      onError('That file is too large. Please choose a photo under 15 MB.');
      return;
    }
    uploadButton.disabled = true;
    onStart('Preparing receipt…');
    try {
      const img = await loadImage(file);
      onThumb(scaledDataURL(img, 160, 0.7));
      onStart('Reading receipt…');
      const result = await api('/api/receipts/extract', {
        method: 'POST',
        body: { image: scaledDataURL(img, 1280, 0.85) },
      });
      onResult(result);
    } catch (err) {
      if (err instanceof SessionExpiredError) return onSessionExpired();
      onError(`${err.message} Please enter the details manually.`);
    } finally {
      uploadButton.disabled = false;
    }
  }

  return { button: uploadButton, fileInput };
}
