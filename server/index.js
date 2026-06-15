'use strict';

const path = require('path');
const express = require('express');
const dotenv = require('dotenv');

dotenv.config();

const app = express();

const PORT = Number(process.env.PORT) || 3000;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const TELEGRAM_DRY_RUN = isEnabled(process.env.TELEGRAM_DRY_RUN) || process.env.NODE_ENV === 'test';
const PROJECT_ROOT = path.resolve(__dirname, '..');

const ROOM_LABELS = {
  standard: 'Стандарт',
  comfort: 'Комфорт',
  family: 'Семейный',
  deluxe: 'Делюкс',
  loft: 'Лофт',
};

app.use(express.json({ limit: '30kb' }));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(PROJECT_ROOT));

app.post('/api/booking', async function (req, res) {
  try {
    const booking = normalizeBooking(req.body);
    const validationErrors = validateBooking(booking);

    if (validationErrors.length > 0) {
      return res.status(400).json({
        ok: false,
        message: 'Проверьте данные заявки.',
        errors: validationErrors,
      });
    }

    const message = formatBookingMessage(booking);

    if (TELEGRAM_DRY_RUN) {
      console.log('Telegram dry-run is enabled. Booking message was not sent.');
      console.log(message);
    } else {
      if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
        return res.status(500).json({
          ok: false,
          message: 'Telegram-бот не настроен. Проверьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID.',
        });
      }

      await sendTelegramMessage(message);
    }

    return res.json({
      ok: true,
      message: TELEGRAM_DRY_RUN ? 'Заявка принята в тестовом режиме.' : 'Заявка отправлена.',
    });
  } catch (error) {
    console.error('Booking request failed:', error);

    return res.status(500).json({
      ok: false,
      message: 'Не удалось отправить заявку. Попробуйте позже или позвоните нам.',
    });
  }
});

app.get('/health', function (req, res) {
  res.json({
    ok: true,
    service: 'elgusto-landing',
    telegramDryRun: TELEGRAM_DRY_RUN,
  });
});

app.listen(PORT, function () {
  console.log(`ElGusto server is running on http://localhost:${PORT}`);

  if (TELEGRAM_DRY_RUN) {
    console.log('Telegram dry-run mode is enabled. Booking requests will not be sent to Telegram.');
  }
});

function normalizeBooking(payload) {
  const data = payload && typeof payload === 'object' ? payload : {};

  return {
    room: sanitizeString(data.room),
    budget: sanitizeString(data.budget),
    phone: sanitizeString(data.phone),
    page: sanitizeString(data.page),
    createdAt: new Date().toISOString(),
  };
}

function validateBooking(booking) {
  const errors = [];

  if (!booking.room || !ROOM_LABELS[booking.room]) {
    errors.push({
      field: 'room',
      message: 'Выберите тип домика.',
    });
  }

  if (!isValidPhone(booking.phone)) {
    errors.push({
      field: 'phone',
      message: 'Введите корректный номер телефона.',
    });
  }

  return errors;
}

function sanitizeString(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim().slice(0, 500);
}

function isValidPhone(phone) {
  const digits = phone.replace(/\D/g, '');

  if (digits.length !== 11) {
    return false;
  }

  return digits.startsWith('7') || digits.startsWith('8');
}

function formatBookingMessage(booking) {
  const roomLabel = ROOM_LABELS[booking.room] || booking.room;
  const budget = booking.budget || 'Не указан';
  const page = booking.page || 'Не указана';

  return [
    '<b>Новая заявка на бронирование ElGusto</b>',
    '',
    `<b>Домик:</b> ${escapeHtml(roomLabel)}`,
    `<b>Бюджет:</b> ${escapeHtml(budget)}`,
    `<b>Телефон:</b> ${escapeHtml(booking.phone)}`,
    `<b>Страница:</b> ${escapeHtml(page)}`,
    '',
    `<b>Дата заявки:</b> ${escapeHtml(formatDate(booking.createdAt))}`,
  ].join('\n');
}

async function sendTelegramMessage(text) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  if (!response.ok) {
    const responseText = await response.text();

    throw new Error(`Telegram API error: ${response.status} ${responseText}`);
  }

  const data = await response.json();

  if (!data.ok) {
    throw new Error(`Telegram API rejected message: ${JSON.stringify(data)}`);
  }

  return data;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatDate(isoDate) {
  return new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Moscow',
  }).format(new Date(isoDate));
}

function isEnabled(value) {
  return ['1', 'true', 'yes', 'on'].includes(String(value || '').trim().toLowerCase());
}
