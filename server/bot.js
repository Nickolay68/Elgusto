// fetch is available globally in Node 18+

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const OWNER_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const API = `https://api.telegram.org/bot${TOKEN}`;

async function sendMessage(chatId, text, keyboard = null) {
  return fetch(`${API}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      reply_markup: keyboard,
    }),
  });
}

// Убирает постоянную клавиатуру из чата
function hideKeyboard() {
  return { remove_keyboard: true };
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function handleUpdate(update) {
  const message = update.message;
  if (!message) return;

  const chatId = message.chat.id;
  const text = message.text;

  // Запоминаем чаты, с которыми бот уже общался (для диагностики chat_id)
  global.seenChats = global.seenChats || new Map();
  global.seenChats.set(chatId, {
    id: chatId,
    type: message.chat.type,
    title: message.chat.title || '',
    username: message.chat.username || '',
    name: [message.chat.first_name, message.chat.last_name].filter(Boolean).join(' '),
    lastSeen: new Date().toISOString(),
  });

  // simple in-memory state
  global.userState = global.userState || {};
  const state = global.userState[chatId];

  if (text === '/start' || text === '/menu' || text === '/help') {
    return sendMessage(
      chatId,
      'Добро пожаловать в ElGusto 🏔️\n\n' +
        'Напишите одно из слов:\n' +
        '• Домики — варианты и цены\n' +
        '• Баня — баня и чан\n' +
        '• Даты — свободные даты\n' +
        '• Забронировать — оставить заявку\n' +
        '• Вопрос — задать вопрос',
      hideKeyboard()
    );
  }

  const key = normalize(text);

  if (key.indexOf('домик') !== -1) {
    return sendMessage(
      chatId,
      'Доступные варианты:\n\nСтандарт — 6000 ₽\nАфрейм — 15000 ₽\nБарнхаус — 13000 ₽\nБаус — 13000 ₽'
    );
  }

  if (key.indexOf('бан') !== -1 || key.indexOf('чан') !== -1) {
    return sendMessage(
      chatId,
      'Баня на дровах и горячий чан под открытым небом — идеальный способ расслабиться после дороги или прогулки.'
    );
  }

  if (key.indexOf('дат') !== -1) {
    return sendMessage(
      chatId,
      'Напишите желаемые даты — подскажем, что свободно.'
    );
  }

  if (key.indexOf('брон') !== -1) {
    global.userState[chatId] = { step: 'choose_room' };
    return sendMessage(
      chatId,
      'Выберите домик:\n\nСтандарт — 6000 ₽\nАфрейм — 15000 ₽\nБарнхаус — 13000 ₽\nБаус — 13000 ₽\n\n' +
        'Или напишите название домика.',
      hideKeyboard()
    );
  }

  if (key.indexOf('вопрос') !== -1) {
    return sendMessage(chatId, 'Задайте ваш вопрос — ответим как можно быстрее.');
  }

  // booking flow
  if (state?.step === 'choose_room') {
    global.userState[chatId] = { step: 'phone', room: text };
    return sendMessage(chatId, 'Отправьте номер телефона в формате +7...');
  }

  if (state?.step === 'phone') {
    const room = state.room;
    const phone = text;

    // send to owner
    if (OWNER_CHAT_ID) {
      await sendMessage(
        OWNER_CHAT_ID,
        `Новая заявка (бот)\n\nДомик: ${room}\nТелефон: ${phone}\nИсточник: Telegram`
      );
    }

    delete global.userState[chatId];

    return sendMessage(
      chatId,
      'Спасибо! Мы скоро свяжемся с вами ✅',
      hideKeyboard()
    );
  }

  // fallback
  return sendMessage(
    chatId,
    'Напишите /start, чтобы увидеть список команд.',
    hideKeyboard()
  );
}

module.exports = { handleUpdate };
