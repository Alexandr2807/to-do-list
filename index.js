'use strict';

const tags = {
  none: 'Без метки',
  work: 'Работа',
  personal: 'Личное',
  home: 'Дом',
  health: 'Здоровье',
  study: 'Учёба',
};
const orders = {
  newest: 'Сначала новые',
  oldest: 'Сначала старые',
  active: 'Сначала активные',
  name: 'По алфавиту',
};
const tagOptions = { all: 'Все метки', ...tags };

const listElement = document.querySelector('.to-do__list');
const template = document.getElementById('to-do__item-template');
const formElement = document.querySelector('.to-do__form');
const inputElement = formElement.elements.task;
const tagButton = document.querySelector('.choose-tag');
const filters = document.querySelectorAll('[data-filter]');
const tagFilterButton = document.querySelector('.tag-filter');
const resetTagButton = document.querySelector('.reset-tag');
const sortButton = document.querySelector('.sort');
const clearButton = document.querySelector('.clear');
const progress = document.querySelector('.value');
const fraction = document.querySelector('#fraction');
const empty = document.querySelector('.empty');
const storageState = document.querySelector('.storage');
const menu = document.getElementById('menu');
const dialog = document.querySelector('dialog');
const editor = document.querySelector('#edit-form');
const toast = document.querySelector('.toast');
const status = document.querySelector('[role="status"]');
const theme = document.querySelector('#theme');

let filter = 'all';
let tagFilter = 'all';
let order = 'newest';
let draftTag = 'none';
let editing = null;
let trigger = null;
let undoTimer;
let tasks = loadTasks();

function storageMessage(message = '') {
  storageState.classList.toggle('error', Boolean(message));
  storageState.querySelector('svg').style.display = message ? 'none' : '';
  storageState.querySelector('span').textContent = message || 'Сохранено в браузере';
}

function loadTasks() {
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
      return {
        text: item.text,
        done: item.done === true,
        tag: Object.hasOwn(tags, item.tag) ? item.tag : 'none',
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

function saveTasks() {
  try {
    localStorage.setItem('tasks', JSON.stringify(tasks));
    storageMessage();
  } catch {
    storageMessage('Не удалось сохранить изменения');
  }
}

function update(message) {
  saveTasks();
  render();
  status.textContent = message;
}

function tasksByTag() {
  return tagFilter === 'all' ? tasks : tasks.filter(task => task.tag === tagFilter);
}

function visibleTasks(group = tasksByTag()) {
  const result = group.filter(task => filter === 'all' || task.done === (filter === 'done'));
  if (order === 'oldest') result.reverse();
  if (order === 'active') result.sort((a, b) => Number(a.done) - Number(b.done));
  if (order === 'name') result.sort((a, b) => a.text.localeCompare(b.text, 'ru', { numeric: true }));
  return result;
}

function setLabel(label, tag) {
  label.hidden = tag === 'none';
  label.textContent = tags[tag];
  label.dataset.tag = tag;
}

function createItem(item, index) {
  const row = template.content.querySelector('li').cloneNode(true);
  const check = row.querySelector('input');
  const label = row.querySelector('.label');
  const more = row.querySelector('.more');
  row.querySelector('.to-do__item-text').textContent = item.text;
  setLabel(label, item.tag);
  label.setAttribute('aria-label', 'Изменить метку «' + tags[item.tag] + '» для задачи «' + item.text + '»');
  more.setAttribute('aria-label', 'Действия с задачей «' + item.text + '»');
  check.checked = item.done;
  check.onchange = () => {
    const keyboard = check.matches(':focus-visible');
    item.done = check.checked;
    update(item.done ? 'Задача выполнена' : 'Задача снова активна');
    if (keyboard) focusRow(index, 'input');
  };
  label.onclick = () => choices(label, tags, item.tag, tag => {
    item.tag = tag;
    update('Метка изменена');
    focusRow(index, tag === 'none' || tagFilter !== 'all' ? '.more' : '.label');
  });
  more.onclick = () => openMenu(more, [
    { title: 'Изменить', icon: 'edit', action: () => editTask(item) },
    { title: 'Дублировать', icon: 'copy', action: () => addTask(item.text, item.tag) },
    { title: 'Удалить', icon: 'trash', action: () => removeTasks([item], index) },
  ]);
  return row;
}

function focusRow(index, selector) {
  const row = listElement.children[index] || listElement.lastElementChild;
  (row?.querySelector(selector) || inputElement).focus({ preventScroll: true });
}

function render() {
  closeMenu();
  const group = tasksByTag();
  const done = group.filter(item => item.done).length;
  const counts = { all: group.length, active: group.length - done, done };
  tagFilterButton.querySelector('span').textContent = tagOptions[tagFilter];
  tagFilterButton.setAttribute('aria-label', 'Фильтр по метке. ' + tagOptions[tagFilter]);
  tagFilterButton.dataset.tag = tagFilter;
  filters.forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.filter === filter);
    button.querySelector('span').textContent = counts[button.dataset.filter];
  });
  fraction.textContent = done + ' из ' + group.length;
  const percent = group.length ? 100 * done / group.length : 0;
  progress.style.strokeDasharray = percent + ' 100';
  progress.style.opacity = percent ? 1 : 0;
  clearButton.disabled = !done;
  listElement.replaceChildren(...visibleTasks(group).map(createItem));
  empty.hidden = Boolean(listElement.childElementCount);
  if (!empty.hidden) {
    const messages = {
      all: ['Пока нет задач', 'Добавьте первую задачу в поле выше.'],
      active: ['Всё сделано!', 'Активных задач больше нет.'],
      done: ['Нет выполненных задач', 'Отметьте готовую задачу галочкой.'],
    };
    const [title, description] = !group.length && tagFilter !== 'all'
      ? ['Задач не найдено', 'Добавьте задачу или выберите другую метку.']
      : messages[group.length ? filter : 'all'];
    resetTagButton.hidden = tagFilter === 'all';
    empty.querySelector('h2').textContent = title;
    empty.querySelector('p').textContent = description;
  }
}

function addTask(text, tag) {
  const task = { text, tag, done: false };
  tasks.unshift(task);
  if (filter === 'done') filter = 'all';
  if (tagFilter !== 'all' && tagFilter !== tag) tagFilter = 'all';
  update('Задача добавлена');
  const row = listElement.children[visibleTasks().indexOf(task)];
  row.scrollIntoView({ block: 'nearest' });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    row.animate([{ background: 'var(--selected)' }, { background: 'transparent' }], 620);
  }
}

function validate(field) {
  field.setCustomValidity(field.value.trim() ? '' : 'Введите текст задачи');
  return field.reportValidity();
}

function selectTag(tag) {
  draftTag = tag;
  setLabel(tagButton.querySelector('.label'), tag);
  tagButton.title = 'Выбрать метку. Сейчас «' + tags[tag] + '»';
  tagButton.setAttribute('aria-label', tagButton.title);
}

inputElement.oninput = () => inputElement.setCustomValidity('');
tagButton.onclick = () => choices(tagButton, tags, draftTag, tag => {
  selectTag(tag);
  inputElement.focus();
});
formElement.onsubmit = event => {
  event.preventDefault();
  if (!validate(inputElement)) return;
  addTask(inputElement.value.trim(), draftTag);
  inputElement.value = '';
  selectTag(tagFilter === 'all' ? 'none' : tagFilter);
  inputElement.focus({ preventScroll: true });
};

for (const [value, name] of Object.entries(tags)) {
  editor.elements.tag.add(new Option(name, value));
}
function editTask(item) {
  editing = item;
  editor.elements.task.setCustomValidity('');
  editor.elements.task.value = item.text;
  editor.elements.tag.value = item.tag;
  dialog.showModal();
  editor.elements.task.focus();
}
editor.elements.task.oninput = () => editor.elements.task.setCustomValidity('');
editor.onkeydown = event => {
  if (event.key === 'Enter' && event.target === editor.elements.task && !event.isComposing && !event.shiftKey) {
    event.preventDefault();
    editor.requestSubmit();
  }
};
editor.onsubmit = event => {
  event.preventDefault();
  if (!validate(editor.elements.task)) return;
  editing.text = editor.elements.task.value.trim();
  editing.tag = editor.elements.tag.value;
  dialog.close();
  update('Задача изменена');
  focusRow(visibleTasks().indexOf(editing), '.more');
};
editor.querySelectorAll('button[type="button"]').forEach(button => {
  button.onclick = () => dialog.close();
});

// Restore only removed items, keeping changes made while the notification was visible.
function removeTasks(removed, index) {
  const original = tasks;
  const deleted = new Set(removed);
  tasks = tasks.filter(task => !deleted.has(task));
  const message = removed.length === 1 ? 'Задача удалена' : 'Удалено задач: ' + removed.length;
  update(message);
  if (index !== undefined) focusRow(index, '.more');
  toast.querySelector('span').textContent = message;
  toast.hidden = false;
  toast.querySelector('.undo').onclick = () => {
    const beforeRemoval = new Set(original);
    const added = tasks.filter(item => !beforeRemoval.has(item));
    tasks = [...added, ...original];
    hideToast();
    update('Удаление отменено');
  };
  scheduleDismiss();
}
function hideToast() {
  clearTimeout(undoTimer);
  toast.hidden = true;
  toast.querySelector('.undo').onclick = null;
}
function scheduleDismiss() {
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideToast, 8000);
}
toast.querySelector('.icon-button').onclick = hideToast;
toast.onpointerenter = () => clearTimeout(undoTimer);
toast.onpointerleave = scheduleDismiss;
toast.addEventListener('focusin', () => clearTimeout(undoTimer));
toast.addEventListener('focusout', scheduleDismiss);
clearButton.onclick = () => removeTasks(tasksByTag().filter(item => item.done));

filters.forEach(button => {
  button.onclick = () => {
    filter = button.dataset.filter;
    render();
  };
});
function filterByTag(value) {
  tagFilter = value;
  selectTag(value === 'all' ? 'none' : value);
  render();
  status.textContent = tagOptions[value] + '. Задач в списке: ' + listElement.childElementCount;
}
tagFilterButton.onclick = () => choices(tagFilterButton, tagOptions, tagFilter, filterByTag);
resetTagButton.onclick = () => {
  filterByTag('all');
  tagFilterButton.focus();
};
sortButton.onclick = () => choices(sortButton, orders, order, value => {
  order = value;
  sortButton.querySelector('span').textContent = orders[order];
  sortButton.setAttribute('aria-label', 'Сортировка. ' + orders[order]);
  render();
});
sortButton.setAttribute('aria-label', 'Сортировка. ' + orders[order]);

function choices(button, options, current, onSelect) {
  openMenu(button, Object.entries(options).map(([key, title]) => ({
    title,
    tag: Object.hasOwn(tags, key) && key !== 'none' ? key : null,
    selected: key === current,
    action: () => onSelect(key),
  })));
}

function closeMenu(restoreFocus = false) {
  if (!trigger) return;
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) trigger.focus({ preventScroll: true });
  trigger = null;
  menu.hidden = true;
  menu.replaceChildren();
}

function openMenu(anchor, options) {
  if (trigger === anchor) return closeMenu(true);
  closeMenu();
  trigger = anchor;
  trigger.setAttribute('aria-expanded', 'true');
  for (const option of options) {
    const button = document.createElement('button');
    button.textContent = option.title;
    if (option.tag) button.dataset.tag = option.tag;
    if (option.icon === 'trash') button.className = 'danger';
    if (option.selected) {
      button.className = 'selected';
      button.setAttribute('aria-current', 'true');
    }
    if (option.selected || option.icon) {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const use = document.createElementNS(icon.namespaceURI, 'use');
      use.setAttribute('href', '#' + (option.icon || 'check'));
      icon.setAttribute('aria-hidden', 'true');
      icon.append(use);
      if (option.icon) button.prepend(icon);
      else button.append(icon);
    }
    button.onclick = () => {
      closeMenu(true);
      option.action();
    };
    menu.append(button);
  }
  menu.hidden = false;
  const rect = anchor.getBoundingClientRect();
  const below = rect.bottom + 5;
  const above = rect.top - menu.offsetHeight - 5;
  const top = below + menu.offsetHeight < innerHeight - 8 ? below : above;
  menu.style.top = Math.max(8, top) + 'px';
  menu.style.left = Math.max(8, Math.min(rect.right, innerWidth - 8) - menu.offsetWidth) + 'px';
  (menu.querySelector('.selected') || menu.firstElementChild).focus({ preventScroll: true });
}

menu.onkeydown = event => {
  const current = document.activeElement;
  if (event.key === 'Escape') closeMenu(true);
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const next = event.key === 'ArrowDown'
      ? current.nextElementSibling || menu.firstElementChild
      : current.previousElementSibling || menu.lastElementChild;
    next.focus();
  }
  if (event.key === 'Tab') closeMenu(true);
};
document.addEventListener('pointerdown', event => {
  if (!menu.contains(event.target) && !trigger?.contains(event.target)) closeMenu();
});
window.addEventListener('resize', () => closeMenu());
window.addEventListener('scroll', () => closeMenu(), { passive: true });

function showTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', dark);
  theme.title = dark ? 'Включить светлую тему' : 'Включить тёмную тему';
  theme.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
}
theme.onclick = () => {
  showTheme(document.documentElement.dataset.theme !== 'dark');
  try { localStorage.setItem('theme', document.documentElement.dataset.theme); } catch {}
};

const compact = matchMedia('(max-width: 510px)');
function showDate() {
  const now = new Date();
  const date = now.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', weekday: compact.matches ? undefined : 'long',
  });
  const time = document.querySelector('time');
  time.textContent = date[0].toUpperCase() + date.slice(1);
  time.dateTime = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
}
compact.onchange = showDate;
setInterval(showDate, 60000);
window.addEventListener('storage', event => {
  if (event.key === 'theme') showTheme(event.newValue === 'dark');
  if (event.key === 'tasks' || event.key === null) {
    hideToast();
    dialog.close();
    tasks = loadTasks();
    render();
    status.textContent = 'Список обновлён в другой вкладке';
  }
});

showDate();
showTheme(document.documentElement.dataset.theme === 'dark');
render();
