#!/usr/bin/env bash
# scripts/clean-env-from-history.sh
# Удаляет .env из ВСЕЙ истории git и принудительно пушит.
#
# ⚠️  Деструктивная операция:
#   - Переписывает SHA всех коммитов, где .env менялся.
#   - Ломает у всех контрибьюторов локальные клоны (им нужен свежий clone).
#   - Перед запуском ОБЯЗАТЕЛЬНО отзовите токены (BotFather /revoke, OpenAI dashboard),
#     создайте новые и обновите локальный .env.
#
# Использование:
#   ./scripts/clean-env-from-history.sh
#
# Требования:
#   - git-filter-repo (https://github.com/newren/git-filter-repo)
#     установка: pip install git-filter-repo
#       или:  brew install git-filter-repo  /  apt install git-filter-repo
#   - remote с именем `origin` (или передайте REMOTE=...)

set -euo pipefail

REMOTE="${REMOTE:-origin}"
BRANCH="${BRANCH:-master}"

echo "==> 1/4  Проверка зависимостей"
command -v git-filter-repo >/dev/null \
  || { echo "❌  git-filter-repo не найден. Установите: pip install git-filter-repo"; exit 1; }

echo "==> 2/4  Отвязка .env от текущего индекса (на всякий случай)"
git rm --cached .env 2>/dev/null || true

echo "==> 3/4  Перезапись истории без .env (и без .env.local, .env.*.local)"
# --invert-paths удаляет файлы из всех коммитов
# --replace-text затирает содержимое .env, если оно встретится в blob'ах
#             (полезно, если .env когда-нибудь экранировался от .gitignore)
git filter-repo \
  --invert-paths \
  --path .env \
  --path .env.local \
  --path-glob '.env.*.local' \
  --replace-text <(printf 'REDACTED\n') \
  --force

echo "==> 4/4  Пушим перезаписанную историю"
echo "      remote: $REMOTE   branch: $BRANCH"
echo "      ⚠️  После этого пуша ВСЕ контрибьюторы должны сделать свежий clone:"
echo "          rm -rf elgusto && git clone <url> elgusto"
echo
read -r -p "      Продолжить? Введите YES для подтверждения: " confirm
if [[ "$confirm" != "YES" ]]; then
  echo "Отменено."
  exit 1
fi

git push "$REMOTE" "$BRANCH" --force
echo "✅  Готово. Проверьте на GitHub, что .env исчез из истории:"
echo "    https://github.com/<owner>/<repo>/commits/$BRANCH/.env"
