import { dayKey } from './dates.js';

export function initTheme(onDayChange) {
  const theme = document.querySelector('#theme');
  function showTheme(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed', dark);
    theme.title = dark ? 'Включить светлую тему' : 'Включить тёмную тему';
    theme.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
  }
  theme.onclick = () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    const apply = () => showTheme(dark);
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(apply);
    } else apply();
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
  };

  const compact = matchMedia('(max-width: 510px)');
  function showDate() {
    const now = new Date();
    const date = now.toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'long', weekday: compact.matches ? undefined : 'long',
    });
    const time = document.querySelector('.today time');
    time.textContent = date[0].toUpperCase() + date.slice(1);
    const today = dayKey(now);
    if (time.dateTime && time.dateTime !== today) onDayChange();
    time.dateTime = today;
  }
  showDate();
  showTheme(document.documentElement.dataset.theme === 'dark');
  compact.onchange = showDate;
  setInterval(showDate, 60000);
  document.addEventListener('visibilitychange', showDate);
  window.addEventListener('storage', event => {
    if (event.key === 'theme' || event.key === null) showTheme(event.newValue === 'dark');
  });
}
