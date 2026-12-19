import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.empty')).toBeVisible();
});

async function add(page, title) {
  const field = page.getByRole('textbox', { name: 'Новая задача' });
  await field.fill(title);
  await field.press('Enter');
}

async function action(page, name) {
  await page.locator('.more').first().click();
  await page.locator('#menu').getByText(name, { exact: true }).click();
}

test('Пустой старт, валидация, текст и сохранение статуса', async ({ page }) => {
  await expect(page.locator('li')).toHaveCount(0);
  await add(page, '   ');
  await expect(page.locator('li')).toHaveCount(0);
  await add(page, '  <b>Позвонить</b>  ');
  const row = page.locator('li');
  await expect(row.locator('.to-do__item-text')).toHaveText('<b>Позвонить</b>');
  await row.getByRole('checkbox').check();
  await page.reload();
  await expect(row.getByRole('checkbox')).toBeChecked();
  await expect(row.locator('.to-do__item-text')).toHaveCSS('text-decoration-line', 'line-through');
  await page.locator('[data-filter=done]').click();
  await expect(row.locator('.to-do__item-text')).toHaveCSS('text-decoration-line', 'none');
  await expect(row.getByText('Выполнено')).toBeVisible();
  await page.locator('.clear').click();
  await page.reload();
  await expect(row).toHaveCount(0);
});

test('Редактирование, копирование и отмена удаления не теряют новую задачу', async ({ page }) => {
  await add(page, 'Черновик');
  await action(page, 'Изменить');
  await page.locator('textarea').fill('Отправить макет');
  await page.locator('#edit-form .primary').click();
  await action(page, 'Дублировать');
  await action(page, 'Удалить');
  await add(page, 'Другая');
  await page.locator('.undo').click();
  await page.reload();
  await expect(page.locator('.to-do__item-text')).toHaveText(['Другая', 'Отправить макет', 'Отправить макет']);
});

test('Создание, переименование и удаление категории сохраняют задачу', async ({ page }) => {
  await page.locator('.tag-filter').click();
  await expect(page.locator('#menu button')).toHaveText(['Создать категорию', 'Все категории']);
  await page.locator('#menu .new-category').click();
  const field = page.locator('#category-form [name=title]');
  await field.fill('Работа');
  await page.getByTitle('Бирюзовый').click();
  await page.locator('#category-form .primary').click();
  await add(page, 'Созвон');
  await page.reload();
  await expect(page.locator('li .label')).toHaveText('Работа');
  await page.locator('li .label').click();
  await page.locator('.edit-category').click();
  await field.fill('Команда');
  await page.locator('#category-form .primary').click();
  await expect(page.locator('li .label')).toHaveText('Команда');
  await page.locator('.tag-filter').click();
  await page.locator('.delete-category').click();
  await page.locator('#confirm-removal .primary').click();
  await page.reload();
  await expect(page.locator('li')).toHaveCount(1);
  await expect(page.locator('li .label')).toBeHidden();
});

test('Срок сохраняется, редактируется и участвует в сортировке', async ({ page }) => {
  await page.locator('.choose-date').click();
  await page.getByRole('button', { name: 'Завтра', exact: true }).click();
  await add(page, 'Договор');
  await add(page, 'Без срока');
  await page.reload();
  await page.locator('.sort').click();
  await page.getByText('По сроку', { exact: true }).click();
  await expect(page.locator('li').first().locator('.due')).toHaveText('Завтра');
  await action(page, 'Изменить');
  await page.locator('#edit-form [name=due]').fill('2020-01-02');
  await page.locator('#edit-form .primary').click();
  await expect(page.locator('.due:visible')).toContainText('Просрочено');
  await page.getByRole('checkbox').first().check();
  await expect(page.locator('.due:visible')).not.toContainText('Просрочено');
});

test('Очистка учитывает поиск и не удаляет скрытые задачи', async ({ page }) => {
  for (const name of ['Отчёт', 'Созвон']) {
    await add(page, name);
    await page.getByRole('checkbox').first().check();
  }
  await page.locator('#search-toggle').click();
  const search = page.getByRole('searchbox');
  await search.fill('нет совпадений');
  await expect(page.locator('.empty h2')).toHaveText('Ничего не найдено');
  await search.fill('отчет');
  await expect(page.locator('li')).toHaveCount(1);
  await page.locator('.clear').click();
  await page.keyboard.press('Escape');
  await expect(search).toBeHidden();
  await expect(page.locator('.to-do__item-text')).toHaveText('Созвон');
});

test('Горячие клавиши не перехватывают текст в полях', async ({ page }) => {
  await page.keyboard.press('n');
  await expect(page.locator('.to-do__input')).toBeFocused();
  await page.keyboard.type('n/?');
  await expect(page.locator('.to-do__input')).toHaveValue('n/?');
  await page.keyboard.press('Enter');
  await page.locator('h1').click();
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  await expect(page.locator('#help')).toBeVisible();
});

test('Старые данные, две вкладки и недоступное хранилище', async ({ page, context }) => {
  await page.evaluate(() => localStorage.setItem('tasks', JSON.stringify(['Старый список'])));
  await page.reload();
  const second = await context.newPage();
  await second.goto('./');
  await expect(second.locator('li')).toHaveCount(1);
  await add(page, 'Вторая');
  await expect(second.locator('li')).toHaveCount(2);
  await second.close();
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new Error('Storage disabled'); },
  }));
  await page.reload();
  await add(page, 'В памяти');
  await expect(page.locator('.storage.error')).toBeVisible();
  await expect(page.locator('li')).toHaveCount(1);
});

test('Тёмная тема сохраняется, длинные строки не расширяют экран', async ({ page }) => {
  await page.locator('#theme').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await add(page, 'П'.repeat(500));
  for (const width of [320, 390, 520, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('Проверка доступности обеих тем с помощью axe', async ({ page }) => {
  await add(page, 'Проверить интерфейс');
  await page.locator('.choose-date').click();
  const picker = await new AxeBuilder({ page }).analyze();
  expect(picker.violations.map(item => item.id)).toEqual([]);
  await page.keyboard.press('Escape');
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.locator('#theme').click();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map(item => item.id)).toEqual([]);
  }
});
