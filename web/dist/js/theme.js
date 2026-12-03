import { ref } from './state.js';

const THEME_KEY = 'localchat.theme';
export const THEMES = ['light', 'dark', 'system'];
export const theme = ref('system');

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function resolved(mode) {
  return mode === 'dark' || (mode === 'system' && Boolean(media?.matches)) ? 'dark' : 'light';
}

export function applyTheme(mode = theme.value) {
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved(mode));
  root.setAttribute('data-theme-mode', mode);
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content',
    resolved(mode) === 'dark' ? '#151A1F' : '#F7F8FA',
  );
}

export function setTheme(next) {
  if (!THEMES.includes(next)) return;
  theme.value = next;
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* The choice still applies to this page. */
  }
}

export function initTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (THEMES.includes(saved)) theme.value = saved;
  } catch {
    /* Default to System. */
  }
  applyTheme();
  const onChange = () => {
    if (theme.value === 'system') applyTheme('system');
  };
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
}
