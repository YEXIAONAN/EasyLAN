import { t } from './i18n.js';
import { el, icon, copyText } from './ui.js';

let active;

export function closeMessageMenu() {
  active?.close();
}

// A single floating menu avoids per-message action bars covering bubble text.
export function showMessageMenu({ trigger, own, text, onReply }) {
  closeMessageMenu();
  const menu = el('div', {
    class: 'message-menu',
    id: 'message-menu',
    role: 'menu',
    label: 'Message actions',
  });
  const replyLabel = el('span', { i18n: 'Reply' });
  const reply = el('button', { class: 'message-menu-item', type: 'button', role: 'menuitem' }, icon('reply'), replyLabel);
  const copyLabel = el('span', { i18n: 'Copy' });
  const copy = el('button', { class: 'message-menu-item', type: 'button', role: 'menuitem' }, icon('copy'), copyLabel);
  menu.append(reply, copy);
  document.body.append(menu);

  trigger.setAttribute('aria-expanded', 'true');
  trigger.setAttribute('aria-controls', 'message-menu');
  trigger.setAttribute('aria-haspopup', 'menu');

  const rect = trigger.getBoundingClientRect();
  const bounds = menu.getBoundingClientRect();
  let left = own ? rect.right - bounds.width : rect.left;
  left = Math.max(8, Math.min(left, innerWidth - bounds.width - 8));
  let top = rect.bottom + 6;
  if (top + bounds.height > innerHeight - 8) top = rect.top - bounds.height - 6;
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(Math.max(8, top))}px`;

  const controller = new AbortController();
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    const shouldRestore = menu.contains(document.activeElement);
    controller.abort();
    menu.remove();
    trigger.setAttribute('aria-expanded', 'false');
    if (shouldRestore && trigger.isConnected) trigger.focus();
    if (active?.close === close) active = undefined;
  }
  active = { close };

  reply.addEventListener('click', () => {
    close();
    onReply?.();
  }, { signal: controller.signal });
  copy.addEventListener('click', async () => {
    try {
      await copyText(text);
      copyLabel.dataset.i18n = 'Copied';
      copyLabel.textContent = t('Copied');
      copy.disabled = true;
      setTimeout(close, 700);
    } catch {
      copyLabel.textContent = t('Select text to copy');
    }
  }, { signal: controller.signal });

  document.addEventListener('pointerdown', event => {
    if (!menu.contains(event.target)) close();
  }, { signal: controller.signal, capture: true });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target)) close();
  }, { signal: controller.signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [reply, copy];
    const current = items.indexOf(document.activeElement);
    const next = event.key === 'ArrowDown'
      ? (current + 1) % items.length
      : (current - 1 + items.length) % items.length;
    items[next].focus();
  }, { signal: controller.signal });
  window.addEventListener('resize', close, { signal: controller.signal });
  window.addEventListener('scroll', close, { signal: controller.signal, capture: true });
  requestAnimationFrame(() => { if (!closed) reply.focus(); });
}
