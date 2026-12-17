// Apply the device's preference before the first paint. Account data is unchanged.
(() => {
  const key = 'mpl-display-theme';
  const root = document.documentElement;
  const valid = value => value === 'dark' || value === 'light';
  function apply(mode, save = false) {
    root.dataset.theme = mode;
    const button = document.getElementById('themeToggle');
    if (button) {
      button.setAttribute('aria-checked', String(mode === 'dark'));
      button.title = mode === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
    }
    if (save) {
      try { localStorage.setItem(key, mode); } catch { /* Still works for this tab. */ }
    }
  }
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Use the existing light theme. */ }
  apply(valid(saved) ? saved : 'light');
  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    const button = document.getElementById('themeToggle');
    if (!button) return;
    button.addEventListener('click', () => {
      apply(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
      // The shared helper records only explicit actions from consenting members.
      import('./usage.js').then(({ trackFeatureUsage }) => trackFeatureUsage('display-theme', 'run')).catch(() => {});
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key) apply(valid(event.newValue) ? event.newValue : 'light');
  });
})();
