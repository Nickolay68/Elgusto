# ElGusto Landing

Лендинг базы отдыха ElGusto с формой бронирования и отправкой заявок в Telegram.

## Что где лежит

- `index.html` - исходный HTML лендинга.
- `css/style.css` - стили сайта.
- `js/main.js` - клиентская логика.
- `assets/` - изображения и видео.
- `server/` - Express backend.
- `public_html/` - собранная копия для локального хоста и деплоя.
- `tests/` - Playwright smoke/e2e тесты.
- `scripts/` - вспомогательные скрипты сборки и разработки.

## Как это работает

Рабочий цикл такой:

1. Ты редактируешь исходники в корне проекта.
2. `npm run dev` синхронизирует изменения в `public_html/`.
3. Локальный сервер отдает `public_html/` на `http://localhost:8000`.

Так не нужно вручную копировать файлы в `public_html/`.

## Быстрый старт

### Локальная разработка

1. Установить зависимости:

   ```bash
   npm install
   ```

2. Запустить dev-режим:

   ```bash
   npm run dev
   ```

3. Открыть сайт:

   ```text
   http://localhost:8000
   ```

### Docker

1. Подготовить `.env`.
2. Запустить контейнеры:

   ```bash
   docker compose up --build
   ```

3. Открыть сайт:

   ```text
   http://localhost:8000
   ```

Полезные команды:

```bash
npm run docker:up
npm run docker:down
npm run docker:logs
npm run docker:build
```

## Что редактировать

Для разработки меняй только исходники:

- `index.html`
- `css/style.css`
- `js/main.js`
- `assets/`

`public_html/` трогать вручную не нужно, он обновляется скриптом.

## Telegram-настройки

Минимальные переменные в `.env`:

```env
TELEGRAM_BOT_TOKEN=your_token
TELEGRAM_CHAT_ID=your_chat_id
TELEGRAM_DRY_RUN=true
PORT=8000
NODE_ENV=development
```

Значения:

- `TELEGRAM_BOT_TOKEN` - токен бота.
- `TELEGRAM_CHAT_ID` - чат, куда отправлять заявки.
- `TELEGRAM_DRY_RUN=true` - тестовый режим без реальной отправки в Telegram.
- `PORT=8000` - порт локального сервера и Docker-контейнера.

Для реальной отправки заявок поставь:

```env
TELEGRAM_DRY_RUN=false
```

## Проверка

### Health check

Проверить, что сервер жив:

```text
http://localhost:8000/health
```

Ожидаемый ответ:

```json
{"ok":true}
```

### Playwright

Запуск тестов:

```bash
npm run test:e2e
```

Запуск с интерфейсом:

```bash
npm run test:ui
```

## Деплой

Для сервера рекомендуется использовать тот же Docker-образ и тот же `docker-compose.yml`.

Типовой запуск:

```bash
docker compose up -d --build
```

Затем можно проксировать трафик на `PORT` через nginx, Caddy или другой reverse proxy.

## Кратко

- Редактируй исходники в корне.
- Запускай `npm run dev`.
- Открывай `http://localhost:8000`.
- Не редактируй `public_html/` вручную.
