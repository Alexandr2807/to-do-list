// A deadline is a local calendar day, not a UTC timestamp.
export function dayKey(date = new Date(), offset = 0) {
  const local = new Date(date);
  local.setDate(local.getDate() + offset);
  return [local.getFullYear(), local.getMonth() + 1, local.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');
}

export function validDay(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  return dayKey(new Date(value + 'T12:00:00')) === value;
}

export function describeDate(due, done, now = new Date()) {
  const today = dayKey(now);
  const date = new Date(due + 'T12:00:00');
  const short = date.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
  const title = date.toLocaleDateString('ru-RU', { dateStyle: 'long' });
  if (done) return { text: short, title, kind: 'finished' };
  if (due < today) return { text: 'Просрочено · ' + short, title, kind: 'late' };
  if (due === today) return { text: 'Сегодня', title, kind: 'today' };
  if (due === dayKey(now, 1)) return { text: 'Завтра', title, kind: 'upcoming' };
  return { text: short, title, kind: 'upcoming' };
}

export function initDeadline() {
  const dialog = document.querySelector('#deadline-dialog');
  const form = dialog.querySelector('form');
  const input = form.elements.due;
  const trigger = document.querySelector('.choose-date');
  const chip = document.querySelector('.draft-date');
  let due = '';

  function update(value) {
    due = value;
    chip.hidden = !due;
    trigger.classList.toggle('has-date', Boolean(due));
    trigger.title = due ? 'Изменить срок' : 'Указать срок';
    trigger.setAttribute('aria-label', trigger.title);
    if (due) {
      const info = describeDate(due, false);
      chip.querySelector('time').dateTime = due;
      chip.querySelector('time').textContent = info.text;
      chip.title = info.title;
      chip.dataset.kind = info.kind;
    }
  }

  trigger.onclick = chip.querySelector('.date-value').onclick = () => {
    input.value = due;
    form.querySelector('.remove-date').hidden = !due;
    dialog.showModal();
  };
  form.querySelector('.icon-button').onclick = () => dialog.close();
  form.querySelectorAll('[data-days]').forEach(button => {
    button.onclick = () => {
      input.value = dayKey(new Date(), Number(button.dataset.days));
      form.requestSubmit();
    };
  });
  function clear() {
    update('');
    dialog.close();
  }
  chip.querySelector('.remove-date').onclick = form.querySelector('.remove-date').onclick = clear;
  form.onsubmit = event => {
    event.preventDefault();
    update(input.value);
    dialog.close();
  };
  return { clear, refresh: () => update(due), get value() { return due; } };
}
