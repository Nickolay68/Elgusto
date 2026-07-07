// scripts/check-chats.js
// Разовая диагностика: какие chat_id бот уже знает через getUpdates,
// и есть ли среди них тот, что прописан в TELEGRAM_CHAT_ID.
//
// Безопасность:
//   - TELEGRAM_BOT_TOKEN в лог НЕ выводится (только маска …XXXX).
//   - chat_id из апдейтов показываем полностью — это и есть цель скрипта.
//
// Запуск: node scripts/check-chats.js

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '')
  .replace(/﻿/g, '')
  .replace(/[\r\n]/g, '')
  .trim();

const ENV_CHAT_ID = (process.env.TELEGRAM_CHAT_ID || '').trim();

if (!TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN не задан в .env');
  process.exit(1);
}

const tokenMask = TOKEN.length >= 6
  ? `…${TOKEN.slice(-6)} (len=${TOKEN.length})`
  : `…(len=${TOKEN.length})`;

async function main() {
  console.log('Token:', tokenMask);
  console.log('TELEGRAM_CHAT_ID в .env:', ENV_CHAT_ID || '(пусто)');
  console.log('---');

  const url = `https://api.telegram.org/bot${TOKEN}/getUpdates?timeout=0`;
  const res = await fetch(url);
  const data = await res.json();

  if (!data.ok) {
    console.error('Telegram API вернул ошибку:');
    console.error(JSON.stringify(data, null, 2));
    process.exit(2);
  }

  const updates = data.result || [];
  console.log(`Получено апдейтов: ${updates.length}`);

  if (updates.length === 0) {
    console.log('');
    console.log('Бот не получал ни одного сообщения ни от одного пользователя.');
    console.log('Это значит, что ни один реальный пользователь не нажал /start у бота.');
    console.log('Бот не сможет отправлять сообщения в личку никому из тех, чей chat_id');
    console.log('ты где-то «увидел в настройках» — Telegram так не работает.');
    console.log('');
    console.log('Что делать:');
    console.log('  1. Открой в Telegram ссылку t.me/<username_бота> и нажми Start.');
    console.log('  2. Запусти этот скрипт ещё раз — увидишь свой chat.id.');
    return;
  }

  const seen = new Set();
  for (const u of updates) {
    const msg = u.message;
    if (!msg) continue;
    const cid = String(msg.chat.id);
    if (seen.has(cid)) continue;
    seen.add(cid);
    console.log('');
    console.log(`chat.id = ${cid}`);
    console.log(`  type   = ${msg.chat.type}`);
    console.log(`  title  = ${msg.chat.title || '(нет, личка)'}`);
    console.log(`  from   = ${msg.from?.first_name || ''} ${msg.from?.last_name || ''} (@${msg.from?.username || '—'})`);
    if (msg.from?.id) console.log(`  user.id= ${msg.from.id}`);
    console.log(`  text   = ${JSON.stringify(msg.text || '')}`);
    console.log(`  date   = ${new Date(msg.date * 1000).toISOString()}`);
    if (cid === ENV_CHAT_ID) {
      console.log('  >>> СОВПАДАЕТ с TELEGRAM_CHAT_ID в .env — этот chat_id бот знает.');
    }
  }

  console.log('');
  console.log('---');
  if (ENV_CHAT_ID && !seen.has(ENV_CHAT_ID)) {
    console.log(`ВНИМАНИЕ: TELEGRAM_CHAT_ID=${ENV_CHAT_ID} НЕ найден среди апдейтов.`);
    console.log('Бот не получал сообщений от этого chat_id — sendMessage вернёт "chat not found".');
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(3);
});
