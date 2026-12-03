import { t } from './i18n.js';

// All user-controlled strings go through textContent, never HTML interpolation.
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === null) continue;
    if (name === 'class') node.className = value;
    else if (name === 'text') node.textContent = value;
    else if (name === 'i18n') { node.dataset.i18n = value; node.textContent = t(value); }
    else if (name === 'label') { node.dataset.label = value; node.setAttribute('aria-label', t(value)); }
    else if (name.startsWith('on')) node.addEventListener(name.slice(2).toLowerCase(), value);
    else node.setAttribute(name, String(value));
  }
  node.append(...children.filter(Boolean));
  return node;
}

const paths = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z"/>',
  settings: '<path d="m9.5 3-.8 2.3-2.3 1.3-2.4-.4-2 3.6 1.5 1.9v2.6L2 16.2l2 3.6 2.4-.4 2.3 1.3.8 2.3h5l.8-2.3 2.3-1.3 2.4.4 2-3.6-1.5-1.9v-2.6l1.5-1.9-2-3.6-2.4.4-2.3-1.3L14.5 3h-5Z" transform="translate(0 -1) scale(1 .9)"/><circle cx="12" cy="11.7" r="3.1"/>',
  file: '<path d="M14 3H6v18h12V7l-4-4Zm0 0v5h4M9 12h6M9 16h4"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M15 4H6a2 2 0 0 0-2 2v9"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  external: '<path d="M14 4h6v6M20 4 10 14M11 4H4v16h16v-7"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  pdf: '<path d="M14 3H6v18h12V7l-4-4Zm0 0v5h4"/><path d="M9 17v-5h2a1.5 1.5 0 0 1 0 3H9"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3V9Z"/>',
  audio: '<path d="M9 18V6l10-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
  archive: '<path d="M3 7h18v13H3z"/><path d="M3 7 5 3h14l2 4M10 11h4"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13 5l-2 14"/>',
  doc: '<path d="M14 3H6v18h12V7l-4-4Zm0 0v5h4M9 12h6M9 16h4"/>',
  download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>',
  monitor: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 21h6M12 17v4"/>',
  wifi: '<path d="M2.5 9a15 15 0 0 1 19 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.4" r=".7" fill="currentColor" stroke="none"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  pencil: '<path d="M4 20h4L20 8l-4-4L4 16v4ZM14 6l4 4"/>',
  alert: '<path d="M12 9v5M12 17.5v.1"/><path d="M10.3 3.6 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  arrowDown: '<path d="M12 4v14m-6-6 6 6 6-6"/>',
  maximize: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M21 16v5h-5"/>',
  reply: '<path d="M9 7 4 12l5 5M4 12h9a6 6 0 0 1 6 6v1"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = paths[name] || paths.file;
  return svg;
}

export function avatar(name, className = '') {
  const label = [...String(name || '').trim()][0]?.toUpperCase() || '?';
  let hash = 0;
  for (const character of String(name || '')) {
    hash = (hash * 31 + (character.codePointAt(0) || 0)) >>> 0;
  }
  return el('span', {
    class: `avatar avatar-tone-${hash % 6}${className ? ` ${className}` : ''}`,
    'aria-hidden': 'true',
    text: label,
  });
}

export function fileBadge(kind) {
  return el('div', { class: 'file-icon', 'data-kind': kind }, icon(kind));
}

export function iconButton(name, label, action, className = 'icon-button') {
  return el('button', { class: className, type: 'button', label, onclick: action }, icon(name));
}

export function translate(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(n => { n.textContent = t(n.dataset.i18n); });
  root.querySelectorAll('[data-label]').forEach(n => n.setAttribute('aria-label', t(n.dataset.label)));
  root.querySelectorAll('[data-placeholder]').forEach(n => { n.placeholder = t(n.dataset.placeholder); });
}

export function button(key, action, className = 'text-button') {
  return el('button', { class: className, type: 'button', i18n: key, onclick: action });
}

let activeModal;
export function modal({ title, className = '', drawer = false, required = false, onClose = () => {} }) {
  activeModal?.close();
  const previous = document.activeElement;
  const closeButton = el('button', { class: 'icon-button', label: 'Close', onclick: () => close() }, icon('x'));
  const heading = el('h2', { id: 'modal-title', text: title });
  const header = el('header', { class: 'modal-header' }, heading, !required && closeButton);
  const body = el('div', { class: 'modal-body' });
  const panel = el('section', {
    class: `modal-panel ${className}`,
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'modal-title',
    tabindex: '-1',
  }, header, body);
  const backdrop = el('div', { class: `modal-backdrop${drawer ? ' drawer-backdrop' : ''}` }, panel);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    activeModal = undefined;
    backdrop.remove();
    document.querySelector('#app').inert = false;
    onClose();
    if (previous?.isConnected) previous.focus();
  }
  backdrop.addEventListener('click', e => { if (!required && e.target === backdrop) close(); });
  backdrop.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !required) { e.preventDefault(); e.stopPropagation(); close(); }
    if (e.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]')]
      .filter(n => !n.hidden && n.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || document.activeElement === panel)) { e.preventDefault(); first?.focus(); }
  });
  document.querySelector('#app').inert = true;
  document.querySelector('#modal-root').append(backdrop);
  activeModal = { close };
  queueMicrotask(() => { if (!closed) (panel.querySelector('input, button, select') || panel).focus(); });
  return { panel, header, heading, body, close, get closed() { return closed; } };
}

export const isModalOpen = () => Boolean(activeModal);
export const closeModal = () => activeModal?.close();

export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const previous = document.activeElement;
  const input = el('textarea', { 'aria-hidden': 'true' });
  input.value = text;
  input.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
  document.body.append(input);
  input.select();
  const success = document.execCommand('copy');
  input.remove();
  previous?.focus();
  if (!success) throw new Error('Copy unavailable. Select the text to copy it.');
}
