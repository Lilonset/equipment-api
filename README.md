# REST API для системы учёта оборудования

Курсовая работа по ПМ4 «Разработка браузерных приложений», специальность 06130100 «Программное обеспечение (по видам)».

Серверное приложение на **Node.js (ES Modules) + Express.js + Prisma ORM + PostgreSQL**: учёт устройств, мест размещения и истории перемещений, регистрация/вход, JWT, роли `user` и `admin`.

## Возможности

- Полный CRUD оборудования, мест размещения; создание и чтение перемещений
- Регистрация, вход, JWT, `requireAuth` / `requireRole`
- Валидация входных данных (zod), централизованная обработка ошибок (200, 201, 400, 401, 403, 404, 409, 500)
- Связанные запросы Prisma (`include` / `select`), пагинация, фильтры, поиск
- Перемещение выполняется в транзакции: запись в истории + смена текущего места

## ER-диаграмма

![ER-диаграмма базы данных](docs/er-diagram.png)

Картинка: [docs/er-diagram.png](docs/er-diagram.png). Схема БД: [prisma/schema.prisma](prisma/schema.prisma).

## Матрица прав

| Действие | guest | user | admin |
|---|:--:|:--:|:--:|
| `GET /api/health`, регистрация, вход | ✅ | ✅ | ✅ |
| Чтение оборудования, мест, перемещений | ❌ 401 | ✅ | ✅ |
| Создание оборудования, перемещений | ❌ 401 | ✅ | ✅ |
| Изменение / удаление оборудования | ❌ 401 | только своего | любого |
| Создание / изменение / удаление мест | ❌ 401 | ❌ 403 | ✅ |
| Список пользователей, смена ролей | ❌ 401 | ❌ 403 | ✅ |

Владелец записи (`createdById`, `movedById`) всегда берётся из JWT, а не из тела запроса. `passwordHash` никогда не возвращается.

## Установка и запуск

### 1. Требования
- **Node.js 20+** (проверка: `node -v`) — https://nodejs.org
- **PostgreSQL 14+** — https://www.postgresql.org/download/ (запомните пароль пользователя `postgres`)
- Git

### 2. Клонирование и зависимости
```bash
git clone <URL-вашего-репозитория>
cd equipment-api
npm install
```

### 3. Создание базы данных
```bash
psql -U postgres -c "CREATE DATABASE equipment_db;"
```
(или создайте базу в pgAdmin)

### 4. Настройка `.env`
```bash
cp .env.example .env      # Windows: copy .env.example .env
```
Откройте `.env` и укажите свой пароль PostgreSQL в `DATABASE_URL` и длинный случайный `JWT_SECRET` (≥ 32 символов):
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 5. Подготовка Prisma
```bash
npx prisma migrate dev --name init   # создаёт таблицы и папку prisma/migrations, генерирует клиент
```
Папку `prisma/migrations` после первого запуска закоммитьте в репозиторий — это делает схему воспроизводимой (`npx prisma migrate deploy` на другом компьютере).

### 6. Тестовые данные
```bash
npm run db:seed
```
Создаются: `admin@example.com / Admin12345` (admin), `user@example.com / User12345` (user), 5 мест, 6 единиц оборудования, история перемещений. Учётные данные меняются в `.env` (`SEED_*`).

### 7. Запуск
```bash
npm start        # или npm run dev (автоперезапуск)
```
API: `http://localhost:3000/api`. Проверка: `curl http://localhost:3000/api/health` → `{"status":"ok"}`.

Простая HTML-страница со списком оборудования (15 товаров из seed): **http://localhost:3000** (вход подставлен: `user@example.com` / `User12345`).

### 8. Автотесты
```bash
npm test
```
Тесты работают с базой из `.env`, создают свои тестовые записи и удаляют их по завершении.

## Проверка работы (curl)

```bash
# 1. Регистрация (роль всегда user)
curl -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" \
  -d '{"email":"ivan@example.com","name":"Иван","password":"Secret123"}'

# 2. Получение JWT
curl -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"User12345"}'
# скопируйте data.token → TOKEN

# 3. Без токена → 401
curl -i http://localhost:3000/api/equipment

# 4. CRUD оборудования с токеном
curl http://localhost:3000/api/equipment -H "Authorization: Bearer $TOKEN"
curl http://localhost:3000/api/equipment/1 -H "Authorization: Bearer $TOKEN"
curl -X POST http://localhost:3000/api/equipment -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Сканер Epson","inventoryNumber":"INV-0100","locationId":1,"status":"IN_STORAGE"}'
curl -X PATCH http://localhost:3000/api/equipment/1 -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"notes":"Проверен"}'
curl -X DELETE http://localhost:3000/api/equipment/7 -H "Authorization: Bearer $TOKEN"

# 5. Перемещение и история (связанная выборка)
curl -X POST http://localhost:3000/api/movements -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"equipmentId":2,"toLocationId":3,"comment":"Переезд"}'
curl http://localhost:3000/api/equipment/2/movements -H "Authorization: Bearer $TOKEN"

# 6. user создаёт место → 403; admin (войти под admin@example.com) → 201
curl -i -X POST http://localhost:3000/api/locations -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Кабинет 300"}'
```
Готовый демо-сценарий для VS Code (расширение REST Client) со всеми проверками из ТЗ (CRUD, 401, 403, admin): [docs/demo.http](docs/demo.http).

## Структура проекта

```
prisma/schema.prisma      схема БД
prisma/seed.js            тестовые данные
src/config/               env.js, prisma.js
src/routes/               маршруты
src/controllers/          обработчики HTTP
src/services/             бизнес-логика и запросы Prisma
src/middleware/           auth (requireAuth, requireRole), validate, errorHandler
src/validators/           zod-схемы
src/utils/                ApiError, asyncHandler
public/                   простая HTML-страница (index.html, style.css, app.js)
tests/api.test.js         интеграционные тесты (node:test + supertest)
docs/API.md               документация всех endpoint-ов
docs/er-diagram.png       ER-диаграмма
docs/demo.http            демо-сценарий для защиты (REST Client)
docs/INSTRUCTION.md       инструкция по сдаче, защите и объяснение работы
docs/FILES.md             назначение и работа всех файлов, кроме .js
```

## Документация API

Все endpoint-ы описаны в [docs/API.md](docs/API.md). Как сдать и защитить проект: [docs/INSTRUCTION.md](docs/INSTRUCTION.md).

Формат ошибки:
```json
{ "error": { "status": 400, "message": "Ошибка валидации данных", "details": [{ "field": "email", "message": "Некорректный email" }] } }
```

## Безопасность

- Пароли хранятся только как bcrypt-хеш; при входе одинаковый ответ на неверный email и пароль
- JWT (HS256) подписывается `JWT_SECRET` из `.env`; срок жизни — `JWT_EXPIRES_IN`
- Роль в токене фиксируется при входе: после смены роли пользователю нужно войти заново
- `.env`, `node_modules` исключены через `.gitignore`
