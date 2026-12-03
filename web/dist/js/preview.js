import { t, notice } from './i18n.js';
import { formatBytes } from './format.js';
import { el, icon, modal, copyText } from './ui.js';

export const canPreview = file => ['text', 'image', 'pdf'].includes(file.previewType);
export const fileUrl = file => `/api/files/${encodeURIComponent(file.id)}`;

export async function downloadFile(file, report = () => {}) {
  try {
    const response = await fetch(fileUrl(file), { method: 'HEAD', signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
      throw new Error(response.status === 404 ? 'This file expired when the server stopped.' : 'This file is unavailable. Please try again.');
    }
    const link = el('a', { href: fileUrl(file), download: file.name });
    document.body.append(link);
    link.click();
    link.remove();
  } catch (error) {
    report(error.message || 'Download unavailable.');
  }
}

export function showPreview(file) {
  const controller = new AbortController();
  const timers = new Set();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const dialog = modal({
    title: file.name,
    className: 'preview-dialog',
    onClose: () => {
      controller.abort();
      clearTimeout(timeout);
      for (const timer of timers) clearTimeout(timer);
    },
  });
  const url = `${fileUrl(file)}/preview`;
  const status = el('p', { class: 'preview-status', role: 'status', i18n: 'Loading preview…' });
  dialog.body.append(status);
  dialog.panel.setAttribute('aria-busy', 'true');

  const downloadLabel = el('span', { i18n: 'Download' });
  const download = el('a', {
    class: 'file-action primary',
    href: fileUrl(file),
    download: file.name,
    onclick: event => {
      event.preventDefault();
      void downloadFile(file, error => { status.textContent = notice(error); status.hidden = false; });
    },
  }, icon('download'), downloadLabel);

  function addHeaderAction(name, label, action) {
    const node = el('button', { class: 'icon-button', type: 'button', label, onclick: action }, icon(name));
    dialog.header.insertBefore(node, dialog.header.lastChild);
    return node;
  }

  function showStatus(message) {
    status.textContent = message;
    status.hidden = false;
  }

  void (async () => {
    try {
      const response = await fetch(url, { method: file.previewType === 'text' ? 'GET' : 'HEAD', signal: controller.signal });
      if (!response.ok) {
        throw new Error(response.status === 404 ? 'File is no longer available.' : 'Preview unavailable. You can still download this file.');
      }
      if (response.headers.get('X-Preview-Type') !== file.previewType) {
        throw new Error('Preview unavailable. You can still download this file.');
      }
      if (dialog.closed) return;
      status.hidden = true;

      if (file.previewType === 'text') {
        const text = await response.text();
        if (dialog.closed) return;
        if (response.headers.get('X-Preview-Truncated') === 'true') {
          dialog.body.append(el('p', { class: 'preview-status', i18n: 'Previewing first 512 KiB.' }));
          downloadLabel.dataset.i18n = 'Download full file';
          downloadLabel.textContent = t('Download full file');
        }
        dialog.body.append(el('pre', { class: 'preview-text', text }));
        addHeaderAction('copy', 'Copy', async () => {
          try {
            await copyText(text);
            showStatus(t('Copied.'));
            const timer = setTimeout(() => { timers.delete(timer); status.hidden = true; }, 1800);
            timers.add(timer);
          } catch {
            showStatus(t('Copy unavailable. Select the text to copy it.'));
          }
        });
      } else if (file.previewType === 'image') {
        const wrap = el('div', { class: 'preview-image-wrap' });
        const image = el('img', {
          class: 'preview-image',
          src: url,
          alt: file.name,
          onerror: () => {
            wrap.hidden = true;
            showStatus(t('Preview unavailable. You can still download this file.'));
          },
        });
        let zoomed = false;
        const zoom = addHeaderAction('maximize', 'Zoom in', () => {
          zoomed = !zoomed;
          image.classList.toggle('zoomed', zoomed);
          wrap.classList.toggle('is-zoomed', zoomed);
          zoom.setAttribute('aria-pressed', String(zoomed));
          zoom.setAttribute('aria-label', zoomed ? t('Zoom out') : t('Zoom in'));
          zoom.dataset.label = zoomed ? 'Zoom out' : 'Zoom in';
        });
        zoom.setAttribute('aria-pressed', 'false');
        image.addEventListener('click', () => zoom.click());
        wrap.append(image);
        dialog.body.append(wrap);
      } else if (file.previewType === 'pdf') {
        dialog.body.append(
          el('iframe', {
            class: 'preview-pdf',
            src: url,
            title: file.name,
            loading: 'eager',
          }),
          el('p', { class: 'preview-hint', i18n: 'If preview is unavailable in this browser, download the file or open it in a new tab.' }),
          el('a', { class: 'text-button', href: url, target: '_blank', rel: 'noopener noreferrer', i18n: 'Open PDF in a new tab' }),
        );
      }
    } catch (error) {
      if (!dialog.closed) {
        showStatus(notice(error.name === 'AbortError' ? 'Preview unavailable. You can still download this file.' : error.message));
      }
    } finally {
      clearTimeout(timeout);
      if (!dialog.closed) dialog.panel.setAttribute('aria-busy', 'false');
    }
  })();

  dialog.panel.append(el('footer', { class: 'modal-footer' },
    el('span', { text: formatBytes(file.size) }), download));
  return dialog;
}
