import { MAX_FILE_SIZE } from './files.js';
import { createTextFile, textSendMode } from './longText.js';
import { describeFile } from './file-types.js';
import { mentionToken } from './mentions.js';
import { t, notice, locale } from './i18n.js';
import { formatBytes } from './format.js';
import { el, icon, isModalOpen, fileBadge, avatar } from './ui.js';

const THUMBNAIL_LIMIT = 20 * 1024 * 1024;
const THUMBNAIL_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
export function createAttachmentQueue(changed = () => {}, report = () => {}) {
  let sequence = 0;
  const items = [];
  function remove(key) {
    const index = items.findIndex(item => item.key === key);
    if (index < 0) return;
    const [item] = items.splice(index, 1);
    if (item.url) URL.revokeObjectURL(item.url);
    changed();
  }
  function enqueue(files) {
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) { report(`${file.name} exceeds the 1 GB file limit.`); continue; }
      if (items.length >= 32) { report('Too many attachments. Send or remove some first.'); break; }
      let url = '';
      if (THUMBNAIL_TYPES.has(file.type) && file.size <= THUMBNAIL_LIMIT) {
        try { url = URL.createObjectURL(file); } catch { /* Preserve the original attachment. */ }
      }
      items.push({ key: String(++sequence), file, url });
    }
    changed();
  }
  function dispose() {
    for (const item of items) if (item.url) URL.revokeObjectURL(item.url);
    items.length = 0;
  }
  return { items, enqueue, remove, dispose };
}
export function clipboardImages(data) {
  return [...(data?.items || [])].filter(item => item.kind === 'file' && item.type.startsWith('image/')).map(item => item.getAsFile()).filter(Boolean).map((file, index) => {
    if (file.name && file.name.includes('.')) return file;
    const extension = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[file.type] || 'png';
    return new File([file], `screenshot-${Date.now()}-${index + 1}.${extension}`, { type: file.type });
  });
}
export function createComposer({
  connected,
  sendText,
  uploadFiles,
  waitForSession,
  report,
  mentions = () => [],
  ownId = () => '',
}) {
  const input = document.querySelector('#draft'), picker = document.querySelector('#file-picker');
  const attach = document.querySelector('#attach-button'), sendButton = document.querySelector('#send-button');
  const previews = document.querySelector('#attachments'), choice = document.querySelector('#long-text-choice');
  const status = document.querySelector('#composer-notice');
  const replyBar = document.querySelector('#reply-preview');
  const replyAuthor = document.querySelector('#reply-preview-author');
  const replyExcerpt = document.querySelector('#reply-preview-excerpt');
  const replyCancel = document.querySelector('#reply-preview-cancel');
  const mentionPopover = document.querySelector('#mention-popover');
  const listeners = new AbortController();
  let pending = false, statusText = '', reply = null;
  let mentionItems = [], mentionActive = 0, mentionStart = -1, mentionTimer;
  const queue = createAttachmentQueue(renderAttachments, report);
  attach.append(icon('plus')); sendButton.append(icon('send'));
  if (replyBar) document.querySelector('#reply-preview-icon')?.append(icon('reply'));
  if (replyCancel) replyCancel.append(icon('x'));

  function resize() {
    input.style.height = 'auto'; input.style.height = `${Math.min(140, Math.max(36, input.scrollHeight))}px`;
  }
  function update() {
    const hasContent = Boolean(input.value.trim()) || queue.items.length > 0;
    sendButton.disabled = !connected() || pending || !hasContent;
    sendButton.setAttribute('data-active', String(hasContent && connected()));
    sendButton.setAttribute('data-connected', String(connected()));
    attach.disabled = pending;
    status.textContent = notice(statusText); status.hidden = !statusText;
  }

  function replyPreview(message) {
    if (!message) return '';
    if (message.type === 'text') {
      return String(message.content || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    }
    return message.file?.name || '';
  }
  function renderReply() {
    if (!replyBar) return;
    replyBar.hidden = !reply;
    if (!reply) return;
    replyAuthor.textContent = reply.username;
    replyExcerpt.textContent = reply.excerpt;
    replyBar.setAttribute('aria-label', t('Replying to {name}', { name: reply.username }));
  }
  function setReply(message) {
    if (!message?.id) return;
    reply = {
      id: message.id,
      username: message.username || '?',
      excerpt: replyPreview(message),
    };
    renderReply();
    input.focus();
  }
  function clearReply() {
    reply = null;
    renderReply();
  }

  function hideMentions() {
    if (!mentionPopover) return;
    mentionPopover.hidden = true;
    mentionItems = [];
    mentionStart = -1;
    mentionActive = 0;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function renderMentions() {
    if (!mentionPopover) return;
    mentionPopover.replaceChildren();
    mentionItems.forEach((device, index) => {
      const item = el('div', {
        class: 'mention-item',
        role: 'option',
        id: `mention-option-${index}`,
        'aria-selected': String(index === mentionActive),
        tabindex: '-1',
      },
      avatar(device.username, 'avatar-sm'),
      el('span', { class: 'mention-name', text: device.username }),
      device.ip && el('span', { class: 'mention-ip', text: device.ip }));
      item.addEventListener('mousedown', event => event.preventDefault());
      item.addEventListener('click', () => chooseMention(device));
      mentionPopover.append(item);
    });
    mentionPopover.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-controls', 'mention-popover');
    const active = mentionPopover.querySelector(`#mention-option-${mentionActive}`);
    if (active) {
      input.setAttribute('aria-activedescendant', active.id);
      active.scrollIntoView({ block: 'nearest' });
    }
  }
  function syncMentions() {
    if (!mentionPopover) return;
    const caret = input.selectionStart ?? input.value.length;
    const match = input.value.slice(0, caret).match(/(?:^|\s)@([^\s@\[\]]*)$/);
    if (!match) { hideMentions(); return; }
    const query = match[1].toLowerCase();
    const source = typeof mentions === 'function' ? mentions() : [];
    const list = (Array.isArray(source) ? source : [])
      .filter(device => device && device.id !== ownId() && device.username && device.username.toLowerCase().includes(query))
      .slice(0, 6);
    if (!list.length) { hideMentions(); return; }
    mentionStart = caret - match[1].length - 1;
    const wasOpen = !mentionPopover.hidden;
    mentionItems = list;
    mentionActive = wasOpen ? Math.min(mentionActive, list.length - 1) : 0;
    renderMentions();
  }
  function chooseMention(device) {
    if (!device || mentionStart < 0) return;
    const caret = input.selectionStart ?? input.value.length;
    const token = `${mentionToken(device.username)} `;
    input.value = `${input.value.slice(0, mentionStart)}${token}${input.value.slice(caret)}`;
    const next = mentionStart + token.length;
    hideMentions();
    input.focus();
    if (typeof input.setSelectionRange === 'function') input.setSelectionRange(next, next);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function renderAttachments() {
    previews.replaceChildren(); previews.hidden = !queue.items.length;
    for (const item of queue.items) {
      const thumbnail = item.url
        ? el('img', { src: item.url, alt: '', onerror: e => { e.target.hidden = true; } })
        : fileBadge(describeFile(item.file.name).kind);
      previews.append(el('div', { class: 'attachment' }, thumbnail,
        el('div', { class: 'attachment-info' }, el('strong', { text: item.file.name }), el('small', { text: formatBytes(item.file.size) })),
        el('button', { class: 'icon-button', 'aria-label': t('Remove attachment {name}', { name: item.file.name }), onclick: () => queue.remove(item.key) }, icon('x'))));
    }
    update();
  }
  function sendAttachments() {
    const snapshot = [...queue.items];
    const accepted = uploadFiles(snapshot.map(item => item.file));
    for (const item of snapshot) if (accepted.some(upload => upload.file === item.file)) queue.remove(item.key);
  }
  async function send(mode) {
    if (!connected() || pending || isModalOpen()) return;
    if (!input.value.trim()) { if (queue.items.length) sendAttachments(); update(); return; }
    const original = input.value, type = textSendMode(original);
    if (!mode && type === 'choice') { choice.hidden = false; return; }
    if (mode === 'txt' || type === 'txt') {
      pending = true; choice.hidden = true; statusText = 'Queuing TXT file…'; update();
      try {
        const content = reply ? `${t('Replying to {name}', { name: reply.username })}\n> ${reply.excerpt}\n\n${original}` : original;
        const [upload] = uploadFiles([createTextFile(content)]);
        if (!upload || !(await waitForSession(upload))) throw new Error('Upload session unavailable');
        if (input.value === original) input.value = '';
        clearReply();
        statusText = 'Long message converted to TXT.';
        sendAttachments();
      } catch { statusText = 'Could not start TXT upload. Your text is still here; retry the file transfer or send again.'; }
      finally { pending = false; resize(); update(); }
    } else if (sendText(original, reply)) {
      input.value = ''; choice.hidden = true; statusText = ''; clearReply(); sendAttachments(); resize(); update();
    } else {
      statusText = 'Message not sent. Your text is still here.';
      update();
    }
  }
  const listen = (node, type, handler) => node.addEventListener(type, handler, { signal: listeners.signal });
  listen(attach, 'click', () => picker.click());
  listen(picker, 'change', () => { queue.enqueue([...picker.files]); picker.value = ''; input.focus(); });
  listen(input, 'input', () => {
    choice.hidden = true; statusText = ''; syncMentions(); resize(); update();
  });
  listen(input, 'keydown', e => {
    if (mentionPopover && !mentionPopover.hidden) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        mentionActive = (mentionActive + step + mentionItems.length) % mentionItems.length;
        renderMentions();
        return;
      }
      if ((e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) && !e.isComposing) {
        e.preventDefault();
        chooseMention(mentionItems[mentionActive]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault(); hideMentions(); return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !window.matchMedia('(pointer: coarse)').matches) {
      e.preventDefault(); void send();
    }
  });
  listen(input, 'focus', () => clearTimeout(mentionTimer));
  listen(input, 'blur', () => {
    mentionTimer = setTimeout(hideMentions, 120);
  });
  listen(input, 'paste', e => {
    const files = clipboardImages(e.clipboardData);
    if (!files.length) return;
    e.preventDefault(); queue.enqueue(files);
  });
  listen(sendButton, 'click', () => { void send(); });
  listen(document.querySelector('#send-message'), 'click', () => { void send('message'); });
  listen(document.querySelector('#send-txt'), 'click', () => { void send('txt'); });
  if (replyCancel) listen(replyCancel, 'click', () => { clearReply(); input.focus(); });
  const unsubscribe = locale.subscribe(() => {
    renderAttachments(); renderReply(); update();
  });
  renderReply();
  update();
  return {
    enqueueFiles: queue.enqueue,
    update,
    setReply,
    dispose() {
      listeners.abort(); unsubscribe(); queue.dispose();
      clearTimeout(mentionTimer);
      hideMentions();
    },
  };
}
export function installFileDrop(enqueue) {
  const overlay = document.querySelector('#drop-overlay'), controller = new AbortController();
  let depth = 0;
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  const listen = (type, handler) => window.addEventListener(type, handler, { signal: controller.signal });
  listen('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); depth++; if (!isModalOpen()) overlay.hidden = false; });
  listen('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = isModalOpen() ? 'none' : 'copy'; });
  listen('dragleave', e => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) overlay.hidden = true; });
  listen('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; overlay.hidden = true; if (!isModalOpen()) enqueue([...e.dataTransfer.files]); });
  listen('blur', () => { depth = 0; overlay.hidden = true; });
  listen('dragend', () => { depth = 0; overlay.hidden = true; });
  return () => controller.abort();
}
