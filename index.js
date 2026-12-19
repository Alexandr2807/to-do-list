'use strict';

// A previous version saved these IDs on tasks before categories were editable.
const legacyCategories = {
  work: { name: 'Работа', color: '#4882f4' },
  personal: { name: 'Личное', color: '#9964ec' },
  home: { name: 'Дом', color: '#f39738' },
  health: { name: 'Здоровье', color: '#28b48a' },
  study: { name: 'Учёба', color: '#ee6b90' },
};
const categoryKey = 'planner.categories';
const noCategory = 'Без категории';
const allCategories = 'Все категории';
const orders = {
  newest: 'Сначала новые',
  oldest: 'Сначала старые',
  active: 'Сначала активные',
  name: 'По алфавиту',
};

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
const categoryDialog = document.querySelector('#category-dialog');
const categoryForm = document.querySelector('#category-form');
const categoryTitle = categoryForm.elements.title;
const colorInput = categoryForm.elements.color;
const removal = document.querySelector('#confirm-removal');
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
let categories = loadCategories();
let tasks = loadTasks();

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

function categoryName(id) {
  if (id === 'all') return allCategories;
  return categories[id]?.name ?? noCategory;
}

function categoryChoices() {
  const options = Object.keys(categories).length ? { none: noCategory } : {};
  for (const [id, category] of Object.entries(categories)) options[id] = category.name;
  return options;
}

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
      if (Object.hasOwn(legacyCategories, item.tag) && !Object.hasOwn(categories, item.tag)) {
        categories[item.tag] = legacyCategories[item.tag];
      }
      return {
        text: item.text,
        done: item.done === true,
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

function saveTasks(saveCategories = false) {
  try {
    if (saveCategories) localStorage.setItem(categoryKey, JSON.stringify(categories));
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
  const result = group.filter(task => filter === 'all' || task.done);
  if (order === 'oldest') result.reverse();
  if (order === 'active') result.sort((a, b) => Number(a.done) - Number(b.done));
  if (order === 'name') result.sort((a, b) => a.text.localeCompare(b.text, 'ru', { numeric: true }));
  return result;
}

function setLabel(label, tag) {
  label.hidden = tag === 'none';
  const text = document.createElement('span');
  text.textContent = categoryName(tag);
  label.replaceChildren(text);
  label.title = categoryName(tag);
  label.style.setProperty('--dot', categories[tag]?.color ?? '');
  label.dataset.tag = tag;
}

function createItem(item, index) {
  const row = template.content.querySelector('li').cloneNode(true);
  const check = row.querySelector('input');
  const label = row.querySelector('.label');
  const more = row.querySelector('.more');
  row.querySelector('.to-do__item-text').textContent = item.text;
  setLabel(label, item.tag);
  label.setAttribute('aria-label', 'Изменить категорию «' + categoryName(item.tag) + '» для задачи «' + item.text + '»');
  more.setAttribute('aria-label', 'Действия с задачей «' + item.text + '»');
  check.checked = item.done;
  check.onchange = () => {
    const keyboard = check.matches(':focus-visible');
    item.done = check.checked;
    update(item.done ? 'Задача выполнена' : 'Задача снова активна');
    if (keyboard) focusRow(index, 'input');
  };
  label.onclick = () => chooseCategory(label, item.tag, tag => {
    item.tag = tag;
    update('Категория изменена');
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
  const counts = { all: group.length, done };
  tagFilterButton.querySelector('span').textContent = categoryName(tagFilter);
  tagFilterButton.title = 'Фильтр по категории. ' + categoryName(tagFilter);
  tagFilterButton.setAttribute('aria-label', tagFilterButton.title);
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
  listElement.classList.toggle('done-list', filter === 'done');
  listElement.replaceChildren(...visibleTasks(group).map(createItem));
  empty.hidden = Boolean(listElement.childElementCount);
  if (!empty.hidden) {
    const messages = {
      all: ['Пока нет задач', 'Добавьте первую задачу в поле выше.'],
      done: ['Нет выполненных задач', 'Отметьте готовую задачу галочкой.'],
    };
    const [title, description] = !group.length && tagFilter !== 'all'
      ? ['Задач не найдено', 'Добавьте задачу или выберите другую категорию.']
      : messages[filter];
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
  tagButton.title = 'Выбрать категорию. Сейчас «' + categoryName(tag) + '»';
  tagButton.setAttribute('aria-label', tagButton.title);
}

inputElement.oninput = () => inputElement.setCustomValidity('');
tagButton.onclick = () => chooseCategory(tagButton, draftTag, tag => {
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

function fillCategorySelect(selected) {
  const options = Object.entries(categoryChoices()).map(([value, name]) => new Option(name, value));
  editor.elements.tag.closest('label').hidden = !options.length;
  editor.elements.tag.replaceChildren(...options);
  editor.elements.tag.value = selected;
}
function editTask(item) {
  editing = item;
  editor.elements.task.setCustomValidity('');
  editor.elements.task.value = item.text;
  fillCategorySelect(item.tag);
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
  editing.tag = editor.elements.tag.value || 'none';
  dialog.close();
  update('Задача изменена');
  focusRow(visibleTasks().indexOf(editing), '.more');
};
editor.querySelector('.new-category').onclick = () => editCategory(null, fillCategorySelect);
editor.querySelectorAll('.cancel, .icon-button').forEach(button => {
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
    for (const task of tasks) {
      if (!Object.hasOwn(categories, task.tag)) task.tag = 'none';
    }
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
  status.textContent = categoryName(value) + '. Задач в списке: ' + listElement.childElementCount;
}
tagFilterButton.onclick = () => chooseCategory(tagFilterButton, tagFilter, filterByTag);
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

function chooseCategory(button, current, onSelect) {
  const options = categoryChoices();
  const values = button === tagFilterButton ? { all: allCategories, ...options } : options;
  const items = Object.entries(values).map(([key, title]) => ({
    title,
    tag: categories[key] ? key : null,
    selected: key === current,
    action: () => onSelect(key),
  }));
  items.unshift({
    title: 'Создать категорию',
    icon: 'plus',
    action: () => editCategory(null, onSelect),
  });
  openMenu(button, items);
}

function choices(button, options, current, onSelect) {
  openMenu(button, Object.entries(options).map(([key, title]) => ({
    title,
    selected: key === current,
    action: () => onSelect(key),
  })));
}

// Category IDs stay stable when the display name or color changes.
const palette = {
  '#4882f4': 'Синий', '#9964ec': 'Фиолетовый', '#ee6b90': 'Розовый',
  '#e95050': 'Красный', '#f39738': 'Оранжевый', '#efc22b': 'Жёлтый',
  '#28b48a': 'Зелёный', '#16acc8': 'Бирюзовый',
};
for (const [color, name] of Object.entries(palette)) {
  const swatch = document.createElement('button');
  swatch.type = 'button';
  swatch.title = name;
  swatch.setAttribute('aria-label', name);
  swatch.value = color;
  swatch.style.setProperty('--swatch', color);
  swatch.onclick = () => {
    colorInput.value = color;
    previewCategory();
  };
  categoryForm.querySelector('.palette').append(swatch);
}

function previewCategory() {
  categoryTitle.setCustomValidity('');
  const preview = categoryForm.querySelector('.label');
  preview.textContent = categoryTitle.value.trim() || 'Название категории';
  preview.style.setProperty('--dot', colorInput.value);
  categoryForm.querySelector('.custom-color span').textContent = colorInput.value.toUpperCase();
  categoryForm.querySelectorAll('.palette button').forEach(button => {
    button.setAttribute('aria-pressed', button.value === colorInput.value);
  });
}
categoryForm.oninput = previewCategory;
categoryForm.querySelectorAll('.cancel, .heading button').forEach(button => {
  button.onclick = () => categoryDialog.close();
});

function syncCategorySelection() {
  if (!Object.hasOwn(categoryChoices(), tagFilter)) tagFilter = 'all';
  selectTag(Object.hasOwn(categories, draftTag) ? draftTag : 'none');
}

function editCategory(id, onCreate) {
  const category = categories[id];
  categoryForm.querySelector('h2').textContent = category ? 'Изменить категорию' : 'Новая категория';
  categoryForm.querySelector('.primary').textContent = category ? 'Сохранить' : 'Создать';
  categoryTitle.value = category?.name ?? '';
  colorInput.value = category?.color ?? '#4882f4';
  previewCategory();
  categoryDialog.showModal();
  categoryTitle.focus();

  categoryForm.onsubmit = event => {
    event.preventDefault();
    const name = categoryTitle.value.trim().replace(/\s+/g, ' ');
    const names = { all: allCategories, none: noCategory, ...categoryChoices() };
    const duplicate = Object.entries(names).some(([key, value]) =>
      key !== id && value.localeCompare(name, 'ru', { sensitivity: 'accent' }) === 0
    );
    if (!name || duplicate) {
      categoryTitle.setCustomValidity(name ? 'Такое название уже занято' : 'Введите название категории');
      categoryTitle.reportValidity();
      return;
    }
    const key = id ?? crypto.randomUUID();
    categories[key] = { name, color: colorInput.value };
    categoryDialog.close();
    saveTasks(true);
    syncCategorySelection();
    render();
    if (!id) onCreate(key);
    status.textContent = id ? 'Категория изменена' : 'Категория создана';
  };
}

removal.querySelector('.cancel').onclick = () => removal.close();

function confirmCategoryRemoval(id) {
  removal.querySelector('p').textContent = 'Категория «' + categories[id].name + '» исчезнет. Все задачи из неё останутся в списке без категории.';
  removal.showModal();
  removal.querySelector('.primary').onclick = () => {
    delete categories[id];
    for (const task of tasks) {
      if (task.tag === id) task.tag = 'none';
    }
    removal.close();
    closeMenu(true);
    saveTasks(true);
    syncCategorySelection();
    render();
    if (document.activeElement === document.body) tagFilterButton.focus({ preventScroll: true });
    status.textContent = 'Категория удалена. Задачи сохранены.';
  };
}

function closeMenu(restoreFocus = false) {
  if (!trigger) return;
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) trigger.focus({ preventScroll: true });
  trigger = null;
  menu.hidden = true;
  menu.replaceChildren();
}

function menuIcon(name) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(icon.namespaceURI, 'use');
  use.setAttribute('href', '#' + name);
  icon.setAttribute('aria-hidden', 'true');
  icon.append(use);
  return icon;
}

function openMenu(anchor, options) {
  if (trigger === anchor) return closeMenu(true);
  closeMenu();
  trigger = anchor;
  trigger.setAttribute('aria-expanded', 'true');
  menu.classList.toggle('category-menu', options[0].icon === 'plus');
  for (const option of options) {
    const button = document.createElement('button');
    button.textContent = option.title;
    if (option.icon === 'plus') button.className = 'new-category';
    if (option.icon === 'trash') button.className = 'danger';
    if (option.selected) {
      button.className = 'selected';
      button.setAttribute('aria-current', 'true');
      button.append(menuIcon('check'));
    }
    if (option.icon) button.prepend(menuIcon(option.icon));
    button.onclick = () => {
      closeMenu(true);
      option.action();
    };
    if (option.tag) {
      button.dataset.tag = option.tag;
      button.style.setProperty('--dot', categories[option.tag].color);
      const row = document.createElement('div');
      const edit = document.createElement('button');
      edit.title = 'Изменить категорию «' + option.title + '»';
      edit.setAttribute('aria-label', edit.title);
      edit.className = 'edit-category';
      edit.append(menuIcon('edit'));
      edit.onclick = () => {
        closeMenu(true);
        editCategory(option.tag);
      };
      const remove = document.createElement('button');
      remove.title = 'Удалить категорию «' + option.title + '»';
      remove.setAttribute('aria-label', remove.title);
      remove.className = 'delete-category';
      remove.append(menuIcon('trash'));
      remove.onclick = () => confirmCategoryRemoval(option.tag);
      row.append(button, edit, remove);
      menu.append(row);
    } else {
      menu.append(button);
    }
  }
  menu.hidden = false;
  menu.scrollTop = 0;
  const rect = anchor.getBoundingClientRect();
  const below = rect.bottom + 5;
  const above = rect.top - menu.offsetHeight - 5;
  const top = below + menu.offsetHeight < innerHeight - 8 ? below :
    above >= 8 ? above : (innerHeight - menu.offsetHeight) / 2;
  menu.style.top = Math.max(8, top) + 'px';
  menu.style.left = Math.max(8, Math.min(rect.right, innerWidth - 8) - menu.offsetWidth) + 'px';
  const selected = menu.querySelector('.selected') || menu.firstElementChild;
  selected.focus({ preventScroll: true });
  if (selected.getBoundingClientRect().bottom > menu.getBoundingClientRect().bottom) {
    selected.scrollIntoView({ block: 'nearest' });
  }
}

menu.onkeydown = event => {
  const current = document.activeElement;
  if (event.key === 'Escape') closeMenu(true);
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const buttons = [...menu.querySelectorAll('button')];
    const step = event.key === 'ArrowDown' ? 1 : -1;
    buttons[(buttons.indexOf(current) + step + buttons.length) % buttons.length].focus();
  }
  if (event.key === 'Tab') closeMenu(true);
};
document.addEventListener('pointerdown', event => {
  if (removal.open) return;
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
  if (event.key === 'tasks' || event.key === categoryKey || event.key === null) {
    hideToast();
    dialog.close();
    categoryDialog.close();
    removal.close();
    categories = loadCategories();
    tasks = loadTasks();
    syncCategorySelection();
    render();
    status.textContent = 'Список обновлён в другой вкладке';
  }
});

showDate();
showTheme(document.documentElement.dataset.theme === 'dark');
render();
