'use strict';

const path = require('path');
const fs = require('fs/promises');
const express = require('express');
const dotenv = require('dotenv');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const pino = require('pino');
const { setGlobalDispatcher, ProxyAgent } = require('undici');

dotenv.config();

// --- Proxy support ---
// Если задан TELEGRAM_PROXY_URL (или HTTPS_PROXY) — все встроенные fetch()
// в этом процессе пойдут через указанный HTTPS-прокси. Полезно, когда с
// текущей машины/сервера прямой доступ к api.telegram.org зафильтрован.
//
// Формат: http(s)://user:pass@host:port
// Если прокси не задан — fetch() работает как обычно, без изменений.
(function initProxy() {
  const proxyUrl =
    process.env.TELEGRAM_PROXY_URL ||
    process.env.HTTPS_PROXY ||
    process.env.HTTP_PROXY ||
    process.env.https_proxy ||
    process.env.http_proxy;

  if (!proxyUrl) return;

  try {
    const agent = new ProxyAgent({
      uri: proxyUrl,
      // Таймаут коннекта к прокси — чтобы не висеть вечно, если прокси мёртв.
      connectTimeout: 10_000,
      bodyTimeout: 30_000,
      headersTimeout: 30_000,
    });
    setGlobalDispatcher(agent);
    // Логируем только факт, что прокси включён, и маску хоста (без логина/пароля).
    const masked = proxyUrl.replace(/\/\/[^@]+@/, '//***@');
    console.log('Telegram proxy enabled:', masked);
  } catch (e) {
    console.error('Failed to initialize proxy agent:', e.message);
  }
})();

const app = express();
const logger = pino();
const { handleUpdate } = require('./bot');

const PORT = Number(process.env.PORT) || 8000;
// Hard-sanitize token (remove BOM, spaces, newlines)
const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '')
  .replace(/\uFEFF/g, '')
  .replace(/[\r\n]/g, '')
  .trim();

const TELEGRAM_CHAT_ID = (process.env.TELEGRAM_CHAT_ID || '').trim();

const TELEGRAM_DRY_RUN = isEnabled(process.env.TELEGRAM_DRY_RUN);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PUBLIC_HTML_ROOT = path.join(PROJECT_ROOT, 'public_html');
const LIVE_RELOAD_ENABLED = process.env.NODE_ENV !== 'production' && isEnabled(process.env.LIVE_RELOAD ?? 'true');
const liveReloadClients = new Set();

const ROOM_LABELS = {
  standard: 'Стандарт',
  comfort: 'Комфорт',
  family: 'Семейный',
  deluxe: 'Делюкс',
  loft: 'Лофт',
};

// Skip fail-fast during debugging; we'll log issues instead
if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
  console.warn('Telegram env may be incomplete:', {
    hasToken: Boolean(TELEGRAM_BOT_TOKEN),
    hasChatId: Boolean(TELEGRAM_CHAT_ID),
  });
}

app.use(express.json({ limit: '30kb' }));
app.use(express.urlencoded({ extended: false }));
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        // Open-Meteo — внешний API для виджета погоды в /api/weather и прямого fetch в js/weather.js
        'connect-src': ["'self'", 'https://api.open-meteo.com'],
        'img-src': ["'self'", 'data:', 'https:'],
        'style-src': ["'self'", 'https:', "'unsafe-inline'"],
        // Gismeteo — встраиваемый прогноз погоды в блоке «Осень»
        'frame-src': ["'self'", 'https://www.gismeteo.ru'],
      },
    },
  }),
);
app.use(cors());

// Rate limiting for API
app.use('/api/', rateLimit({
  windowMs: 60 * 1000,
  max: 20,
}));

app.get(['/', '/index.html'], async (req, res, next) => {
  if (!LIVE_RELOAD_ENABLED) {
    return next();
  }

  try {
    const htmlPath = path.join(PUBLIC_HTML_ROOT, 'index.html');
    const html = await fs.readFile(htmlPath, 'utf8');
    res.type('html').send(injectLiveReloadScript(html));
  } catch (error) {
    next(error);
  }
});

app.get('/__live-reload', (req, res) => {
  if (!LIVE_RELOAD_ENABLED) {
    return res.sendStatus(404);
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write('retry: 1000\n\n');

  liveReloadClients.add(res);

  req.on('close', () => {
    liveReloadClients.delete(res);
  });
});

app.post('/__reload', (req, res) => {
  if (!LIVE_RELOAD_ENABLED) {
    return res.sendStatus(404);
  }

  broadcastLiveReload();
  return res.json({ ok: true });
});

app.use(express.static(PUBLIC_HTML_ROOT));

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

    // Deduplication
    if (isDuplicate(booking.phone)) {
      return res.json({ ok: true, message: 'Заявка уже отправлена' });
    }

    const message = formatBookingMessage(booking);

    if (TELEGRAM_DRY_RUN) {
      logger.info('Telegram dry-run enabled');
      logger.info(message);
    } else {
      if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
        return res.status(500).json({
          ok: false,
          message: 'Telegram-бот не настроен. Проверьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID.',
        });
      }

      await sendTelegramMessageWithRetry(message);
    }

    return res.json({
      ok: true,
      message: TELEGRAM_DRY_RUN ? 'Заявка принята в тестовом режиме.' : 'Заявка отправлена.',
    });
  } catch (error) {
    logger.error({ err: error }, 'Booking request failed');

    return res.status(500).json({
      ok: false,
      message: 'Не удалось отправить заявку. Попробуйте позже или позвоните нам.',
    });
  }
});

app.get('/health', async function (req, res) {
  const payload = {
    ok: true,
    service: 'elgusto-landing',
    telegramDryRun: TELEGRAM_DRY_RUN,
    telegramConfigured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID),
    telegramChatIdHint: maskId(TELEGRAM_CHAT_ID),
    uptime: process.uptime(),
  };

  // Диагностика бота по запросу: /health?check=1
  if (req.query.check && TELEGRAM_BOT_TOKEN) {
    try {
      const response = await fetch(
        `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getMe`,
      );
      const data = await response.json();
      payload.telegramBot = data.ok
        ? { ok: true, username: data.result.username }
        : { ok: false, code: data.error_code, description: data.description };
    } catch (error) {
      payload.telegramBot = { ok: false, description: error.message };
    }
  }

  // Список чатов, которые бот уже видел: /health?updates=1
  if (req.query.updates && TELEGRAM_BOT_TOKEN) {
    try {
      const response = await fetch(
        `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?limit=100`,
      );
      const data = await response.json();

      payload.telegramChats = data.ok
        ? Array.from(
            new Map(
              (data.result || [])
                .map((update) => update.message || update.channel_post)
                .filter(Boolean)
                .map((message) => [message.chat.id, {
                  id: message.chat.id,
                  type: message.chat.type,
                  title: message.chat.title || '',
                  username: message.chat.username || '',
                  name: [message.chat.first_name, message.chat.last_name]
                    .filter(Boolean).join(' '),
                }]),
            ).values(),
          )
        : { ok: false, description: data.description };
    } catch (error) {
      payload.telegramChats = { ok: false, description: error.message };
    }
  }

  // Чаты, с которыми бот уже общался: /health?chats=1
  if (req.query.chats) {
    payload.telegramChats = global.seenChats
      ? Array.from(global.seenChats.values())
      : [];
  }

  res.json(payload);
});

// Отправка текста заявки из калькулятора в Telegram
app.post('/api/booking-text', async function (req, res) {
  try {
    const text = sanitizeBookingText(req.body && req.body.text);

    if (!text) {
      return res.status(400).json({
        ok: false,
        message: 'Текст заявки пуст.',
      });
    }

    if (!hasPhone(text)) {
      return res.status(400).json({
        ok: false,
        message: 'Укажите номер телефона в тексте заявки.',
      });
    }

    const message = [
      '<b>Заявка из калькулятора ElGusto</b>',
      '',
      escapeHtml(text),
      '',
      `<b>Дата:</b> ${escapeHtml(formatDate(new Date().toISOString()))}`,
    ].join('\n');

    if (TELEGRAM_DRY_RUN) {
      logger.info('Telegram dry-run enabled');
      logger.info(message);
    } else {
      if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
        return res.status(503).json({
          ok: false,
          message: 'Telegram-бот не настроен.',
        });
      }

      await sendTelegramMessageWithRetry(message);
    }

    return res.json({
      ok: true,
      message: TELEGRAM_DRY_RUN ? 'Заявка принята в тестовом режиме.' : 'Заявка отправлена.',
    });
  } catch (error) {
    logger.error({ err: error }, 'Booking text request failed');

    return res.status(500).json({
      ok: false,
      message: 'Не удалось отправить заявку.',
      detail: String(error.message || '').slice(0, 300),
    });
  }
});



// Telegram webhook
app.post('/telegram-webhook', async (req, res) => {
  try {
    await handleUpdate(req.body);
    res.sendStatus(200);
  } catch (e) {
    logger.error({ err: e }, 'Telegram webhook error');
    res.sendStatus(500);
  }
});

app.listen(PORT, function () {
  logger.info(`ElGusto server is running on http://localhost:${PORT}`);

  if (TELEGRAM_DRY_RUN) {
    logger.info('Telegram dry-run mode enabled. Polling is disabled.');
  } else {
    logger.info('Starting Telegram polling...');
    startTelegramPolling();
  }
});

process.on('SIGTERM', () => {
  logger.info('Shutting down...');
  stopTelegramPolling();
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('Shutting down (SIGINT)...');
  stopTelegramPolling();
  process.exit(0);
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

  if (booking.phone.length > 20) {
    errors.push({ field: 'phone', message: 'Слишком длинный номер.' });
  }

  // budget removed

  return errors;
}

// Маскирует id: показывает длину и последние 2 символа
function maskId(value) {
  const id = String(value || '');
  if (!id) return '';
  return id.length + ':' + '*'.repeat(Math.max(0, id.length - 2)) + id.slice(-2);
}

function sanitizeString(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.trim().slice(0, 500);
}

function sanitizeBookingText(value) {
  if (typeof value !== 'string') {
    return '';
  }

  return value.replace(/\r\n/g, '\n').trim().slice(0, 3500);
}

function hasPhone(text) {
  return String(text).replace(/\D/g, '').length >= 11;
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
  const page = booking.page || 'Не указана';

  return [
    '<b>Новая заявка на бронирование ElGusto</b>',
    '',
    `<b>Домик:</b> ${escapeHtml(roomLabel)}`,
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

async function sendTelegramMessageWithRetry(text, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return await sendTelegramMessage(text);
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}

// Simple in-memory deduplication
const recentPhones = new Map();

function isDuplicate(phone) {
  const now = Date.now();
  const last = recentPhones.get(phone);

  if (last && now - last < 60_000) return true;

  recentPhones.set(phone, now);
  return false;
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

function injectLiveReloadScript(html) {
  const script = `
<script>
(function () {
  if (window.__ELGUSTO_LIVE_RELOAD__) return;
  window.__ELGUSTO_LIVE_RELOAD__ = true;

  function connect() {
    var source = new EventSource('/__live-reload');

    source.addEventListener('reload', function () {
      window.location.reload();
    });

    source.onerror = function () {
      source.close();
      window.setTimeout(connect, 1000);
    };
  }

  connect();
})();
</script>`;

  if (html.includes('</body>')) {
    return html.replace('</body>', `${script}\n</body>`);
  }

  return html + script;
}

function broadcastLiveReload() {
  const payload = `event: reload\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;

  for (const client of liveReloadClients) {
    try {
      client.write(payload);
    } catch (error) {
      liveReloadClients.delete(client);
    }
  }
}

// --- Telegram polling ---
let tgOffset = 0;
let tgPollingActive = false;
const POLL_TIMEOUT_SEC = 25;     // long-poll: висим до 25 сек, ждём апдейты
const POLL_PAUSE_MS = 1000;      // пауза между итерациями, чтобы не молотить
const POLL_BACKOFF_MS = 5000;    // пауза при сетевых ошибках

async function pollOnce() {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates?offset=${tgOffset}&timeout=${POLL_TIMEOUT_SEC}`;

  const res = await fetch(url);
  const data = await res.json();

  // 409 = кто-то ещё polling'ится с тем же токеном. Не падаем, ждём и пробуем снова.
  if (data.error_code === 409) {
    logger.warn({ data }, 'Telegram getUpdates conflict (409) — another instance is polling?');
    return { conflict: true };
  }

  if (!data.ok) {
    logger.error({ data }, 'Telegram getUpdates error');
    return { error: data };
  }

  for (const update of data.result) {
    tgOffset = update.update_id + 1;
    await handleUpdate(update);
  }

  return { updates: data.result.length };
}

function startTelegramPolling() {
  if (tgPollingActive) {
    logger.warn('Telegram polling already started, skipping duplicate start');
    return;
  }
  tgPollingActive = true;

  logger.info('Starting Telegram polling...');

  (async function loop() {
    while (tgPollingActive) {
      try {
        await pollOnce();
        await new Promise(r => setTimeout(r, POLL_PAUSE_MS));
      } catch (e) {
        // Сетевые ошибки (ECONNRESET, DNS, etc.) — не падаем, делаем backoff
        logger.error({ err: e }, 'Polling error, backing off');
        await new Promise(r => setTimeout(r, POLL_BACKOFF_MS));
      }
    }
    logger.info('Telegram polling stopped');
  })();
}

function stopTelegramPolling() {
  tgPollingActive = false;
}
