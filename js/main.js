import { initTheme } from './theme.js';
import { loadState, onExternalChange, saveTasks } from './storage.js';
import { initTasks } from './tasks.js';
import { initCategories } from './categories.js';
import { initSearch, matchingTasks, visibleTasks, orders } from './filters.js';
import { openMenu, closeMenu } from './menu.js';
import { initShortcuts } from './shortcuts.js';

const state = {
  ...loadState(),
  filter: 'all', tagFilter: 'all', order: 'newest', query: '', draftTag: 'none',
};
const status = document.querySelector('.sr-only');
const resetSearch = document.querySelector('.reset-search');
const listElement = document.querySelector('.to-do__list');
const filters = document.querySelectorAll('[data-filter]');
const tagFilterButton = document.querySelector('.tag-filter');
const resetTagButton = document.querySelector('.reset-tag');
const sortButton = document.querySelector('.sort');
const clearButton = document.querySelector('.clear');
const progress = document.querySelector('.value');
const fraction = document.querySelector('#fraction');
const empty = document.querySelector('.empty');

const search = initSearch(state, render);
const categoryUI = initCategories(state, () => {
  saveTasks(state, true);
  render();
});
const { categoryName, selectTag, chooseCategory } = categoryUI;
const taskUI = initTasks(state, categoryUI, search, message => {
  saveTasks(state);
  render();
  status.textContent = message;
});
resetSearch.onclick = search.close;

function render() {
  closeMenu();
  const group = matchingTasks(state);
  const done = group.filter(item => item.done).length;
  const counts = { all: group.length, done };
  tagFilterButton.querySelector('span').textContent = categoryName(state.tagFilter);
  tagFilterButton.title = 'Фильтр по категории. ' + categoryName(state.tagFilter);
  tagFilterButton.setAttribute('aria-label', tagFilterButton.title);
  tagFilterButton.dataset.tag = state.tagFilter;
  filters.forEach(button => {
    button.setAttribute('aria-pressed', button.dataset.filter === state.filter);
    button.querySelector('span').textContent = counts[button.dataset.filter];
  });
  fraction.textContent = done + ' из ' + group.length;
  const percent = group.length ? 100 * done / group.length : 0;
  progress.style.strokeDasharray = percent + ' 100';
  progress.style.opacity = percent ? 1 : 0;
  clearButton.disabled = !done;
  listElement.classList.toggle('done-list', state.filter === 'done');
  listElement.replaceChildren(...visibleTasks(state, group).map(taskUI.createItem));
  document.querySelector('.matches').textContent = 'Найдено: ' + listElement.childElementCount;
  empty.hidden = Boolean(listElement.childElementCount);
  if (!empty.hidden) {
    const messages = {
      all: ['Пока нет задач', 'Добавьте первую задачу в поле выше.'],
      done: ['Нет выполненных задач', 'Отметьте готовую задачу галочкой.'],
    };
    let [title, description] = messages[state.filter];
    if (!group.length && state.tagFilter !== 'all') {
      title = 'Задач не найдено';
      description = 'Добавьте задачу или выберите другую категорию.';
    }
    if (state.query.trim()) {
      title = 'Ничего не найдено';
      description = 'Попробуйте другое слово или сбросьте поиск.';
    }
    resetTagButton.hidden = state.tagFilter === 'all' || Boolean(state.query.trim());
    resetSearch.hidden = !state.query.trim();
    empty.querySelector('h2').textContent = title;
    empty.querySelector('p').textContent = description;
  }
}

clearButton.onclick = () => taskUI.removeTasks(matchingTasks(state).filter(item => item.done));

filters.forEach(button => {
  button.onclick = () => {
    state.filter = button.dataset.filter;
    render();
  };
});
function filterByTag(value) {
  state.tagFilter = value;
  selectTag(value === 'all' ? 'none' : value);
  render();
  status.textContent = categoryName(value) + '. Задач в списке: ' + listElement.childElementCount;
}
tagFilterButton.onclick = () => chooseCategory(tagFilterButton, state.tagFilter, filterByTag);
resetTagButton.onclick = () => {
  filterByTag('all');
  tagFilterButton.focus();
};
sortButton.onclick = () => openMenu(sortButton, Object.entries(orders).map(([key, title]) => ({
  title,
  selected: state.order === key,
  action: () => {
    state.order = key;
    sortButton.querySelector('span').textContent = title;
    sortButton.setAttribute('aria-label', 'Сортировка. ' + title);
    render();
  },
})));
sortButton.setAttribute('aria-label', 'Сортировка. ' + orders[state.order]);

onExternalChange(data => {
  taskUI.hideToast();
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  Object.assign(state, data);
  categoryUI.syncCategorySelection();
  render();
  status.textContent = 'Список обновлён в другой вкладке';
});
initTheme(() => {
  taskUI.refreshDeadline();
  render();
});
initShortcuts(search);
render();
