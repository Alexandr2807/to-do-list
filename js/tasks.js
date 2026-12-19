import { openMenu } from './menu.js';
import { matchingTasks, visibleTasks } from './filters.js';
import { describeDate, initDeadline } from './dates.js';
import { animateRemoval, celebrate } from './motion.js';

export function initTasks(state, categoryUI, search, update) {
  const { setLabel, categoryName, selectTag, chooseCategory, categoryChoices, editCategory } = categoryUI;
  const dialog = document.querySelector('#edit-dialog');
  const editor = document.querySelector('#edit-form');
  const toast = document.querySelector('.toast');
  const deadline = initDeadline();
  let editing = null;
  let undoTimer;
  const listElement = document.querySelector('.to-do__list');
  const template = document.getElementById('to-do__item-template');
  const formElement = document.querySelector('.to-do__form');
  const inputElement = formElement.elements.task;
  const tagButton = document.querySelector('.choose-tag');
  const narrow = matchMedia('(max-width: 370px)');
  function updatePlaceholder() {
    inputElement.placeholder = narrow.matches ? 'Новая задача' : 'Что нужно сделать?';
  }
  narrow.onchange = updatePlaceholder;
  updatePlaceholder();

  function createItem(item, index) {
    const row = template.content.querySelector('li').cloneNode(true);
    const check = row.querySelector('input');
    const label = row.querySelector('.label');
    const more = row.querySelector('.more');
    row.querySelector('.to-do__item-text').textContent = item.text;
    if (item.due) {
      const due = row.querySelector('.due');
      const info = describeDate(item.due, item.done);
      due.hidden = false;
      due.dataset.kind = info.kind;
      due.title = info.title;
      due.querySelector('time').dateTime = item.due;
      due.querySelector('time').textContent = info.text;
    }
    setLabel(label, item.tag);
    label.setAttribute('aria-label', 'Изменить категорию «' + categoryName(item.tag) + '» для задачи «' + item.text + '»');
    more.setAttribute('aria-label', 'Действия с задачей «' + item.text + '»');
    check.checked = item.done;
    check.onchange = () => {
      const keyboard = check.matches(':focus-visible');
      item.done = check.checked;
      update(item.done ? 'Задача выполнена' : 'Задача снова активна');
      if (item.done) {
        const current = listElement.children[visibleTasks(state).indexOf(item)];
        current?.classList.add('just-checked');
        if (state.tasks.every(task => task.done)) celebrate();
      }
      if (keyboard) focusRow(index, 'input');
    };
    label.onclick = () => chooseCategory(label, item.tag, tag => {
      item.tag = tag;
      update('Категория изменена');
      focusRow(index, tag === 'none' || state.tagFilter !== 'all' ? '.more' : '.label');
    });
    more.onclick = () => openMenu(more, [
      { title: 'Изменить', icon: 'edit', action: () => editTask(item) },
      { title: 'Дублировать', icon: 'copy', action: () => addTask(item.text, item.tag, item.due) },
      { title: 'Удалить', icon: 'trash', action: () => removeTasks([item], index) },
    ]);
    return row;
  }

  function focusRow(index, selector) {
    const row = listElement.children[index] || listElement.lastElementChild;
    (row?.querySelector(selector) || inputElement).focus({ preventScroll: true });
  }

  function addTask(text, tag, due) {
    const task = { text, tag, done: false };
    if (due) task.due = due;
    state.tasks.unshift(task);
    if (state.query && !matchingTasks(state).includes(task)) search.close();
    if (state.filter === 'done') state.filter = 'all';
    if (state.tagFilter !== 'all' && state.tagFilter !== tag) state.tagFilter = 'all';
    update('Задача добавлена');
    const row = listElement.children[visibleTasks(state).indexOf(task)];
    row.scrollIntoView({ block: 'nearest' });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      row.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], 210);
    }
  }

  function validate(field) {
    field.setCustomValidity(field.value.trim() ? '' : 'Введите текст задачи');
    return field.reportValidity();
  }

  inputElement.oninput = () => inputElement.setCustomValidity('');
  tagButton.onclick = () => chooseCategory(tagButton, state.draftTag, tag => {
    selectTag(tag);
    inputElement.focus();
  });
  formElement.onsubmit = event => {
    event.preventDefault();
    if (!validate(inputElement)) return;
    addTask(inputElement.value.trim(), state.draftTag, deadline.value);
    deadline.clear();
    inputElement.value = '';
    selectTag(state.tagFilter === 'all' ? 'none' : state.tagFilter);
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
    editor.elements.due.value = item.due || '';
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
    if (editor.elements.due.value) editing.due = editor.elements.due.value;
    else delete editing.due;
    dialog.close();
    update('Задача изменена');
    focusRow(visibleTasks(state).indexOf(editing), '.more');
  };
  editor.querySelector('.new-category').onclick = () => editCategory(null, fillCategorySelect);
  editor.querySelectorAll('.cancel, .icon-button').forEach(button => {
    button.onclick = () => dialog.close();
  });

  // Restore only removed items, keeping changes made while the notification was visible.
  function removeTasks(removed, index) {
    const original = state.tasks;
    const deleted = new Set(removed);
    state.tasks = state.tasks.filter(task => !deleted.has(task));
    const message = removed.length === 1 ? 'Задача удалена' : 'Удалено задач: ' + removed.length;
    animateRemoval(listElement, index, () => {
      update(message);
      if (index !== undefined) focusRow(index, '.more');
    });
    toast.querySelector('span').textContent = message;
    toast.hidden = false;
    toast.querySelector('.undo').onclick = () => {
      const beforeRemoval = new Set(original);
      const added = state.tasks.filter(item => !beforeRemoval.has(item));
      state.tasks = [...added, ...original];
      for (const task of state.tasks) {
        if (!Object.hasOwn(state.categories, task.tag)) task.tag = 'none';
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

  return { createItem, removeTasks, hideToast, refreshDeadline: deadline.refresh };
}
