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

  var BATH_PRICE = 3000;
  var TELEGRAM_URL = 'https://t.me/elgustoarkhyz';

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
  var totalNode = document.getElementById('calcTotal');
  var detailsNode = document.getElementById('calcDetails');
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

  function getGuests() {
    var guests = parseInt(guestsInput.value, 10);
    if (isNaN(guests) || guests < 1) return 1;
    return guests;
  }

  function getBathSessions() {
    var sessions = parseInt(bathInput.value, 10);
    if (isNaN(sessions) || sessions < 0) return 0;
    return sessions;
  }

  function buildBookingText(house, nights, guests, bath, pet) {
    var from = parseInputDate(checkinInput.value);
    var to = parseInputDate(checkoutInput.value);
    var parts = [];

    parts.push('Здравствуйте! Хочу забронировать в «Ель Gusto»:');
    parts.push(house.booking + ', ' + formatRange(from, to) +
      ' (' + nights + ' ' + plural(nights, 'ночь', 'ночи', 'ночей') + '),');
    parts.push('гостей: ' + guests + '.');

    if (bath > 0) {
      parts.push('Сеансы бани: ' + bath + ' ' + plural(bath, 'сеанс', 'сеанса', 'сеансов') + '.');
    }

    if (pet) {
      parts.push('С питомцем (по договорённости с администратором).');
    }

    parts.push('Подскажите, есть ли свободные места и какая итоговая стоимость?');
    parts.push('Мой +7 (ххх) ххх хх хх');

    return parts.join(' ');
  }

  function update() {
    var house = HOUSES[currentHouse];
    var nights = getNights();
    var guests = getGuests();
    var bath = getBathSessions();
    var pet = petInput.checked;

    var total = nights > 0 ? house.price * nights + bath * BATH_PRICE : 0;

    totalNode.textContent = nights > 0 ? formatMoney(total) : '—';

    var details = [];

    if (nights > 0) {
      details.push([
        house.label + ' · ' + nights + ' ' + plural(nights, 'ночь', 'ночи', 'ночей'),
        formatMoney(house.price * nights) + ' ₽',
      ]);
    } else {
      details.push(['Укажите даты заезда и выезда', '']);
    }

    if (bath > 0) {
      details.push([
        'Баня · ' + bath + ' ' + plural(bath, 'сеанс', 'сеанса', 'сеансов'),
        formatMoney(bath * BATH_PRICE) + ' ₽',
      ]);
    }

    details.push(['Гостей', String(guests)]);
    details.push(['Питомец', pet ? 'по договорённости' : 'нет']);

    detailsNode.innerHTML = '';
    details.forEach(function (row) {
      var li = document.createElement('li');
      var name = document.createElement('span');
      var value = document.createElement('span');
      name.textContent = row[0];
      value.textContent = row[1];
      li.appendChild(name);
      li.appendChild(value);
      detailsNode.appendChild(li);
    });

    if (nights > 0) {
      textarea.value = buildBookingText(house, nights, guests, bath, pet);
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

  if (sendButton) {
    sendButton.addEventListener('click', function () {
      var text = textarea.value.trim();

      if (getNights() <= 0) {
        setStatus('Сначала выберите даты заезда и выезда.');
        return;
      }

      copyText(text)
        .then(function () {
          setStatus('Текст скопирован. Вставьте его в чат Telegram.');
        })
        .catch(function () {
          setStatus('Скопируйте текст вручную и отправьте его в Telegram.');
        })
        .then(function () {
          window.open(TELEGRAM_URL, '_blank', 'noopener');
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
