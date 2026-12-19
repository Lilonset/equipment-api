# Документация API

Базовый URL: `http://localhost:3000/api`. Все запросы и ответы — JSON (`Content-Type: application/json`).
Защищённые endpoint-ы требуют заголовок `Authorization: Bearer <JWT>`.

**Общие ошибки** (применимы ко всем защищённым endpoint-ам):

| Код | Когда |
|---|---|
| 400 | ошибка валидации тела / параметров / query, некорректный JSON |
| 401 | нет токена, токен недействителен или просрочен |
| 403 | роль или владение ресурсом не позволяют действие |
| 404 | ресурс или маршрут не найден |
| 409 | конфликт (дубликат уникального поля, нарушение бизнес-правила) |
| 500 | внутренняя ошибка сервера |

Формат ошибки:
```json
{ "error": { "status": 400, "message": "Ошибка валидации данных", "details": [{ "field": "name", "message": "name: минимум 2 симв." }] } }
```

Формат списков: `{ "data": [...], "meta": { "page": 1, "limit": 10, "total": 25, "totalPages": 3 } }`.

Статусы оборудования (`status`): `IN_USE`, `IN_STORAGE`, `REPAIR`, `WRITTEN_OFF`.

## Содержание

| # | Метод | URL | Доступ |
|---|---|---|---|
| 1 | GET | /api/health | guest |
| 2 | POST | /api/auth/register | guest |
| 3 | POST | /api/auth/login | guest |
| 4 | GET | /api/auth/me | user, admin |
| 5 | GET | /api/users | admin |
| 6 | PATCH | /api/users/:id/role | admin |
| 7 | GET | /api/locations | user, admin |
| 8 | GET | /api/locations/:id | user, admin |
| 9 | GET | /api/locations/:id/equipment | user, admin |
| 10 | POST | /api/locations | admin |
| 11 | PATCH | /api/locations/:id | admin |
| 12 | DELETE | /api/locations/:id | admin |
| 13 | GET | /api/equipment | user, admin |
| 14 | GET | /api/equipment/:id | user, admin |
| 15 | GET | /api/equipment/:id/movements | user, admin |
| 16 | POST | /api/equipment | user, admin |
| 17 | PATCH | /api/equipment/:id | владелец или admin |
| 18 | DELETE | /api/equipment/:id | владелец или admin |
| 19 | GET | /api/movements | user, admin |
| 20 | GET | /api/movements/:id | user, admin |
| 21 | POST | /api/movements | user, admin |

---

## Служебное

### 1. GET /api/health
- **Назначение:** проверка работоспособности сервера.
- **Доступ:** guest (токен не нужен). **Заголовки:** —. **Параметры:** —.
- **Response 200:** `{ "status": "ok" }`
- **Ошибки:** —

---

## Аутентификация

### 2. POST /api/auth/register
- **Назначение:** регистрация пользователя. Роль всегда `user` (поле `role` в теле игнорируется).
- **Доступ:** guest. **Заголовки:** `Content-Type: application/json`.
- **Body:** `email` (строка, email, уникальный), `name` (2–100 симв.), `password` (8–72 симв., буква и цифра).
- **Request:**
```json
{ "email": "ivan@example.com", "name": "Иван Петров", "password": "Secret123" }
```
- **Response 201:**
```json
{ "data": { "id": 3, "email": "ivan@example.com", "name": "Иван Петров", "role": "user", "createdAt": "2026-11-24T12:00:00.000Z" } }
```
- **Ошибки:** 400 (невалидные поля), 409 (email уже зарегистрирован).

### 3. POST /api/auth/login
- **Назначение:** вход, получение JWT.
- **Доступ:** guest. **Заголовки:** `Content-Type: application/json`.
- **Body:** `email`, `password`.
- **Request:**
```json
{ "email": "user@example.com", "password": "User12345" }
```
- **Response 200:**
```json
{ "data": { "token": "eyJhbGciOiJIUzI1NiIs...", "tokenType": "Bearer", "expiresIn": "1h",
  "user": { "id": 2, "email": "user@example.com", "name": "Сотрудник", "role": "user" } } }
```
- **Ошибки:** 400 (невалидные поля), 401 (неверный email или пароль).

### 4. GET /api/auth/me
- **Назначение:** данные текущего пользователя по токену.
- **Доступ:** user, admin. **Заголовки:** `Authorization: Bearer <token>`.
- **Response 200:** `{ "data": { "id": 2, "email": "user@example.com", "name": "Сотрудник", "role": "user", "createdAt": "..." } }`
- **Ошибки:** 401.

---

## Пользователи

### 5. GET /api/users
- **Назначение:** список пользователей (без `passwordHash`).
- **Доступ:** admin. **Заголовки:** `Authorization`.
- **Response 200:** `{ "data": [ { "id": 1, "email": "admin@example.com", "name": "Администратор", "role": "admin", "createdAt": "..." } ] }`
- **Ошибки:** 401, 403 (роль user).

### 6. PATCH /api/users/:id/role
- **Назначение:** смена роли пользователя.
- **Доступ:** admin. **Заголовки:** `Authorization`, `Content-Type`.
- **Параметры:** `id` — id пользователя. **Body:** `role` — `user` | `admin`.
- **Request:** `{ "role": "admin" }`
- **Response 200:** `{ "data": { "id": 3, "email": "ivan@example.com", "name": "Иван Петров", "role": "admin", "createdAt": "..." } }`
- **Ошибки:** 400 (неверная роль, попытка изменить свою роль), 401, 403, 404 (пользователь не найден).

---

## Места размещения

### 7. GET /api/locations
- **Назначение:** список мест с количеством оборудования (`_count`).
- **Доступ:** user, admin. **Заголовки:** `Authorization`.
- **Query:** `page` (≥1, по умолчанию 1), `limit` (1–100, по умолчанию 10).
- **Response 200:**
```json
{ "data": [ { "id": 1, "name": "Склад", "description": "Центральный склад, 1 этаж", "createdAt": "...", "_count": { "equipment": 2 } } ],
  "meta": { "page": 1, "limit": 10, "total": 5, "totalPages": 1 } }
```
- **Ошибки:** 400, 401.

### 8. GET /api/locations/:id
- **Назначение:** одно место.
- **Доступ:** user, admin. **Заголовки:** `Authorization`. **Параметры:** `id`.
- **Response 200:** `{ "data": { "id": 1, "name": "Склад", "description": "...", "createdAt": "...", "_count": { "equipment": 2 } } }`
- **Ошибки:** 400, 401, 404.

### 9. GET /api/locations/:id/equipment
- **Назначение:** оборудование, находящееся сейчас в месте (связанная выборка).
- **Доступ:** user, admin. **Заголовки:** `Authorization`. **Параметры:** `id`.
- **Response 200:** `{ "data": [ { "id": 3, "name": "Проектор Epson EB-X49", "inventoryNumber": "INV-0003", "status": "IN_STORAGE" } ] }`
- **Ошибки:** 400, 401, 404.

### 10. POST /api/locations
- **Назначение:** создание места.
- **Доступ:** admin. **Заголовки:** `Authorization`, `Content-Type`.
- **Body:** `name` (2–100, уникальное), `description` (необязательно, до 500).
- **Request:** `{ "name": "Кабинет 300", "description": "Аудитория" }`
- **Response 201:** `{ "data": { "id": 6, "name": "Кабинет 300", "description": "Аудитория", "createdAt": "..." } }`
- **Ошибки:** 400, 401, 403, 409 (имя занято).

### 11. PATCH /api/locations/:id
- **Назначение:** изменение места (достаточно одного поля).
- **Доступ:** admin. **Заголовки:** `Authorization`, `Content-Type`. **Параметры:** `id`.
- **Body:** `name` и/или `description`.
- **Request:** `{ "description": "Обновлённое описание" }`
- **Response 200:** `{ "data": { "id": 6, "name": "Кабинет 300", "description": "Обновлённое описание", "createdAt": "..." } }`
- **Ошибки:** 400 (пустое тело/лишние поля), 401, 403, 404, 409.

### 12. DELETE /api/locations/:id
- **Назначение:** удаление места.
- **Доступ:** admin. **Заголовки:** `Authorization`. **Параметры:** `id`.
- **Response 200:** `{ "message": "Место размещения удалено" }`
- **Ошибки:** 401, 403, 404, 409 (в месте есть оборудование или оно есть в истории перемещений).

---

## Оборудование

### 13. GET /api/equipment
- **Назначение:** список оборудования с местом и автором записи (`include`).
- **Доступ:** user, admin. **Заголовки:** `Authorization`.
- **Query:** `page`, `limit`, `status` (enum), `locationId`, `search` (по названию, инв. и серийному номеру, без учёта регистра).
- **Пример:** `GET /api/equipment?status=IN_USE&locationId=2&search=lenovo`
- **Response 200:**
```json
{ "data": [ { "id": 1, "name": "Ноутбук Lenovo ThinkPad E15", "inventoryNumber": "INV-0001", "serialNumber": "PF3K1A2B",
  "status": "IN_USE", "purchaseDate": "2024-09-01T00:00:00.000Z", "notes": null, "createdAt": "...", "updatedAt": "...",
  "locationId": 2, "createdById": 2, "location": { "id": 2, "name": "Кабинет 101" }, "createdBy": { "id": 2, "name": "Сотрудник" } } ],
  "meta": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 } }
```
- **Ошибки:** 400 (неверный фильтр), 401.

### 14. GET /api/equipment/:id
- **Назначение:** одна единица оборудования.
- **Доступ:** user, admin. **Заголовки:** `Authorization`. **Параметры:** `id`.
- **Response 200:** `{ "data": { ...как элемент списка выше... } }`
- **Ошибки:** 400 (id не число), 401, 404.

### 15. GET /api/equipment/:id/movements
- **Назначение:** история перемещений оборудования (новые сверху).
- **Доступ:** user, admin. **Заголовки:** `Authorization`. **Параметры:** `id`.
- **Response 200:**
```json
{ "data": [ { "id": 7, "movedAt": "2026-11-24T12:10:00.000Z", "comment": "Выдан для проведения лекций",
  "equipmentId": 3, "fromLocationId": 1, "toLocationId": 3, "movedById": 1,
  "fromLocation": { "id": 1, "name": "Склад" }, "toLocation": { "id": 3, "name": "Кабинет 205" }, "movedBy": { "id": 1, "name": "Администратор" } } ] }
```
- **Ошибки:** 400, 401, 404.

### 16. POST /api/equipment
- **Назначение:** добавление оборудования; автоматически создаётся запись «Первичное размещение». Владелец — пользователь из JWT.
- **Доступ:** user, admin. **Заголовки:** `Authorization`, `Content-Type`.
- **Body:** `name` (2–150), `inventoryNumber` (1–50, уникальный), `locationId` (существующее место); необязательно: `serialNumber`, `status` (по умолчанию `IN_STORAGE`), `purchaseDate` (`YYYY-MM-DD`), `notes`.
- **Request:**
```json
{ "name": "Сканер Epson", "inventoryNumber": "INV-0100", "serialNumber": "EP-555", "status": "IN_STORAGE", "purchaseDate": "2025-02-01", "locationId": 1 }
```
- **Response 201:** `{ "data": { "id": 7, "name": "Сканер Epson", ..., "location": { "id": 1, "name": "Склад" }, "createdBy": { "id": 2, "name": "Сотрудник" } } }`
- **Ошибки:** 400, 401, 404 (место не найдено), 409 (инвентарный номер занят).

### 17. PATCH /api/equipment/:id
- **Назначение:** изменение полей оборудования. Местоположение так не меняется — только через `POST /api/movements` (поле `locationId` вызовет 400).
- **Доступ:** владелец записи или admin. **Заголовки:** `Authorization`, `Content-Type`. **Параметры:** `id`.
- **Body (любые из):** `name`, `inventoryNumber`, `serialNumber`, `status`, `purchaseDate`, `notes`.
- **Request:** `{ "status": "REPAIR", "notes": "Не включается" }`
- **Response 200:** `{ "data": { ...обновлённая запись с location и createdBy... } }`
- **Ошибки:** 400, 401, 403 (чужая запись, роль user), 404, 409.

### 18. DELETE /api/equipment/:id
- **Назначение:** удаление оборудования вместе с его историей перемещений.
- **Доступ:** владелец записи или admin. **Заголовки:** `Authorization`. **Параметры:** `id`.
- **Response 200:** `{ "message": "Оборудование удалено" }`
- **Ошибки:** 401, 403, 404.

---

## Перемещения

### 19. GET /api/movements
- **Назначение:** журнал перемещений.
- **Доступ:** user, admin. **Заголовки:** `Authorization`.
- **Query:** `page`, `limit`, `equipmentId`, `locationId` (перемещения из/в это место).
- **Response 200:** `{ "data": [ { "id": 7, "movedAt": "...", "comment": "...", "equipment": { "id": 3, "name": "...", "inventoryNumber": "INV-0003" }, "fromLocation": {...}, "toLocation": {...}, "movedBy": {...} } ], "meta": {...} }`
- **Ошибки:** 400, 401.

### 20. GET /api/movements/:id
- **Назначение:** одно перемещение.
- **Доступ:** user, admin. **Заголовки:** `Authorization`. **Параметры:** `id`.
- **Response 200:** `{ "data": { ...как элемент списка... } }`
- **Ошибки:** 400, 401, 404.

### 21. POST /api/movements
- **Назначение:** переместить оборудование. В одной транзакции создаётся запись в истории и обновляется `equipment.locationId`. Исполнитель (`movedBy`) — пользователь из JWT.
- **Доступ:** user, admin. **Заголовки:** `Authorization`, `Content-Type`.
- **Body:** `equipmentId`, `toLocationId`, `comment` (необязательно, до 500).
- **Request:** `{ "equipmentId": 2, "toLocationId": 3, "comment": "Переезд" }`
- **Response 201:**
```json
{ "data": { "id": 8, "movedAt": "...", "comment": "Переезд", "equipment": { "id": 2, "name": "Монитор Samsung 24\"", "inventoryNumber": "INV-0002" },
  "fromLocation": { "id": 2, "name": "Кабинет 101" }, "toLocation": { "id": 3, "name": "Кабинет 205" }, "movedBy": { "id": 2, "name": "Сотрудник" } } }
```
- **Ошибки:** 400, 401, 404 (оборудование или место не найдено), 409 (оборудование списано или уже находится в этом месте).
