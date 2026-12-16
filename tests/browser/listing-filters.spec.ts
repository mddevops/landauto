import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { guestStorageState, users } from './support/users';

test.use({ storageState: guestStorageState });

const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
);

async function login(page: Page, email: string, password: string) {
    await page.goto('/login');
    await page.getByLabel('Электронная почта').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page).toHaveURL('/dashboard');
}

test('published catalog listing filters by price query and can be cleared', async ({
    page,
    context,
}) => {
    test.setTimeout(180_000);

    await login(page, users.catalogAdmin.email, users.catalogAdmin.password);
    await page.goto('/platform/catalog');
    await page.getByRole('link', { name: 'Kia', exact: true }).click();
    await page.getByRole('link', { name: 'Rio', exact: true }).click();
    await page
        .getByRole('link', { name: 'IV Рестайлинг, Седан', exact: true })
        .click();
    await page.getByRole('button', { name: 'Добавить цвет' }).click();
    const dialog = page.getByRole('dialog', { name: 'Новый цвет' });
    const colorName = `Белый фильтр ${Date.now().toString(36)}`;
    await dialog.getByLabel('Название цвета').fill(colorName);
    await dialog
        .getByRole('textbox', { name: 'Образец цвета' })
        .fill('#ffffff');
    await dialog.getByRole('button', { name: 'Сохранить' }).click();
    await expect(dialog).toBeHidden();
    const color = page.getByRole('article', { name: `Цвет ${colorName}` });
    await color
        .getByRole('figure')
        .filter({ hasText: 'Три четверти слева' })
        .locator('input[type="file"]')
        .setInputFiles({
            name: 'white.png',
            mimeType: 'image/png',
            buffer: png,
        });

    await context.clearCookies();
    const dealer = users.dealer;
    const siteName = `Фильтры E2E ${Date.now().toString(36)}`;
    await login(page, dealer.email, dealer.password);

    await page.getByRole('link', { name: 'Создать сайт' }).click();
    await page
        .getByRole('group', { name: '2. Шаблон' })
        .getByRole('radio', { name: dealer.start })
        .check();
    await page.getByLabel('Название сайта').fill(siteName);
    await page
        .getByRole('button', { name: 'Создать и открыть дизайнер' })
        .click();
    await expect(page).toHaveURL(/\/designer$/);
    const siteUrl = page.url().replace(/\/designer$/, '');

    await page.goto(`${siteUrl}/sections`);
    await page
        .getByRole('button', {
            name: 'Добавить раздел «Каталог автомобилей»',
        })
        .click();
    await expect(
        page.getByRole('region', { name: 'Раздел «Каталог автомобилей»' }),
    ).toBeVisible();

    await page.goto('/dashboard');
    await page
        .getByRole('link', { name: `Автомобили сайта «${siteName}»` })
        .click();
    await page.getByRole('link', { name: 'Добавить автомобиль' }).click();
    await page.getByRole('button', { name: 'Kia', exact: true }).click();
    await page.getByRole('button', { name: 'Rio', exact: true }).click();
    await page
        .getByRole('button', { name: 'IV Рестайлинг, Седан', exact: true })
        .click();
    await expect(
        page.getByRole('heading', { name: 'Направление и цвета', level: 2 }),
    ).toBeVisible();
    await expect(page.getByRole('checkbox').first()).toBeChecked();
    await page.getByRole('button', { name: 'Далее' }).click();
    await page
        .getByRole('checkbox', { name: 'Выбрать комплектацию Comfort' })
        .check();
    await page
        .getByRole('textbox', { name: 'Цена со скидкой: Comfort' })
        .fill('1 549 900');
    await page.getByRole('button', { name: 'Далее' }).click();
    await page.getByRole('button', { name: 'Добавить', exact: true }).click();
    await expect(
        page.getByRole('heading', { name: 'Kia Rio', level: 1 }),
    ).toBeVisible();

    await page.goto(`${siteUrl}/publishing`);
    await page.getByRole('button', { name: 'Опубликовать' }).click();
    await expect(page.getByText(/Сайт опубликован/).first()).toBeVisible({
        timeout: 60_000,
    });
    const publicUrl = (
        await page.getByTestId('public-url').getAttribute('href')
    )?.replace(/\/$/, '');
    expect(publicUrl).toBeTruthy();

    const visitor = await context.newPage();
    await visitor.goto(`${publicUrl}/catalog`);
    await expect(
        visitor.getByRole('button', { name: /Фильтры/ }),
    ).toBeVisible();
    await visitor.getByRole('button', { name: /Фильтры/ }).click();
    await visitor.getByPlaceholder('от').first().fill('2000000');
    await expect(visitor).toHaveURL(/price_min=2000000/);
    await expect(
        visitor.getByText('Нет автомобилей по выбранным фильтрам.'),
    ).toBeVisible();
    await visitor.getByRole('button', { name: 'Сбросить' }).click();
    await expect(visitor).not.toHaveURL(/price_min=/);
    await expect(
        visitor.getByText('Нет автомобилей по выбранным фильтрам.'),
    ).toHaveCount(0);
});
