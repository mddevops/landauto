import { expect, test } from './support/fixtures';
import { guestStorageState, users } from './support/users';

test.use({ storageState: guestStorageState });

const owner = users.teamOwner;

test('catalog table: collections panel, filters, selection actions and cleanup', async ({
    page,
}) => {
    test.setTimeout(120_000);

    await page.goto('/login');
    await page.getByLabel('Электронная почта').fill(owner.email);
    await page.getByLabel('Пароль', { exact: true }).fill(owner.password);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page).toHaveURL('/dashboard');

    // A vehicle from the catalog lands in the table.
    await page.goto('/workspace/vehicles');
    await page
        .getByRole('link', { name: 'Добавить автомобиль' })
        .first()
        .click();
    await page.getByLabel('Поиск марки').fill('Тестмаш');
    await page.getByRole('radio', { name: 'Таблица' }).click();
    await page.getByRole('button', { name: 'Тестмаш', exact: true }).click();
    await page.getByRole('button', { name: 'Т-1', exact: true }).click();
    await page
        .getByRole('button', { name: 'I, Универсал', exact: true })
        .click();

    // Direction as radio cards; an own colour needs a name and a photo.
    await page.getByRole('radio', { name: /3\/4, смотрит вправо/ }).check();
    await page.getByRole('button', { name: 'Добавить цвет' }).click();
    await expect(page.getByRole('button', { name: 'Далее' })).toBeDisabled();
    await page.getByLabel('Название цвета').fill('Тестовый зелёный');
    await page.locator('input[type=file]').setInputFiles({
        name: 'green.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
            'base64',
        ),
    });
    await page.getByRole('button', { name: 'Далее' }).click();
    await page.getByRole('button', { name: 'Далее' }).click();

    // The year is chosen on the last step, inside the body's production years.
    const yearSelect = page.getByRole('combobox', { name: 'Год выпуска' });
    await expect(yearSelect).toBeVisible();
    await yearSelect.click();
    await page.getByRole('option', { name: '2025' }).click();
    await page.getByRole('button', { name: 'Добавить', exact: true }).click();
    await expect(page).toHaveURL(/\/workspace\/vehicles\/[0-9a-z]{26}$/i);
    await page.goto('/workspace/vehicles');

    // Collections: «+» opens a dialog with the icon picker and the name.
    const panel = page.getByRole('complementary', { name: 'Подборки' });
    await panel.getByRole('button', { name: 'Новая подборка' }).click();
    const create = page.getByRole('dialog', { name: 'Новая подборка' });
    await expect(
        create.getByRole('button', { name: 'Выбрать значок подборки' }),
    ).toBeVisible();
    await create.getByLabel('Название').fill('В наличии');
    await create.getByRole('button', { name: 'Сохранить' }).click();
    await expect(panel.getByText('В наличии', { exact: true })).toBeVisible();
    await expect(panel.getByText('0 авто', { exact: true })).toBeVisible();

    // Table columns and a published row.
    const table = page.getByRole('table');
    for (const header of [
        'Фото',
        'Название',
        'Цвета',
        'Год',
        'Модификаций',
        'Комплектаций',
        'Статус',
    ]) {
        await expect(
            table.getByRole('columnheader', { name: header }),
        ).toBeVisible();
    }
    const row = table.getByRole('row', { name: /Тестмаш/ });
    await expect(row.getByText('Опубликован')).toBeVisible();
    await expect(row.getByText('2025', { exact: true })).toBeVisible();
    await expect(row.locator('img').first()).toBeVisible();

    // Cards view: same data, same selection.
    await page.getByRole('radio', { name: 'Карточки' }).click();
    const card = page.getByRole('listitem').filter({ hasText: 'Тестмаш Т-1' });
    await expect(card.getByText('2025', { exact: true })).toBeVisible();
    await expect(card.getByText('Модификаций: 0')).toBeVisible();
    await card.getByRole('checkbox').check();
    await expect(page.getByRole('toolbar')).toBeVisible();
    await card.getByRole('checkbox').uncheck();
    await page.getByRole('radio', { name: 'Таблица' }).click();

    // No column picker; the footer always shows the count, page size and pages.
    await expect(
        page.getByRole('button', { name: 'Колонки', exact: true }),
    ).toHaveCount(0);
    await expect(
        page.getByRole('combobox', { name: 'Строк на странице' }),
    ).toBeVisible();
    await expect(page.getByText('Страница 1 из 1')).toBeVisible();
    await expect(page.getByText('Строк: 1')).toBeVisible();

    // Filters narrow the rows; marks and models have a search box.
    const toolbar = page.locator('[data-slot=data-table-toolbar]');
    await toolbar.getByRole('button', { name: 'Марка' }).click();
    await page
        .getByRole('combobox', { name: 'Поиск: Марка' })
        .fill('Нет такой');
    await expect(page.getByText('Ничего не найдено.')).toBeVisible();
    await page.keyboard.press('Escape');
    await toolbar.getByRole('button', { name: 'Статус' }).click();
    await page.getByRole('option', { name: /Черновик/ }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Автомобили не найдены.')).toBeVisible();
    await page.getByRole('button', { name: 'Сбросить', exact: true }).click();
    await expect(row).toBeVisible();

    // Selection bar: add to the collection.
    await row.getByRole('checkbox').click();
    await expect(row.getByRole('checkbox')).toBeChecked();
    const bar = page.getByRole('toolbar');
    await bar.getByRole('button', { name: 'В подборку' }).click();
    await page.getByRole('menuitem', { name: 'В наличии' }).click();
    await expect(
        panel.getByRole('button', { name: 'В наличии 1 авто' }),
    ).toBeVisible();
    await expect(page.getByRole('toolbar')).toBeHidden();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
        path: 'test-results/catalog-table.png',
        fullPage: true,
    });

    // Rename keeps working from the three-dot menu.
    await panel
        .getByRole('button', { name: 'Действия с подборкой В наличии' })
        .click();
    await page.getByRole('menuitem', { name: 'Переименовать' }).click();
    const rename = page.getByRole('dialog', { name: 'Переименовать подборку' });
    await rename.getByLabel('Название').fill('Новинки');
    await rename.getByRole('button', { name: 'Сохранить' }).click();
    await expect(panel.getByText('Новинки', { exact: true })).toBeVisible();

    // Cleanup: delete the vehicle and the collection.
    await row.getByRole('checkbox').click();
    await expect(row.getByRole('checkbox')).toBeChecked();
    await page
        .getByRole('toolbar')
        .getByRole('button', { name: 'Удалить' })
        .click();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Удалить' })
        .click();
    await expect(
        page.getByText('В Каталоге пока нет автомобилей'),
    ).toBeVisible();

    await panel
        .getByRole('button', { name: 'Действия с подборкой Новинки' })
        .click();
    await page.getByRole('menuitem', { name: 'Удалить' }).click();
    await page
        .getByRole('dialog', { name: /Удалить подборку/ })
        .getByRole('button', { name: 'Удалить' })
        .click();
    await expect(panel.getByText('Новинки', { exact: true })).toHaveCount(0);
});
