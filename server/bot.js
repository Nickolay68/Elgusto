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

function mainKeyboard() {
  return {
    keyboard: [
      ['📅 Свободные даты', '🏡 Домики'],
      ['♨️ Баня и чан', '📞 Забронировать'],
      ['💬 Вопрос'],
    ],
    resize_keyboard: true,
  };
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

  if (text === '/start') {
    return sendMessage(
      chatId,
      'Добро пожаловать в ElGusto 🏔️\nВыберите, что вас интересует:',
      mainKeyboard()
    );
  }

  if (text === '🏡 Домики') {
    return sendMessage(
      chatId,
      'Доступные варианты:\n\nСтандарт — 6000 ₽\nАфрейм — 15000 ₽\nБарнхаус — 13000 ₽\nБаус — 13000 ₽'
    );
  }

  if (text === '♨️ Баня и чан') {
    return sendMessage(
      chatId,
      'Баня на дровах и горячий чан под открытым небом — идеальный способ расслабиться после дороги или прогулки.'
    );
  }

  if (text === '📅 Свободные даты') {
    return sendMessage(
      chatId,
      'Напишите желаемые даты — подскажем, что свободно.'
    );
  }

  if (text === '📞 Забронировать') {
    global.userState[chatId] = { step: 'choose_room' };
    return sendMessage(
      chatId,
      'Выберите домик:',
      {
        keyboard: [
          ['Стандарт — 6000 ₽'],
          ['Афрейм — 15000 ₽'],
          ['Барнхаус — 13000 ₽'],
          ['Баус — 13000 ₽'],
        ],
        resize_keyboard: true,
      }
    );
  }

  if (text === '💬 Вопрос') {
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
      mainKeyboard()
    );
  }

  // fallback
  return sendMessage(chatId, 'Напишите /start чтобы открыть меню');
}

module.exports = { handleUpdate };
