import { el } from './ui.js';

const LIFETIME = 3400;
const MAX_VISIBLE = 3;

export function createToaster(root) {
  const timers = new Set();
  function show(text, kind = 'join') {
    if (!root) return;
    const node = el('div', { class: `toast ${kind}` },
      el('span', { class: 'toast-dot', 'aria-hidden': 'true' }),
      el('span', { class: 'toast-text', text }));
    root.append(node);
    while (root.children.length > MAX_VISIBLE) root.firstElementChild.remove();
    const timer = setTimeout(() => {
      timers.delete(timer);
      node.remove();
    }, LIFETIME);
    timers.add(timer);
  }
  function dispose() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    root?.replaceChildren();
  }
  return { show, dispose };
}
