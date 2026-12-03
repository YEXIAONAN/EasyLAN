import { t, locale } from './i18n.js';
import { el, icon, avatar } from './ui.js';

const COLLAPSE_KEY = 'localchat.sidebar';

function connectionLabel(state) {
  return t({ connected: 'Connected', connecting: 'Connecting', reconnecting: 'Reconnecting…', disconnected: 'Disconnected' }[state] || 'Disconnected');
}

function initialSource(name) {
  return [...String(name || '').trim()][0]?.toUpperCase() || '?';
}

export function createDeviceSidebar({ client, username, onRename }) {
  const app = document.querySelector('#app');
  const aside = document.querySelector('#sidebar');
  const backdrop = document.querySelector('#sidebar-backdrop');
  const mobileQuery = matchMedia('(max-width: 1023px)');
  const devicesButton = document.querySelector('#devices-button');
  const devicesButtonIcon = document.querySelector('#devices-button-icon');
  const deviceCount = document.querySelector('#device-count');
  const sideCount = document.querySelector('#sidebar-count');
  const online = document.querySelector('#sidebar-online');
  const connection = document.querySelector('#sidebar-connection');
  const list = document.querySelector('#device-list');
  const myAvatar = document.querySelector('#my-avatar');
  const myName = document.querySelector('#my-name');
  const myIp = document.querySelector('#my-ip');
  const rename = document.querySelector('#rename-button');
  const close = document.querySelector('#sidebar-close');
  const chat = document.querySelector('#chat-main');
  const controller = new AbortController();
  const seen = new Set();
  let collapsed = false;
  let open = false;
  let fingerprint = '';
  let firstRender = true;

  try {
    collapsed = localStorage.getItem(COLLAPSE_KEY) === 'collapsed';
  } catch {
    /* Expanded is a safe default. */
  }

  devicesButtonIcon.append(icon('users'));
  rename.append(icon('pencil'));
  close.append(icon('x'));

  function isMobile() {
    return mobileQuery.matches;
  }

  function rememberCollapsed() {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? 'collapsed' : 'expanded');
    } catch {
      /* Page-only preference. */
    }
  }

  function applyLayout() {
    const mobile = isMobile();
    if (!mobile) open = false;
    app.classList.toggle('sidebar-collapsed', !mobile && collapsed);
    app.classList.toggle('sidebar-open', mobile && open);
    aside.inert = mobile ? !open : collapsed;
    chat.inert = mobile && open;
    backdrop.hidden = !(mobile && open);
    devicesButton.setAttribute('aria-expanded', String(mobile ? open : !collapsed));
  }

  function setFocusAfterLayout(target) {
    requestAnimationFrame(() => target?.focus());
  }

  function toggle() {
    const mobile = isMobile();
    if (mobile) {
      open = !open;
      if (open) {
        applyLayout();
        setFocusAfterLayout(close);
      } else {
        const returnToDevices = document.activeElement === close || aside.contains(document.activeElement);
        applyLayout();
        if (returnToDevices) setFocusAfterLayout(devicesButton);
      }
      return;
    }
    const hadFocus = aside.contains(document.activeElement);
    collapsed = !collapsed;
    rememberCollapsed();
    applyLayout();
    if (collapsed && hadFocus) setFocusAfterLayout(devicesButton);
  }

  function closeMobile(returnFocus = true) {
    if (!open) return;
    open = false;
    applyLayout();
    if (returnFocus) setFocusAfterLayout(devicesButton);
  }

  devicesButton.addEventListener('click', toggle, { signal: controller.signal });
  backdrop.addEventListener('click', () => closeMobile(), { signal: controller.signal });
  close.addEventListener('click', () => closeMobile(), { signal: controller.signal });
  rename.addEventListener('click', () => onRename(), { signal: controller.signal });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      closeMobile();
    }
  }, { signal: controller.signal });

  const onViewportChange = () => {
    if (!isMobile()) open = false;
    applyLayout();
  };
  mobileQuery.addEventListener('change', onViewportChange);
  applyLayout();

  function setAvatar(node, name) {
    const next = avatar(name || '?', 'avatar-lg');
    node.className = next.className;
    node.textContent = next.textContent;
  }

  function deviceRow(device, own) {
    const isNew = !firstRender && !seen.has(device.id);
    const row = el('li', {
      class: `device-row${own ? ' is-own' : ''}${isNew ? ' is-new' : ''}`,
      'aria-label': `${device.username}, ${device.ip}${own ? `, ${t('You')}` : ''}`,
    },
    avatar(device.username, 'avatar-sm'),
    el('div', { class: 'device-identity' },
      el('div', { class: 'device-name' },
        el('span', { text: device.username }),
        own && el('span', { class: 'device-you', i18n: 'You' })),
      el('small', { class: 'device-ip', text: device.ip })),
    el('span', { class: 'device-presence', title: t('Online'), 'aria-hidden': 'true' },
      el('i', { class: 'status-dot connected' })));
    return row;
  }

  function renderDevices(devices, state) {
    list.replaceChildren();
    const selfName = username.value.trim();
    if (!selfName) {
      list.append(el('li', { class: 'sidebar-empty' },
        el('strong', { i18n: 'Set your name to join' }),
        el('span', { i18n: 'Choose a name to identify this browser on your network.' })));
      firstRender = false;
      return;
    }
    if (!devices.length && state !== 'connected') {
      list.append(el('li', { class: 'device-skeleton', 'aria-hidden': 'true' },
        el('span', { class: 'skeleton-row' }),
        el('span', { class: 'skeleton-row' }),
        el('span', { class: 'skeleton-row' })));
      list.append(el('li', { class: 'sidebar-note', text: t(state === 'connecting' ? 'Connecting to EasyLAN…' : 'Waiting for the connection to return…') }));
      firstRender = false;
      return;
    }
    if (!devices.length) {
      list.append(el('li', { class: 'sidebar-empty' },
        el('strong', { i18n: 'No devices online yet.' }),
        el('span', { i18n: 'Open this address on another device to connect.' })));
      firstRender = false;
      return;
    }
    const ordered = [...devices].sort((a, b) => {
      const ownA = a.id === client.clientId.value;
      const ownB = b.id === client.clientId.value;
      if (ownA !== ownB) return ownA ? -1 : 1;
      return a.username.localeCompare(b.username) || a.id.localeCompare(b.id);
    });
    for (const device of ordered) {
      list.append(deviceRow(device, device.id === client.clientId.value));
    }
    for (const device of devices) seen.add(device.id);
    if (devices.length === 1) {
      list.append(el('li', { class: 'sidebar-note' },
        el('span', { i18n: 'Open this address on another device:' }), ' ',
        el('span', { text: location.host })));
    }
    firstRender = false;
  }

  function update() {
    const state = client.state.value;
    const devices = client.devices.value;
    const selfName = username.value.trim();
    const own = devices.find(device => device.id === client.clientId.value);
    const ip = client.ip.value || own?.ip || '';
    const label = connectionLabel(state);

    deviceCount.textContent = t('{count} online', { count: devices.length });
    sideCount.textContent = String(devices.length);
    online.textContent = String(devices.length);
    connection.textContent = label;
    connection.className = `sidebar-status-value ${state}`;
    setAvatar(myAvatar, selfName || '?');
    myName.textContent = selfName || t('Set your name');
    myIp.textContent = ip || t('No connection yet');
    myName.title = selfName;
    myIp.title = ip;

    const next = JSON.stringify([
      locale.value,
      state,
      client.clientId.value,
      selfName,
      ip,
      devices.map(device => [device.id, device.username, device.ip]),
    ]);
    if (next === fingerprint) return;
    fingerprint = next;
    renderDevices(devices, state);
  }

  function dispose() {
    controller.abort();
    mobileQuery.removeEventListener('change', onViewportChange);
    aside.inert = false;
    chat.inert = false;
    app.classList.remove('sidebar-open', 'sidebar-collapsed');
  }

  return { update, refresh: applyLayout, close: closeMobile, dispose };
}
