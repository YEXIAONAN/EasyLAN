import { groupMessages, presentText, messageTime } from './messages.js';
import { t, systemMessage, notice } from './i18n.js';
import { formatBytes } from './format.js';
import { el, icon, button, avatar, fileBadge } from './ui.js';
import { describeFile } from './file-types.js';
import { splitMentions, mentionsName } from './mentions.js';
import { showMessageMenu, closeMessageMenu } from './message-menu.js';
import { canPreview, fileUrl, showPreview, downloadFile } from './preview.js';

function timeParts(message) {
  const timestamp = message.timestamp || 0;
  const date = new Date(timestamp * 1000);
  const valid = Boolean(message.timestamp) && !Number.isNaN(date.getTime());
  return {
    label: messageTime(message),
    title: valid ? date.toLocaleString() : '',
    iso: valid ? date.toISOString() : '',
  };
}

function actionLink(label, iconName, href, download, onclick, primary = false) {
  return el('a', {
    class: `file-action${primary ? ' primary' : ''}`,
    href,
    download,
    onclick,
  }, icon(iconName), el('span', { i18n: label }));
}

function actionButton(label, iconName, onclick) {
  return el('button', { class: 'file-action', type: 'button', onclick }, icon(iconName), el('span', { i18n: label }));
}

export function createMessageView(ownIds, {
  getUsername = () => '',
  onReply = () => {},
  onNotice = () => {},
} = {}) {
  const container = document.querySelector('#messages');
  const stream = document.querySelector('#message-stream');
  const empty = document.querySelector('#empty-state');
  const emptyHint = document.querySelector('#empty-hint');
  const newButton = document.querySelector('#new-messages');
  let last, unread = 0, following = true;
  const controller = new AbortController();
  const timers = new Set();
  const systemNodes = [];
  const messageNodes = new Map();

  function nearBottom() {
    return container.scrollHeight - container.scrollTop - container.clientHeight < 110;
  }

  function bottom(smooth = false) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    container.scrollTo({ top: container.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' });
    unread = 0;
    following = true;
    newButton.hidden = true;
  }

  function updateUnread() {
    newButton.hidden = !unread;
    newButton.textContent = t(unread === 1 ? '{count} new message' : '{count} new messages', { count: unread }) + ' ↓';
  }

  container.addEventListener('scroll', () => {
    following = nearBottom();
    if (following && unread) {
      unread = 0;
      updateUnread();
    }
  }, { signal: controller.signal, passive: true });
  newButton.addEventListener('click', () => bottom(true), { signal: controller.signal });
  window.addEventListener('resize', () => { if (following) bottom(); }, { signal: controller.signal });

  function markUnavailable(stateNode, stateLabel, error) {
    return message => {
      stateNode.className = 'file-state danger';
      stateLabel.dataset.i18n = 'Unavailable';
      stateLabel.textContent = t('Unavailable');
      error.textContent = notice(message);
      error.hidden = false;
    };
  }

  function fileMessage(message) {
    const file = message.file;
    const info = describeFile(file.name);
    const error = el('p', { class: 'transfer-error', role: 'alert', hidden: true });
    const stateLabel = el('span', { i18n: 'Ready' });
    const stateNode = el('span', { class: 'file-state' },
      el('i', { class: 'status-dot', 'aria-hidden': 'true' }), stateLabel);
    const fail = markUnavailable(stateNode, stateLabel, error);
    const download = actionLink('Download', 'download', fileUrl(file), file.name, event => {
      event.preventDefault();
      void downloadFile(file, fail);
    }, true);

    const meta = el('small', {},
      el('span', { text: formatBytes(file.size) }),
      el('span', { text: ' · ' }),
      el('span', { i18n: info.label }),
      info.extension && el('span', { text: ` · ${info.extension}` }));

    if (file.previewType === 'image') {
      const image = el('img', {
        src: `${fileUrl(file)}/preview`,
        alt: file.name,
        loading: 'lazy',
        decoding: 'async',
      });
      const open = el('button', {
        class: 'image-open',
        type: 'button',
        'aria-label': t('View image {name}', { name: file.name }),
        onclick: () => showPreview(file),
      }, image);
      image.addEventListener('load', () => { if (following) bottom(); }, { signal: controller.signal });
      image.addEventListener('error', () => {
        open.hidden = true;
        error.textContent = t('Preview unavailable. You can still download this file.');
        error.hidden = false;
      }, { signal: controller.signal });
      return el('div', { class: 'image-message' }, open,
        el('div', { class: 'image-caption' },
          el('span', { text: file.name, title: file.name }),
          download),
        error);
    }

    const actions = el('div', { class: 'file-actions' },
      canPreview(file) && actionButton('Preview', 'eye', () => showPreview(file)),
      download);

    return el('div', { class: 'file-message' },
      el('div', { class: 'file-heading' },
        fileBadge(info.kind),
        el('div', { class: 'file-details' },
          el('strong', { text: file.name, title: file.name }),
          meta)),
      el('div', { class: 'file-footer' }, stateNode, actions),
      error);
  }

  function appendMentions(node, text) {
    for (const token of splitMentions(text)) {
      if (token.type === 'mention') node.append(el('span', { class: 'mention', text: token.text }));
      else node.append(token.text);
    }
  }

  function replyQuote(reply) {
    if (!reply?.id || !reply.username) return null;
    return el('button', {
      class: 'reply-quote',
      type: 'button',
      'aria-label': t('Go to replied message from {name}', { name: reply.username }),
      onclick: () => jumpTo(reply.id),
    },
    el('span', { class: 'reply-author', text: reply.username }),
    el('span', { class: 'reply-excerpt', text: reply.excerpt || '' }));
  }

  function textMessage(message) {
    const presented = presentText(message.content || '');
    const long = message.content.length > 1000 || message.content.split('\n').length > 12;
    const content = el(presented.code ? 'pre' : 'div', {
      class: `message-content${presented.code ? ' code-content' : ''}${long ? ' collapsed' : ''}`,
    });
    if (presented.code) content.textContent = presented.text;
    else appendMentions(content, presented.text);

    const bubble = el('div', { class: `text-message${presented.code ? ' code-message' : ''}` });
    const quote = message.replyTo && replyQuote(message.replyTo);
    if (quote) bubble.append(quote);
    if (presented.code) {
      bubble.append(
        el('div', { class: 'code-toolbar' }, el('span', { text: presented.language })),
        content,
      );
    } else {
      bubble.append(content);
      if (mentionsName(presented.text, getUsername())) bubble.classList.add('mentions-me');
    }

    if (long) {
      const expand = button('Show more', () => {
        const collapsed = content.classList.toggle('collapsed');
        expand.dataset.i18n = collapsed ? 'Show more' : 'Collapse';
        expand.textContent = t(expand.dataset.i18n);
        expand.setAttribute('aria-expanded', String(!collapsed));
      }, 'text-button show-more');
      expand.setAttribute('aria-expanded', 'false');
      bubble.append(expand);
    }
    return bubble;
  }

  function jumpTo(id) {
    const target = messageNodes.get(id);
    if (!target) {
      onNotice(t('Original message is no longer available in this session.'));
      return;
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    target.classList.add('is-highlighted');
    const timer = setTimeout(() => {
      timers.delete(timer);
      target.classList.remove('is-highlighted');
    }, 1600);
    timers.add(timer);
  }

  function copyContent(message) {
    return message.type === 'text' ? (message.content || '') : (message.file?.name || '');
  }

  function append(message) {
    const own = ownIds.value.has(message.clientId || '');
    const follow = own || following;
    if (message.type === 'system') {
      const node = el('div', { class: 'system-message', text: systemMessage(message.content) });
      // Keep the first-run hero centered: system notices sit above it until the
      // first real message hides the empty state, then follow the stream.
      if (empty.hidden) stream.append(node); else stream.insertBefore(node, empty);
      systemNodes.push({ node, content: message.content });
      last = undefined;
      if (follow) requestAnimationFrame(() => { if (following) bottom(); });
      return;
    }

    empty.hidden = true;
    const same = last && groupMessages([last.message, message], ownIds.value).length === 1;
    if (!same) {
      const time = timeParts(message);
      const timeNode = el('time', { class: 'group-time', text: time.label, datetime: time.iso, title: time.title });
      const bubbles = el('div', { class: 'message-bubbles' });
      const body = el('div', { class: 'message-group-body' },
        el('div', { class: 'group-meta' },
          el('span', { text: message.username || '?' }),
          own && el('span', { class: 'meta-you', i18n: 'You' })),
        bubbles,
        timeNode);
      const group = el('article', { class: `message-group${own ? ' own' : ''}` },
        !own && avatar(message.username || '?', 'message-avatar'),
        body);
      stream.append(group);
      last = { message, bubbles, time: timeNode };
    }

    const contentNode = message.type === 'text' ? textMessage(message) : message.file && fileMessage(message);
    const item = el('div', { class: 'message-item' }, contentNode);
    if (message.id) {
      item.dataset.messageId = message.id;
      messageNodes.set(message.id, item);
    }
    const trigger = el('button', {
      class: 'message-action-trigger',
      type: 'button',
      label: 'Message actions',
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      onclick: () => showMessageMenu({
        trigger,
        own,
        text: copyContent(message),
        onReply: () => onReply(message),
      }),
    }, icon('more'));
    item.append(trigger);
    last.bubbles.append(item);
    const time = timeParts(message);
    last.time.textContent = time.label;
    last.time.setAttribute('datetime', time.iso);
    last.time.title = time.title;
    last.message = message;

    if (follow) requestAnimationFrame(() => { if (following) bottom(); });
    else { unread += 1; updateUnread(); }
  }

  function updateEmpty({ online = 0, connected = true } = {}) {
    if (!emptyHint) return;
    emptyHint.textContent = !connected
      ? t('Messages will appear when the connection is restored.')
      : online > 1
        ? t('Send a message or drop a file to share with this network.')
        : t('Open EasyLAN on another device to start chatting.');
  }

  function refresh() {
    for (const { node, content } of systemNodes) node.textContent = systemMessage(content);
    updateUnread();
  }

  return {
    append,
    refresh,
    bottom,
    updateEmpty,
    dispose() {
      controller.abort();
      closeMessageMenu();
      messageNodes.clear();
      for (const timer of timers) clearTimeout(timer);
    },
  };
}

const STATUS_LABELS = {
  queued: 'Queued',
  uploading: 'Uploading',
  paused: 'Paused',
  completing: 'Finishing',
  completed: 'Completed',
  failed: 'Failed',
  cancelling: 'Cancelling',
  cancelled: 'Cancelled',
};

export function renderTransfers(container, uploads, controls, sharedIds = new Set()) {
  const visible = uploads.filter(upload => !(upload.status === 'completed' && sharedIds.has(upload.fileId)));
  container.hidden = !visible.length;
  // Only update changed cards. Preserve focus when progress arrives mid-click.
  const existing = new Map([...container.children].map(node => [node.dataset.key, node]));
  for (const upload of visible) {
    let card = existing.get(upload.key);
    const statusLabel = t(STATUS_LABELS[upload.status] || upload.status);
    const fingerprint = JSON.stringify([upload.status, upload.uploadedBytes, upload.speed, upload.error, statusLabel]);
    if (card?.dataset.fingerprint === fingerprint) {
      existing.delete(upload.key);
      continue;
    }
    const focusedAction = card?.contains(document.activeElement) ? document.activeElement.dataset.action : '';
    if (!card) {
      card = el('article', { 'data-key': upload.key });
      container.append(card);
    }
    existing.delete(upload.key);
    card.dataset.fingerprint = fingerprint;
    card.className = `transfer-card ${upload.status}`;

    const size = upload.file.size;
    const progress = size ? Math.floor(upload.uploadedBytes / size * 100) : upload.status === 'completed' ? 100 : 0;
    const working = !['completed', 'cancelled'].includes(upload.status);
    const seconds = upload.speed > 0 ? Math.ceil((size - upload.uploadedBytes) / upload.speed) : 0;
    const eta = upload.status === 'uploading'
      ? (seconds > 60 ? t('{minutes}m left', { minutes: Math.ceil(seconds / 60) }) : seconds > 0 ? t('{seconds}s left', { seconds }) : t('Estimating…'))
      : '';
    const speed = upload.status === 'uploading' && upload.speed > 0 ? `${formatBytes(upload.speed)}/s` : '';
    const detail = [
      `${formatBytes(upload.uploadedBytes)} / ${formatBytes(size)}`,
      speed,
      eta,
    ].filter(Boolean).join(' · ');

    const actions = [];
    function action(label, method, danger = false) {
      const node = el('button', { class: `text-button${danger ? ' danger' : ''}`, type: 'button', i18n: label });
      node.dataset.action = method;
      node.addEventListener('click', () => controls[method](upload));
      actions.push(node);
    }
    if (['queued', 'uploading'].includes(upload.status)) action('Pause', 'pause');
    if (upload.status === 'paused') action('Resume', 'resume');
    if (upload.status === 'failed') action('Retry', 'resume');
    if (['queued', 'uploading', 'paused', 'failed'].includes(upload.status)) action('Cancel', 'cancel', true);
    if (['completed', 'cancelled'].includes(upload.status)) {
      const dismiss = el('button', {
        class: 'icon-button',
        type: 'button',
        label: 'Dismiss transfer',
        onclick: () => controls.dismiss(upload),
      }, icon('x'));
      dismiss.dataset.action = 'dismiss';
      actions.push(dismiss);
    }

    const info = describeFile(upload.file.name);
    const progressBar = working || upload.status === 'completed'
      ? el('div', {
        class: 'transfer-progress',
        role: 'progressbar',
        'aria-label': t('Upload {name}', { name: upload.file.name }),
        'aria-valuenow': String(progress),
        'aria-valuemin': '0',
        'aria-valuemax': '100',
      }, el('div', { style: `width:${progress}%` }))
      : null;

    card.replaceChildren(
      el('div', { class: 'transfer-head' },
        fileBadge(info.kind),
        el('div', { class: 'transfer-details' },
          el('strong', { text: upload.file.name, title: upload.file.name }),
          el('small', { text: detail })),
        el('span', { class: 'transfer-percent', text: `${progress}%` })),
      progressBar,
      el('div', { class: 'transfer-footer' },
        el('span', { class: 'transfer-state' },
          el('i', { class: 'status-dot', 'aria-hidden': 'true' }),
          el('span', { text: statusLabel })),
        el('div', { class: 'transfer-actions' }, ...actions)),
      upload.error && el('p', { class: 'transfer-error', role: 'alert', text: notice(upload.error) }),
    );

    if (focusedAction) {
      (card.querySelector(`[data-action="${focusedAction}"]`) || card.querySelector('[data-action]'))?.focus();
    }
  }
  for (const node of existing.values()) node.remove();
}
