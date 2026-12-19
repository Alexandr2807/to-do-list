import { closeMenu, openMenu } from './menu.js';

const noCategory = 'Без категории';
const allCategories = 'Все категории';

export function initCategories(state, onChange) {
  const tagButton = document.querySelector('.choose-tag');
  const tagFilterButton = document.querySelector('.tag-filter');
  const status = document.querySelector('.sr-only');
  const categoryDialog = document.querySelector('#category-dialog');
  const categoryForm = document.querySelector('#category-form');
  const categoryTitle = categoryForm.elements.title;
  const colorInput = categoryForm.elements.color;
  const removal = document.querySelector('#confirm-removal');

  function categoryName(id) {
    if (id === 'all') return allCategories;
    return state.categories[id]?.name ?? noCategory;
  }

  function categoryChoices() {
    const options = Object.keys(state.categories).length ? { none: noCategory } : {};
    for (const [id, category] of Object.entries(state.categories)) options[id] = category.name;
    return options;
  }

  function setLabel(label, tag) {
    label.hidden = tag === 'none';
    const text = document.createElement('span');
    text.textContent = categoryName(tag);
    label.replaceChildren(text);
    label.title = categoryName(tag);
    label.style.setProperty('--dot', state.categories[tag]?.color ?? '');
    label.dataset.tag = tag;
  }

  function selectTag(tag) {
    state.draftTag = tag;
    setLabel(tagButton.querySelector('.label'), tag);
    tagButton.title = 'Выбрать категорию. Сейчас «' + categoryName(tag) + '»';
    tagButton.setAttribute('aria-label', tagButton.title);
  }

  function chooseCategory(button, current, onSelect) {
    const options = categoryChoices();
    const values = button === tagFilterButton ? { all: allCategories, ...options } : options;
    const items = Object.entries(values).map(([key, title]) => ({
      title,
      tag: state.categories[key] ? key : null,
      color: state.categories[key]?.color,
      onEdit: () => editCategory(key),
      onRemove: () => confirmCategoryRemoval(key),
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
    if (!Object.hasOwn(categoryChoices(), state.tagFilter)) state.tagFilter = 'all';
    selectTag(Object.hasOwn(state.categories, state.draftTag) ? state.draftTag : 'none');
  }

  function editCategory(id, onCreate) {
    const category = state.categories[id];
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
      state.categories[key] = { name, color: colorInput.value };
      categoryDialog.close();
      syncCategorySelection();
      onChange();
      if (!id) onCreate(key);
      status.textContent = id ? 'Категория изменена' : 'Категория создана';
    };
  }

  removal.querySelector('.cancel').onclick = () => removal.close();

  function confirmCategoryRemoval(id) {
    removal.querySelector('p').textContent = 'Категория «' + state.categories[id].name + '» исчезнет. Все задачи из неё останутся в списке без категории.';
    removal.showModal();
    removal.querySelector('.primary').onclick = () => {
      delete state.categories[id];
      for (const task of state.tasks) {
        if (task.tag === id) task.tag = 'none';
      }
      removal.close();
      closeMenu(true);
      syncCategorySelection();
      onChange();
      if (document.activeElement === document.body) tagFilterButton.focus({ preventScroll: true });
      status.textContent = 'Категория удалена. Задачи сохранены.';
    };
  }

  return { categoryName, categoryChoices, chooseCategory, setLabel, selectTag, editCategory, syncCategorySelection };
}
