import { ref } from './state.js';
import { initializeLocale, locale, t, notice } from './i18n.js';
import { useWebSocket } from './websocket.js';
import { useUpload } from './files.js';
import { createComposer, installFileDrop } from './composer.js';
import { createMessageView, renderTransfers } from './message-view.js';
import { validName, showNameDialog, showSettings } from './settings.js';
import { createDeviceSidebar } from './sidebar.js';
import { createToaster } from './toast.js';
import { diffPresence } from './presence.js';
import { initTheme } from './theme.js';
import { icon, translate, closeModal } from './ui.js';

const disposeTheme = initTheme();
initializeLocale();
translate();

let saved = '';
try { saved = localStorage.getItem('localchat.username') || ''; } catch { /* Page-only identity. */ }
const username = ref(validName(saved) ? saved : '');
const info = { version: '', lanAddresses: [] };
const sharedIds = new Set();
let client, uploads, composer, messages, sidebar, toaster, settings;
let frame;
let previousPresence = null;

function schedule() {
  if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(); });
}

function saveName(name) {
  username.value = name;
  try {
    localStorage.setItem('localchat.username', name);
  } catch {
    /* Keep old keys so existing preferences survive the rename. */
  }
}

client = useWebSocket(username, {
  changed: schedule,
  messageReceived(message) {
    if (message.file) sharedIds.add(message.file.id);
    messages?.append(message);
  },
});
messages = createMessageView(client.ownIds, {
  getUsername: () => username.value,
  onReply: message => composer?.setReply(message),
  onNotice: text => toaster?.show(text, 'info'),
});
uploads = useUpload(username, client.clientId, schedule);
toaster = createToaster(document.querySelector('#toast-root'));
sidebar = createDeviceSidebar({
  client,
  username,
  onRename: () => { showNameDialog(username, saveName); },
});

function report(error) {
  uploads.error.value = error;
  schedule();
}

function uploadFiles(files) {
  if (!username.value || client.state.value !== 'connected') {
    report('Connect to EasyLAN before sending files.');
    return [];
  }
  return uploads.addFiles(files);
}

composer = createComposer({
  connected: () => client.state.value === 'connected',
  sendText: client.sendText,
  uploadFiles,
  waitForSession: uploads.waitForSession,
  report,
  mentions: () => client.devices.value,
  ownId: () => client.clientId.value,
});
const disposeDrop = installFileDrop(composer.enqueueFiles);

const settingsButton = document.querySelector('#settings-button');
const connectionStatus = document.querySelector('#connection-status');
const connectionLabel = document.querySelector('#connection-label');
const errorBanner = document.querySelector('#error-banner');
const connectionBanner = document.querySelector('#connection-banner');
const connectionBannerText = document.querySelector('#connection-banner-text');
const roomSubtitle = document.querySelector('#room-subtitle');
const transferPanel = document.querySelector('#transfer-panel');
const transferTray = document.querySelector('#transfer-tray');
const transferCount = document.querySelector('#transfer-count');

settingsButton.append(icon('settings'));
document.querySelector('#error-icon').append(icon('alert'));
document.querySelector('#error-banner button').append(icon('x'));
document.querySelector('#drop-icon').append(icon('folder'));

const events = new AbortController();
settingsButton.addEventListener('click', () => {
  settings = showSettings({
    username,
    saveName,
    client,
    info,
    onClose: () => sidebar.refresh(),
  });
}, { signal: events.signal });
document.querySelector('#error-banner button').addEventListener('click', () => {
  client.error.value = '';
  uploads.error.value = '';
  schedule();
}, { signal: events.signal });

const STATE_LABELS = {
  connected: 'Connected',
  connecting: 'Connecting',
  reconnecting: 'Reconnecting…',
  disconnected: 'Disconnected',
};

function updateConnection(state) {
  const label = t(STATE_LABELS[state] || 'Disconnected');
  const attempt = client.retries.value;
  const title = attempt > 0 && state !== 'connected'
    ? `${label} · ${t('Reconnect attempt {count}', { count: attempt })}`
    : label;
  connectionStatus.className = `connection-status ${state}`;
  connectionLabel.textContent = label;
  connectionStatus.setAttribute('aria-label', title);
  connectionStatus.title = title;
}

function updateRoom(state, devices) {
  if (!username.value) {
    roomSubtitle.textContent = t('Choose a device name to join this network.');
    return;
  }
  if (state !== 'connected') {
    roomSubtitle.textContent = t('Offline · messages stay on this page');
    return;
  }
  roomSubtitle.textContent = devices.length > 1
    ? t('{count} devices online', { count: devices.length })
    : t('Only you are online');
}

function updateBanner(state) {
  if (!username.value || state === 'connected') {
    connectionBanner.hidden = true;
    return;
  }
  connectionBanner.hidden = false;
  connectionBanner.dataset.state = state;
  connectionBannerText.textContent = state === 'connecting'
    ? t('Connecting to EasyLAN…')
    : state === 'reconnecting'
      ? t('Connection lost. Reconnecting… You can keep typing.')
      : t('Disconnected. EasyLAN will keep retrying in the background.');
}

function updatePresence(devices) {
  const state = client.state.value;
  if (state !== 'connected') {
    previousPresence = null;
    return;
  }
  if (previousPresence) {
    const { joined, left } = diffPresence(previousPresence, devices, client.clientId.value);
    for (const device of joined) toaster.show(t('{name} joined', { name: device.username }), 'join');
    for (const device of left) toaster.show(t('{name} left', { name: device.username }), 'leave');
  }
  previousPresence = devices.map(device => ({ ...device }));
}

function update() {
  const state = client.state.value;
  const devices = client.devices.value;
  updateConnection(state);
  updateRoom(state, devices);
  updateBanner(state);

  const error = client.error.value || uploads.error.value;
  errorBanner.hidden = !error;
  errorBanner.querySelector('.error-text').textContent = error ? notice(error) : '';

  sidebar.update();
  messages.updateEmpty({ online: devices.length, connected: state === 'connected' });
  composer.update();

  const visibleUploads = uploads.uploads.value.filter(upload => !(upload.status === 'completed' && sharedIds.has(upload.fileId)));
  transferPanel.hidden = !visibleUploads.length;
  transferCount.textContent = visibleUploads.length ? String(visibleUploads.length) : '';
  renderTransfers(transferTray, uploads.uploads.value, uploads, sharedIds);
  for (const upload of [...uploads.uploads.value]) {
    if (upload.status === 'completed' && sharedIds.has(upload.fileId)) uploads.dismiss(upload);
  }

  if (settings?.panel.isConnected) settings.update();
  updatePresence(devices);
}

const unsubscribe = locale.subscribe(() => {
  translate();
  messages.refresh();
  update();
});
const infoController = new AbortController();
void fetch('/api/info', { signal: infoController.signal }).then(async response => {
  if (!response.ok) return;
  const result = await response.json();
  if (['EasyLAN', 'LocalChat'].includes(result.name) && typeof result.version === 'string') info.version = result.version;
  if (Array.isArray(result.lanAddresses)) info.lanAddresses = result.lanAddresses.filter(value => typeof value === 'string');
  schedule();
}).catch(() => {
  /* Chat stays usable without About metadata. */
});

update();
if (!username.value) showNameDialog(username, saveName);

function dispose() {
  cancelAnimationFrame(frame);
  events.abort();
  infoController.abort();
  unsubscribe();
  disposeTheme();
  disposeDrop();
  closeModal();
  composer.dispose();
  uploads.dispose();
  messages.dispose();
  sidebar.dispose();
  toaster.dispose();
  client.dispose();
}

window.addEventListener('pagehide', dispose, { once: true });
// A BFCache restore must establish a fresh temporary session, just like refresh.
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
