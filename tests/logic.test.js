import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, describeDate, validDay } from '../js/dates.js';
import { matchingTasks, visibleTasks } from '../js/filters.js';

test('Переход через границу года по местному времени', () => {
  const now = new Date(2026, 11, 31, 23, 55);
  assert.equal(dayKey(now, 1), '2027-01-01');
  assert.equal(describeDate('2026-12-31', false, now).text, 'Сегодня');
  assert.equal(describeDate('2027-01-01', false, now).text, 'Завтра');
  assert.equal(describeDate('2026-12-30', false, now).kind, 'late');
  assert.equal(describeDate('2026-12-30', true, now).kind, 'finished');
});

test('Некорректные даты и високосный год', () => {
  assert.ok(validDay('2028-02-29'));
  for (const value of ['2027-02-29', '2027-04-31', '01.01.2027', '', null]) {
    assert.equal(validDay(value), false);
  }
});

const tasks = [
  { text: 'Чай', tag: 'home', done: false },
  { text: 'Отчёт за год', tag: 'work', done: true, due: '2027-02-01' },
  { text: 'Отчёт 2', tag: 'work', done: false, due: '2027-01-01' },
  { text: 'Отчёт 10', tag: 'home', done: true },
];

test('Поиск, категория и статус применяются вместе', () => {
  const state = { tasks, tagFilter: 'work', query: ' ОТЧЕТ ', filter: 'done' };
  assert.deepEqual(matchingTasks(state), tasks.slice(1, 3));
  assert.deepEqual(visibleTasks(state), [tasks[1]]);
});

test('Сортировка помещает задачи без даты в конец и сохраняет исходный массив', () => {
  const state = { tasks, tagFilter: 'all', query: '', filter: 'all', order: 'due' };
  const before = structuredClone(tasks);
  assert.deepEqual(visibleTasks(state), [before[2], before[1], before[0], before[3]]);
  assert.deepEqual(tasks, before);
});
