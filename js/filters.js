export const orders = {
  newest: 'Сначала новые',
  oldest: 'Сначала старые',
  due: 'По сроку',
  active: 'Сначала активные',
  name: 'По алфавиту',
};

function normalize(text) {
  return text.toLowerCase().replaceAll('ё', 'е').trim().replace(/\s+/g, ' ');
}

// The progress ring and both counters describe the same search results.
export function matchingTasks({ tasks, tagFilter, query }) {
  const needle = normalize(query);
  return tasks.filter(task =>
    (tagFilter === 'all' || task.tag === tagFilter) &&
    (!needle || normalize(task.text).includes(needle))
  );
}

export function visibleTasks(state, group = matchingTasks(state)) {
  const result = group.filter(task => state.filter === 'all' || task.done);
  if (state.order === 'oldest') result.reverse();
  if (state.order === 'active') result.sort((a, b) => Number(a.done) - Number(b.done));
  if (state.order === 'due') result.sort((a, b) => (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99'));
  if (state.order === 'name') result.sort((a, b) => a.text.localeCompare(b.text, 'ru', { numeric: true }));
  return result;
}

export function initSearch(state, render) {
  const box = document.querySelector('.search-box');
  const input = box.querySelector('input');
  const toggle = document.querySelector('#search-toggle');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', open);
    box.hidden = !open;
    if (open) {
      input.focus();
      input.select();
    } else {
      state.query = input.value = '';
      render();
      toggle.focus({ preventScroll: true });
    }
  }

  toggle.onclick = () => setOpen(box.hidden);
  box.querySelector('button').onclick = () => setOpen(false);
  input.oninput = () => {
    state.query = input.value;
    render();
  };
  return { open: () => setOpen(true), close: () => setOpen(false), get isOpen() { return !box.hidden; } };
}
