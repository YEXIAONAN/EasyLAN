import { LANGUAGES, locale, setLocale, t } from './i18n.js';
import { SOUND_PRESETS } from './notifications.js';
import { REPOSITORY_URL } from './config.js';
import { THEMES, theme, setTheme } from './theme.js';
import { el, icon, button, modal, avatar, copyText } from './ui.js';

export function validName(name) {
  return name.trim().length > 0 && [...name].length <= 32 && !/[\u0000-\u001f\u007f-\u009f]/.test(name);
}

function ownDevice(client) {
  return client.devices.value.find(device => device.id === client.clientId.value);
}

function connectionKey(state) {
  return { connected: 'Connected', connecting: 'Connecting', reconnecting: 'Reconnecting…', disconnected: 'Disconnected' }[state] || 'Disconnected';
}

export function showNameDialog(username, save) {
  const dialog = modal({ title: t('Welcome to EasyLAN'), className: 'name-dialog', required: true });
  const input = el('input', {
    id: 'device-name',
    class: 'input',
    autocomplete: 'nickname',
    maxlength: '32',
    spellcheck: 'false',
    placeholder: t('e.g. Waiting or Server-01'),
    'aria-describedby': 'name-hint',
  });
  input.value = username.value;
  const hint = el('p', { id: 'name-hint', class: 'input-hint', i18n: 'Saved in this browser. No account required.' });
  const form = el('form', {
    onsubmit: event => {
      event.preventDefault();
      if (!validName(input.value.trim())) {
        hint.textContent = t('Use 1–32 characters, without control characters.');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      save(input.value.trim());
      dialog.close();
      document.querySelector('#draft').focus();
    },
  },
  el('label', { for: 'device-name', class: 'field-label', i18n: 'Device name' }),
  input,
  hint,
  el('button', { class: 'button primary block', type: 'submit', i18n: 'Enter EasyLAN' }));

  dialog.body.append(
    el('div', { class: 'name-brand' },
      el('img', { src: '/logo.svg', width: '38', height: '38', alt: '' }),
      el('span', {}, 'Easy', el('span', { class: 'brand-lan', text: 'LAN' }))),
    el('p', { class: 'name-intro', i18n: 'Choose a name to identify this browser on your local network.' }),
    form,
  );
  return dialog;
}

function section(title, ...content) {
  return el('section', { class: 'settings-section' },
    el('h3', { class: 'settings-section-title', i18n: title }),
    ...content);
}

function row(label, value) {
  return el('div', { class: 'settings-row' },
    el('span', { i18n: label }),
    value);
}

export function showSettings({ username, saveName, client, info, onClose }) {
  const dialog = modal({
    title: t('Settings'),
    className: 'settings-sheet',
    drawer: true,
    onClose: () => {
      unsubscribe();
      onClose?.();
    },
  });
  let unsubscribe = () => {};

  const profileAvatar = avatar(username.value || '?', 'avatar-lg');
  const nameInput = el('input', {
    id: 'settings-name',
    class: 'input',
    autocomplete: 'nickname',
    maxlength: '32',
    spellcheck: 'false',
  });
  nameInput.value = username.value;
  const nameStatus = el('p', { class: 'settings-status', role: 'status', hidden: true });
  const saveButton = button('Save', () => {}, 'button primary');
  const nameForm = el('form', {
    class: 'settings-name-field',
    onsubmit: event => {
      event.preventDefault();
      const name = nameInput.value.trim();
      nameStatus.hidden = false;
      if (!validName(name)) {
        nameStatus.textContent = t('Use 1–32 characters, without control characters.');
        nameInput.setAttribute('aria-invalid', 'true');
        nameInput.focus();
        return;
      }
      saveName(name);
      nameInput.setAttribute('aria-invalid', 'false');
      nameStatus.textContent = t('Saved');
      profileAvatar.className = avatar(name, 'avatar-lg').className;
      profileAvatar.textContent = avatar(name, 'avatar-lg').textContent;
      update();
    },
  },
  el('label', { for: 'settings-name', class: 'field-label', i18n: 'Device name' }),
  el('div', { class: 'settings-name-row' }, nameInput, saveButton),
  el('p', { class: 'settings-hint', i18n: 'Saved in this browser. No account required.' }),
  nameStatus);
  saveButton.type = 'submit';

  const themeGroup = el('div', { class: 'segmented', role: 'group', label: 'Theme' });
  const themeButtons = new Map();
  for (const mode of THEMES) {
    const label = mode === 'light' ? 'Light' : mode === 'dark' ? 'Dark' : 'System';
    const iconName = mode === 'light' ? 'sun' : mode === 'dark' ? 'moon' : 'monitor';
    const node = el('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { setTheme(mode); update(); } },
      icon(iconName), el('span', { i18n: label }));
    node.dataset.mode = mode;
    themeButtons.set(mode, node);
    themeGroup.append(node);
  }

  const language = el('select', { id: 'language-select', onchange: event => setLocale(event.target.value) },
    ...LANGUAGES.map(item => el('option', { value: item.id, text: item.label })));
  language.value = locale.value;

  const channels = [];
  for (const kind of ['receive', 'send']) {
    const label = kind === 'receive' ? 'Receive sound' : 'Send sound';
    const toneLabel = kind === 'receive' ? 'Receive sound tone' : 'Send sound tone';
    const previewLabel = kind === 'receive' ? 'Preview receive sound' : 'Preview send sound';
    const enabled = () => kind === 'receive' ? client.soundEnabled.value : client.sentSoundEnabled.value;
    const tone = () => kind === 'receive' ? client.receivedTone.value : client.sentTone.value;
    const switchLabel = el('span', { class: 'switch-label' });
    const toggle = el('button', {
      class: 'switch',
      type: 'button',
      role: 'switch',
      label,
      'aria-checked': 'false',
      onclick: () => {
        if (kind === 'receive') client.setSoundEnabled(!enabled());
        else client.setSentSoundEnabled(!enabled());
        update();
      },
    }, el('span', { class: 'switch-track' }, el('span', { class: 'switch-knob' })), switchLabel);
    const tones = el('select', { id: `${kind}-tone`, onchange: event => client.setTone(kind, event.target.value) },
      ...SOUND_PRESETS.map(preset => el('option', { value: preset.id, i18n: preset.label })));
    tones.value = tone();
    const preview = el('button', {
      class: 'icon-button',
      type: 'button',
      label: previewLabel,
      onclick: () => client.previewSound(kind),
    }, icon('play'));
    channels.push({ kind, label, toneLabel, enabled, toggle, switchLabel, tones, preview });
  }

  const connectionDot = el('i', { class: 'status-dot', 'aria-hidden': 'true' });
  const connectionText = el('span');
  const connectionValue = el('span', { class: 'settings-status-value' }, connectionDot, connectionText);
  const versionValue = el('span', { class: 'settings-value' });
  const deviceIdValue = el('span', { class: 'settings-value mono' });
  const addressValue = el('span', { class: 'settings-value mono' });
  const addresses = el('div', { class: 'settings-stack' });
  const copyStatus = el('p', { class: 'settings-status', role: 'status', hidden: true });
  let addressFingerprint = '';

  function addressUrls() {
    const port = location.port || (location.protocol === 'https:' ? '443' : '80');
    return (Array.isArray(info.lanAddresses) ? info.lanAddresses : [])
      .filter(address => typeof address === 'string' && address)
      .map(address => `http://${address}:${port}`);
  }

  function renderAddresses() {
    const urls = addressUrls();
    const fingerprint = JSON.stringify(urls);
    if (fingerprint === addressFingerprint) return;
    addressFingerprint = fingerprint;
    addresses.replaceChildren();
    if (!urls.length) {
      addresses.append(el('p', { class: 'settings-hint', i18n: 'LAN address unavailable.' }));
      return;
    }
    for (const url of urls) {
      const copy = el('button', {
        class: 'icon-button',
        type: 'button',
        label: 'Copy address',
        onclick: async () => {
          try {
            await copyText(url);
            copyStatus.textContent = t('Copied.');
          } catch {
            copyStatus.textContent = t('Copy unavailable. Select the text to copy it.');
          }
          copyStatus.hidden = false;
        },
      }, icon('copy'));
      addresses.append(el('div', { class: 'settings-address' }, el('span', { text: url }), copy));
    }
  }

  dialog.body.append(
    section('Profile',
      el('div', { class: 'settings-profile' }, profileAvatar, nameForm)),
    section('Appearance',
      themeGroup,
      el('p', { class: 'settings-hint', i18n: 'System follows your device appearance.' }),
      el('div', { class: 'settings-row', style: 'margin-top:12px' },
        el('label', { for: 'language-select', i18n: 'Language' }),
        language)),
    section('Notifications', ...channels.flatMap(channel => [
      el('div', { class: 'settings-row' }, el('span', { i18n: channel.label }), channel.toggle),
      el('div', { class: 'settings-row settings-subrow' },
        el('label', { for: `${channel.kind}-tone`, i18n: channel.toneLabel }),
        el('div', { class: 'settings-tone' }, channel.tones, channel.preview)),
    ])),
    section('Device',
      row('Device ID', deviceIdValue),
      row('Local address', addressValue)),
    section('Connection',
      row('Connection status', connectionValue),
      row('Server', el('span', { class: 'settings-value', text: location.host })),
      addresses,
      el('p', { class: 'settings-hint', i18n: 'Share one of these addresses with another device on the same network.' }),
      copyStatus),
    section('About EasyLAN',
      el('div', { class: 'settings-profile' },
        el('img', { src: '/logo.svg', width: '38', height: '38', alt: '', style: 'border-radius:11px' }),
        el('div', { class: 'settings-name-field' },
          el('strong', { text: 'EasyLAN' }),
          el('p', { class: 'settings-hint', i18n: 'Same network. Chat and share.' }))),
      el('div', { style: 'margin-top:14px' },
        row('Version', versionValue),
        row('GitHub', el('a', { href: REPOSITORY_URL, target: '_blank', rel: 'noopener noreferrer' }, 'EasyLAN', icon('external'))))),
  );
  dialog.body.append(el('p', { class: 'settings-section-footer', i18n: 'Simple local chat. No accounts. No cloud.' }));
  dialog.body.append(el('p', { class: 'settings-section-footer', i18n: 'Changes are saved in this browser.' }));

  function update() {
    if (dialog.closed) return;
    dialog.heading.textContent = t('Settings');
    const state = client.state.value;
    const label = t(connectionKey(state));
    connectionText.textContent = label;
    connectionDot.className = `status-dot ${state}`;
    versionValue.textContent = info.version || t('Version unavailable');
    deviceIdValue.textContent = client.clientId.value ? `${client.clientId.value.slice(0, 8)}…` : '—';
    addressValue.textContent = client.ip.value || ownDevice(client)?.ip || '—';
    for (const [mode, node] of themeButtons) node.setAttribute('aria-pressed', String(theme.value === mode));
    for (const channel of channels) {
      const on = channel.enabled();
      channel.toggle.setAttribute('aria-checked', String(on));
      channel.switchLabel.textContent = t(on ? 'On' : 'Off');
      channel.preview.disabled = !on;
      channel.tones.value = channel.kind === 'receive' ? client.receivedTone.value : client.sentTone.value;
    }
    renderAddresses();
  }

  unsubscribe = theme.subscribe(update);
  update();
  return Object.assign(dialog, { update });
}
