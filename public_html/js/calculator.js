/* ============================================
   ElGusto — калькулятор стоимости проживания
   Примерные цены за ночь. Точную стоимость
   подтверждает администратор.
   ============================================ */

(function () {
  'use strict';

  var HOUSES = {
    standard: { label: 'STANDARD', booking: 'Стандарт', price: 6000 },
    aframe: { label: 'A-FRAME', booking: 'А-фрейм', price: 15000 },
    barnhouse: { label: 'BARN HOUSE', booking: 'Барнхаус', price: 13000 },
    cubehouse: { label: 'CUBE HOUSE', booking: 'Cube House', price: 13000 },
    loghouse: { label: 'LOG HOUSE', booking: 'Сруб', price: 12000 },
  };

  var BATH_PRICE = 7000;
  var BATH_HOURS = 2;
  var CHAN_PRICE = 5000;

  var MONTHS = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
  ];

  var form = document.getElementById('calcForm');
  var housesBox = document.getElementById('calcHouses');
  var checkinInput = document.getElementById('calcCheckin');
  var checkoutInput = document.getElementById('calcCheckout');
  var guestsInput = document.getElementById('calcGuests');
  var bathInput = document.getElementById('calcBath');
  var petInput = document.getElementById('calcPet');
  var petState = document.getElementById('calcPetState');
  var nightsNum = document.getElementById('calcNights');
  var nightsWord = document.getElementById('calcNightsWord');
  var bathSumNode = document.getElementById('calcBathSum');
  var chanPriceNode = document.getElementById('calcChanPrice');
  var totalNode = document.getElementById('calcTotal');
  var textarea = document.getElementById('calcBookingText');
  var sendButton = document.getElementById('calcSend');
  var statusNode = document.getElementById('calcStatus');

  if (!form || !housesBox || !totalNode || !textarea) return;

  var currentHouse = 'standard';

  function pad(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function toInputDate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function parseInputDate(value) {
    if (!value) return null;
    var parts = value.split('-');
    if (parts.length !== 3) return null;
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return isNaN(date.getTime()) ? null : date;
  }

  function plural(number, one, few, many) {
    var mod10 = number % 10;
    var mod100 = number % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  }

  function formatMoney(value) {
    return value.toLocaleString('ru-RU').replace(/\u00a0/g, ' ');
  }

  function formatRange(from, to) {
    if (from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()) {
      return from.getDate() + '–' + to.getDate() + ' ' + MONTHS[from.getMonth()];
    }
    return (
      from.getDate() + ' ' + MONTHS[from.getMonth()] +
      ' – ' + to.getDate() + ' ' + MONTHS[to.getMonth()]
    );
  }

  function getNights() {
    var from = parseInputDate(checkinInput.value);
    var to = parseInputDate(checkoutInput.value);
    if (!from || !to) return 0;
    var nights = Math.round((to - from) / 86400000);
    return nights > 0 ? nights : 0;
  }

  function getNumber(input, min, fallback) {
    var value = parseInt(input.value, 10);
    if (isNaN(value) || value < min) return fallback;
    return value;
  }

  function formatPhone(digits) {
    if (!digits) return '';

    if (digits.charAt(0) === '8') digits = '7' + digits.slice(1);
    if (digits.charAt(0) !== '7') digits = '7' + digits;

    var rest = digits.slice(1, 11);
    var out = '+7';

    if (rest.length > 0) out += ' (' + rest.slice(0, 3);
    if (rest.length >= 3) out += ')';
    if (rest.length > 3) out += ' ' + rest.slice(3, 6);
    if (rest.length > 6) out += '-' + rest.slice(6, 8);
    if (rest.length > 8) out += '-' + rest.slice(8, 10);

    return out;
  }

  // Номер, который гость вписал в текст брони вместо заглушки
  function getPhoneFromText() {
    if (!textarea) return '';

    var index = textarea.value.lastIndexOf('Мой');
    if (index === -1) return '';

    var digits = textarea.value.slice(index + 3).replace(/\D/g, '');
    if (digits.length < 11) return '';

    var picked = pickPhoneDigits(digits);
    if (picked.charAt(0) === '8') picked = '7' + picked.slice(1);
    if (picked.charAt(0) !== '7') picked = '7' + picked.slice(0, 10);

    return picked.length === 11 ? picked : '';
  }

  function buildBookingText(house, nights, guests, bath, pet, phoneDigits) {
    var from = parseInputDate(checkinInput.value);
    var to = parseInputDate(checkoutInput.value);
    var parts = [];

    parts.push('Здравствуйте! Хочу забронировать в «Ель Gusto»:');
    parts.push(house.booking + ', ' + formatRange(from, to) +
      ' (' + nights + ' ' + plural(nights, 'ночь', 'ночи', 'ночей') + '),');
    parts.push('гостей: ' + guests + '.');

    if (bath > 0) {
      parts.push('Сеансы бани: ' + bath + ' ' + plural(bath, 'сеанс', 'сеанса', 'сеансов') +
        ' по ' + BATH_HOURS + ' часа (' + formatMoney(bath * BATH_PRICE) + ' ₽).');
    }

    if (pet) {
      parts.push('С питомцем (по договорённости с администратором).');
    }

    parts.push('Подскажите, есть ли свободные места и какая итоговая стоимость?');

    if (phoneDigits && phoneDigits.length === 11) {
      parts.push('Мой ' + formatPhone(phoneDigits) + '.');
    } else {
      parts.push('Мой +7 (ххх) ххх хх хх');
    }

    return parts.join(' ');
  }

  function update() {
    var house = HOUSES[currentHouse];
    var nights = getNights();
    var guests = getNumber(guestsInput, 1, 1);
    var bath = getNumber(bathInput, 0, 0);
    var pet = petInput.checked;

    nightsNum.textContent = nights;
    nightsWord.textContent = plural(nights, 'ночь', 'ночи', 'ночей');

    var total = nights > 0 ? house.price * nights + bath * BATH_PRICE : 0;
    totalNode.textContent = nights > 0 ? formatMoney(total) : '—';

    if (bathSumNode) {
      if (bath > 0) {
        bathSumNode.textContent =
          bath + ' ' + plural(bath, 'сеанс', 'сеанса', 'сеансов') +
          ' × ' + BATH_HOURS + ' ч = ' + bath * BATH_HOURS + ' ч · ' +
          formatMoney(bath * BATH_PRICE) + ' ₽';
      } else {
        bathSumNode.textContent = '1 сеанс = ' + BATH_HOURS + ' часа · ' + formatMoney(BATH_PRICE) + ' ₽';
      }
    }

    if (chanPriceNode) {
      chanPriceNode.textContent = formatMoney(CHAN_PRICE) + ' ₽';
    }

    petState.textContent = pet ? 'вкл.' : 'выкл.';

    if (nights > 0) {
      textarea.value = buildBookingText(house, nights, guests, bath, pet, getPhoneFromText());
    } else {
      textarea.value = 'Выберите даты заезда и выезда, чтобы получить текст брони.';
    }
  }

  function selectHouse(key) {
    if (!HOUSES[key]) return;
    currentHouse = key;

    housesBox.querySelectorAll('.calc__house').forEach(function (button) {
      var active = button.getAttribute('data-house') === key;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', active ? 'true' : 'false');
    });

    update();
  }

  housesBox.addEventListener('click', function (event) {
    var button = event.target.closest('.calc__house');
    if (!button) return;
    selectHouse(button.getAttribute('data-house'));
  });

  [checkinInput, checkoutInput, guestsInput, bathInput].forEach(function (input) {
    input.addEventListener('input', update);
    input.addEventListener('change', update);
  });

  petInput.addEventListener('change', update);

  // При клике в текст брони выделяем заглушку телефона,
  // чтобы гость сразу вписал свой номер поверх неё
  var PHONE_STUB = '+7 (ххх) ххх хх хх';

  // Из любой последовательности цифр выбираем корректные 11 цифр номера
  function pickPhoneDigits(digits) {
    if (!digits) return '';

    if (digits.length <= 11) return digits;

    // Ищем последнюю группу из 11 цифр, начинающуюся с 7 или 8
    for (var i = digits.length - 11; i >= 0; i--) {
      var chunk = digits.slice(i, i + 11);
      if (chunk.charAt(0) === '7' || chunk.charAt(0) === '8') return chunk;
    }

    // Иначе оставляем последние 11 цифр
    return digits.slice(-11);
  }

  // Заменяет хвост после слова «Мой» на нормализованный номер
  function normalizePhoneInText() {
    var marker = 'Мой';
    var index = textarea.value.lastIndexOf(marker);
    if (index === -1) return;

    var head = textarea.value.slice(0, index + marker.length);
    var tail = textarea.value.slice(index + marker.length);

    // Трогаем хвост, только если в нём нет постороннего текста
    if (/[^\d\s()+-]/.test(tail)) return;

    var digits = tail.replace(/\D/g, '');
    var next = digits.length === 0
      ? ' ' + PHONE_STUB
      : ' ' + formatPhone(pickPhoneDigits(digits));

    if (textarea.value === head + next) return;

    textarea.value = head + next;
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }

  textarea.addEventListener('focus', function () {
    setTimeout(function () {
      var start = textarea.value.indexOf(PHONE_STUB);
      if (start === -1) return;

      var pos = textarea.selectionStart;
      if (pos >= start && pos <= start + PHONE_STUB.length) {
        textarea.setSelectionRange(start, start + PHONE_STUB.length);
      }
    }, 0);
  });

  // Ограничиваем количество цифр в номере
  textarea.addEventListener('input', function () {
    var index = textarea.value.lastIndexOf('Мой');
    if (index === -1) return;

    var tail = textarea.value.slice(index + 3);
    if (/[^\d\s()+-]/.test(tail)) return;

    if (tail.replace(/\D/g, '').length > 11) {
      normalizePhoneInText();
    }
  });

  // Приводим вписанный номер к виду +7 (999) 999-99-99
  textarea.addEventListener('blur', function () {
    normalizePhoneInText();
  });

  document.querySelectorAll('.calc__step').forEach(function (button) {
    button.addEventListener('click', function () {
      var target = button.getAttribute('data-counter') === 'guests' ? guestsInput : bathInput;
      var min = parseInt(target.getAttribute('min'), 10);
      var max = parseInt(target.getAttribute('max'), 10);
      var delta = parseInt(button.getAttribute('data-delta'), 10);
      var value = parseInt(target.value, 10);

      if (isNaN(value)) value = min;

      var next = Math.min(max, Math.max(min, value + delta));
      target.value = String(next);
      update();
    });
  });

  checkinInput.addEventListener('change', function () {
    if (!checkinInput.value) return;

    var from = parseInputDate(checkinInput.value);
    var minCheckout = new Date(from.getTime() + 86400000);
    checkoutInput.min = toInputDate(minCheckout);

    if (!checkoutInput.value || parseInputDate(checkoutInput.value) <= from) {
      checkoutInput.value = toInputDate(minCheckout);
    }

    update();
  });

  function setStatus(message) {
    if (statusNode) statusNode.textContent = message;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve, reject) {
      textarea.select();
      try {
        document.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
      } catch (error) {
        reject(error);
      }
    });
  }

  // База API: при открытии с диска (file://) шлём на рабочий сайт
  function apiBase() {
    var origin = window.location.origin;

    if (!origin || origin === 'null' || origin.indexOf('file:') === 0) {
      return 'https://elgusto-xm6c.onrender.com';
    }

    return origin;
  }

  function sendBooking(text) {
    return fetch(apiBase() + '/api/booking-text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text }),
    }).then(function (response) {
      return response.json().catch(function () {
        return { ok: false, message: 'Сервер вернул некорректный ответ.' };
      }).then(function (data) {
        if (!response.ok || !data.ok) {
          throw new Error(data.message || 'Не удалось отправить заявку.');
        }
        return data;
      });
    });
  }

  // Резервный вариант: копируем текст и открываем окно «Поделиться» Telegram.
  // url обязателен, иначе Telegram перебрасывает на telegram.org.
  function shareToTelegram(text) {
    var url = 'https://t.me/share/url?url=' +
      encodeURIComponent(apiBase()) +
      '&text=' + encodeURIComponent(text);

    copyText(text).catch(function () {});
    window.open(url, '_blank', 'noopener');
  }

  if (sendButton) {
    sendButton.addEventListener('click', function () {
      var text = textarea.value.trim();

      if (getNights() <= 0) {
        setStatus('Сначала выберите даты заезда и выезда.');
        return;
      }

      if (!getPhoneFromText()) {
        setStatus('Впишите номер телефона в текст заявки вместо +7 (ххх) ххх хх хх.');
        textarea.focus();
        return;
      }

      sendButton.disabled = true;
      setStatus('Отправляем заявку…');

      sendBooking(text)
        .then(function (data) {
          setStatus(data.message || 'Заявка отправлена.');
        })
        .catch(function () {
          setStatus('Не удалось отправить с сайта — открыли Telegram, вставьте текст в поле сообщения.');
          shareToTelegram(text);
        })
        .then(function () {
          sendButton.disabled = false;
        });
    });
  }

  // Значения по умолчанию: заезд сегодня, выезд через 2 дня
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var tomorrow = new Date(today.getTime() + 86400000);
  var checkout = new Date(today.getTime() + 2 * 86400000);

  checkinInput.min = toInputDate(today);
  checkoutInput.min = toInputDate(tomorrow);
  checkinInput.value = toInputDate(today);
  checkoutInput.value = toInputDate(checkout);

  selectHouse('standard');
})();
