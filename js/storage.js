import { validDay } from './dates.js';

const storageState = document.querySelector('.storage');
// A previous version saved these IDs on tasks before categories were editable.
const legacyCategories = {
  work: { name: 'Работа', color: '#4882f4' },
  personal: { name: 'Личное', color: '#9964ec' },
  home: { name: 'Дом', color: '#f39738' },
  health: { name: 'Здоровье', color: '#28b48a' },
  study: { name: 'Учёба', color: '#ee6b90' },
};
const categoryKey = 'planner.categories';

function loadCategories() {
  try {
    const saved = JSON.parse(localStorage.getItem(categoryKey));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return Object.fromEntries(Object.entries(saved).filter(([id, category]) =>
        /^[a-z0-9-]+$/.test(id) && !['all', 'none'].includes(id) &&
        typeof category?.name === 'string' && category.name.trim() &&
        /^#[a-f0-9]{6}$/i.test(category.color)
      ));
    }
  } catch {}
  return {};
}

function storageMessage(message = '') {
  storageState.classList.toggle('error', Boolean(message));
  storageState.querySelector('svg').style.display = message ? 'none' : '';
  storageState.querySelector('span').textContent = message || 'Сохранено в браузере';
}

function loadTasks(categories) {
  storageMessage();
  let raw;
  try {
    raw = localStorage.getItem('tasks');
    if (raw === null) return [];
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) throw new Error('Invalid list');
    return saved.map(item => {
      // The original app stored an array of plain strings.
      if (typeof item === 'string') return { text: item, done: false, tag: 'none' };
      if (typeof item?.text !== 'string') throw new Error('Invalid task');
      if (Object.hasOwn(legacyCategories, item.tag) && !Object.hasOwn(categories, item.tag)) {
        categories[item.tag] = legacyCategories[item.tag];
      }
      return {
        text: item.text,
        done: item.done === true,
        ...(validDay(item.due) && { due: item.due }),
        tag: Object.hasOwn(categories, item.tag) ? item.tag : 'none',
      };
    });
  } catch {
    if (raw !== undefined) {
      try {
        localStorage.setItem('tasks-backup', raw);
        storageMessage('Ошибка чтения. Копия сохранена в браузере');
        return [];
      } catch {}
    }
    storageMessage('Хранилище браузера недоступно');
    return [];
  }
}

export function loadState() {
  const categories = loadCategories();
  return { categories, tasks: loadTasks(categories) };
}

export function saveTasks({ categories, tasks }, saveCategories = false) {
  try {
    if (saveCategories) localStorage.setItem(categoryKey, JSON.stringify(categories));
    localStorage.setItem('tasks', JSON.stringify(tasks));
    storageMessage();
  } catch {
    storageMessage('Не удалось сохранить изменения');
  }
}

export function onExternalChange(callback) {
  window.addEventListener('storage', event => {
    if (event.key === 'tasks' || event.key === categoryKey || event.key === null) callback(loadState());
  });
}
