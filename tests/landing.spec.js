'use strict';

const { test, expect } = require('@playwright/test');

const SECTION_IDS = ['hero', 'about', 'rooms', 'services', 'summer', 'winter', 'contacts'];

test.describe('ElGusto landing', function () {
  test('страница открывается, основные блоки видны, создаётся полный скриншот', async function ({
    page,
  }, testInfo) {
    await page.goto('/');

    await expect(page).toHaveTitle(/ElGusto/);
    await expect(page.locator('#header')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'ElGusto' })).toBeVisible();
    await expect(page.getByText('База отдыха · Архыз, Кавказ')).toBeVisible();

    for (const sectionId of SECTION_IDS) {
      await expect(page.locator(`#${sectionId}`)).toBeVisible();
    }

    await expect(page.getByRole('link', { name: /Забронировать/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Позвонить/i }).first()).toBeVisible();
    await expect(page.locator('#bookingForm')).toBeVisible();

    const screenshotPath = testInfo.outputPath('landing-full-page.png');

    await page.screenshot({
      path: screenshotPath,
      fullPage: true,
    });

    await testInfo.attach('Полный скриншот лендинга', {
      path: screenshotPath,
      contentType: 'image/png',
    });
  });

  test('backend health endpoint отвечает корректно', async function ({ request }) {
    const response = await request.get('/health');
    const data = await response.json();

    expect(response.ok()).toBeTruthy();
    expect(data.ok).toBe(true);
    expect(data.service).toBe('elgusto-landing');
    expect(data.telegramDryRun).toBe(true);
  });

  test('плавная навигация переводит к форме контактов', async function ({ page }) {
    await page.goto('/');

    await page.getByRole('link', { name: 'Контакты' }).click();

    await expect(page.locator('#contacts')).toBeInViewport();
    await expect(page.locator('#bookingForm')).toBeVisible();
  });

  test('мобильное меню открывается и закрывается по ссылке', async function ({ page }) {
    await page.setViewportSize({
      width: 390,
      height: 844,
    });

    await page.goto('/');

    const burger = page.locator('#burger');
    const nav = page.locator('#nav');

    await expect(burger).toBeVisible();
    await expect(nav).not.toHaveClass(/is-open/);

    await burger.click();

    await expect(burger).toHaveAttribute('aria-expanded', 'true');
    await expect(nav).toHaveClass(/is-open/);

    await nav.getByRole('link', { name: 'Контакты' }).click();

    await expect(burger).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).not.toHaveClass(/is-open/);
    await expect(page.locator('#contacts')).toBeInViewport();
  });

  test('lightbox открывает галерею номеров, переключает изображение и закрывается', async function ({
    page,
  }) {
    await page.goto('/');

    const lightbox = page.locator('#lightbox');
    const lightboxImg = page.locator('#lightboxImg');

    await page.locator('[data-lightbox="rooms"]').first().click();

    await expect(lightbox).toHaveClass(/is-active/);
    await expect(lightbox).toHaveAttribute('aria-hidden', 'false');
    await expect(lightboxImg).toHaveAttribute('src', /assets\/images\/rooms\//);

    const firstImageSrc = await lightboxImg.getAttribute('src');

    await page.locator('#lightboxNext').click();

    await expect(lightboxImg).not.toHaveAttribute('src', firstImageSrc || '');

    await page.keyboard.press('Escape');

    await expect(lightbox).not.toHaveClass(/is-active/);
    await expect(lightbox).toHaveAttribute('aria-hidden', 'true');
  });

  test('форма бронирования показывает ошибки и успешно отправляется в dry-run режиме', async function ({
    page,
  }) {
    await page.goto('/');

    const form = page.locator('#bookingForm');
    const roomSelect = page.locator('#bookingRoom');
    const phoneInput = page.locator('#bookingPhone');
    const submitButton = page.locator('.booking-form__submit');
    const phoneError = page.locator('[data-error-for="phone"]');
    const success = page.locator('#bookingSuccess');

    await expect(form).toBeVisible();

    await roomSelect.selectOption('standard');
    await phoneInput.fill('123');
    await submitButton.click();

    await expect(phoneError).toBeVisible();
    await expect(success).toBeHidden();

    await phoneInput.fill('+7 (999) 123-45-67');
    await submitButton.click();

    await expect(success).toBeVisible();
    await expect(success).toContainText('Спасибо!');
    await expect(form).toBeHidden();
  });
});
