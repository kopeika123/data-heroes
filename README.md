# Notification Preferences Service

REST-сервис на TypeScript/Node.js/PostgreSQL для хранения и вычисления пользовательских предпочтений уведомлений.

## Что умеет

- хранит дефолтные настройки уведомлений;
- хранит пользовательские override-настройки;
- хранит глобальные deny-политики по типу/каналу/региону;
- учитывает quiet hours в заданной IANA-таймзоне;
- отдает решение `allow` / `deny` с краткой причиной;
- логирует изменения настроек и результаты evaluate.

## Стек

- TypeScript
- Node.js
- Express
- PostgreSQL
- Vitest

## Запуск

1. Поднять PostgreSQL:

```bash
docker compose up -d
```

По умолчанию `npm run dev` и `npm run start` сами попытаются выполнить `docker compose up -d`, если PostgreSQL еще не доступен.
Если Docker недоступен или автозапуск не нужен, базу можно поднять вручную, а автозапуск отключить через `DB_AUTO_START_DOCKER=false`.

2. Подготовить переменные окружения:

```bash
cp .env.example .env
```

3. Первый запуск автоматически применит миграции и сиды. При желании это можно сделать вручную:

```bash
npm install
npm run db:bootstrap
```

4. Запустить сервис:

```bash
npm run dev
```

По умолчанию сервис поднимается на `http://localhost:3000`.

Swagger UI доступен по адресу `http://localhost:3000/docs`, а raw OpenAPI-спецификация по `http://localhost:3000/openapi.json`.

`npm run dev` и `npm run start` перед запуском приложения автоматически:

- применяют все непримененные миграции;
- выполняют idempotent seed дефолтных предпочтений и глобальных политик.

## Тесты

```bash
npm test
```

Тесты покрывают ключевую доменную логику без обязательного поднятия БД:

- дефолтные настройки нового пользователя;
- пользовательские override-настройки;
- quiet hours;
- глобальные политики;
- идемпотентность повторных изменений.

## API

### `GET /users/:id/preferences`

Возвращает эффективные предпочтения пользователя с учетом дефолтов и override.

### `POST /users/:id/preferences`

Пример:

```json
{
  "preferences": [
    {
      "notificationType": "marketing_email",
      "channel": "email",
      "enabled": false
    }
  ],
  "quietHours": {
    "enabled": true,
    "start": "22:00",
    "end": "08:00",
    "timezone": "Europe/Berlin",
    "appliesTo": "non_transactional"
  }
}
```

### `POST /evaluate`

Пример:

```json
{
  "userId": "user-1",
  "notificationType": "marketing_sms",
  "channel": "sms",
  "region": "EU",
  "datetime": "2026-05-21T21:30:00Z"
}
```

Пример ответа:

```json
{
  "decision": "deny",
  "reason": "blocked_by_global_policy"
}
```

## Архитектура

Структура разделена на четыре слоя:

- `src/domain`: доменные типы и инварианты;
- `src/application`: use cases и интерфейсы репозиториев;
- `src/infrastructure`: Postgres-репозитории, SQL-миграции, логирование;
- `src/http`: Express API и валидация входных данных.

Основная бизнес-логика собрана в `NotificationPreferencesService`:

1. собирает дефолты, override, quiet hours и глобальные политики;
2. вычисляет эффективное состояние предпочтений;
3. применяет deny-политики;
4. проверяет quiet hours;
5. возвращает объяснимое решение.

Идемпотентность изменения настроек обеспечена через `upsert` на уровне persistence и детерминированное слияние состояния на уровне application-сервиса.
