# NovaMarket — Маркетплейс с фулфилментом и механикой Flash Sales (СРС 2 / СРСП)

Рабочая реализация второй части проекта по дисциплине проектирования информационных систем: переход от системного дизайна (функциональные и нефункциональные требования, оценка нагрузки, микросервисная схема, глубокий разбор узла защиты от оверселлинга и ER-диаграмма) к полноценному контейнеризированному сервису в **Docker + Docker Compose** с **веб-интерфейсом NovaMarket**, реляционной БД **PostgreSQL**, кэшем **Redis**, **Mock-сервисом банковского эквайринга** и интеграционными автотестами **pytest**.

> **Репозиторий:** [https://github.com/Nus-s/git-marketplace-](https://github.com/Nus-s/git-marketplace-)

![Веб-интерфейс NovaMarket](./docs/ui_screenshot.png)

---

## 1. Архитектура и состав сервисов (`docker-compose.yml`)

Система поднимается одной командой и включает 4 взаимодействующих контейнера:

1. **`backend` (`FastAPI / Python 3.12`, порт `8000`)** — основной REST API сервис и встроенный **веб-интерфейс NovaMarket (`/` — HTML/CSS/JS)**, реализующий все 15 функциональных требований (`ФТ-1 .. ФТ-15`) для 4 ролей пользователей (Покупатель, Продавец, Сотрудник склада WMS, Курьер доставки), координатор паттерна **Saga**, таблицу **Transactional Outbox** и движок шардированных бакетов для **Flash Sales**.
2. **`postgres` (`PostgreSQL 16-alpine`, порт `5432`)** — основная реляционная СУБД, автоматически накатывающая миграцию [`migrations/001_init_schema.sql`](./migrations/001_init_schema.sql) при старте (реализация ER-диаграммы из Этапа 6 со всеми внешними ключами, индексами и `CHECK`-ограничениями `available_qty >= 0`).
3. **`redis` (`Redis 7-alpine`, порт `6379`)** — In-Memory хранилище для шардированных счётчиков остатков (`sku:{id}:bucket:{0..9}`) и временного резерва с `TTL = 10 минут` (реализация сложного узла из Этапа 5).
4. **`payment-mock` (`FastAPI Mock Service`, порт `8001`)** — имитация внешнего банковского эквайринга и ОФД онлайн-кассы (54-ФЗ) с поддержкой ключей идемпотентности (`Idempotency-Key`).

---

## 2. Возможности веб-интерфейса (`http://localhost:8000`)

Веб-интерфейс **NovaMarket** объединяет все 4 роли пользователей и инженерный монитор архитектуры:

- **🛍️ Покупатель (`ФТ-1..ФТ-6`):** витрина с поиском, категориями и фильтром Flash Sale, детальная карточка товара с 10 шардированными бакетами и остатками по складам, выдвижная корзина с промокодом `SALE5` (−5%), оформление заказа с мягким резервом на 10 минут, онлайн-оплата с кнопкой **«Тест идемпотентности оплаты»** (`idempotent_replay: true`), отмена резерва (компенсация Saga), отзывы и интерактивная **SVG-карта трекинга курьера**.
- **🏪 Продавец (`ФТ-7..ФТ-10`):** аналитика в реальном времени (проданные штуки, GMV, комиссия, чистая выплата), создание новых SKU, настройка и запуск Flash Sale (авто-разбиение на 10 бакетов), поставка партий на склад.
- **📦 Склад фулфилмента / WMS (`ФТ-11..ФТ-13`):** очередь оплаченных заказов (`PAID`) с оптимальным маршрутом обхода ячеек (`bin_location`), упаковка в 1 клик с выдачей штрихкода `PKG-XXXXXX`, приёмка на ТСД и таблица адресных остатков `WarehouseStock` с версиями строк.
- **🚚 Курьер (`ФТ-14..ФТ-15`):** забор упакованных заказов (`PACKED`), отправка GPS-координат маршрута (мгновенно обновляет карту покупателя) и вручение по 4-значному проверочному коду.
- **⚡ Flash Sale & Outbox:** живой монитор всех 10 бакетов, **симулятор пиковой нагрузки** (параллельная отправка 5 / 10 / 20 заказов с проверкой `0% overselling` и ответов `409 Conflict`), журнал событий **Transactional Outbox** и живой индикатор задержки API (`X-Process-Time-Ms`).

---

## 3. Структура репозитория

```text
marketplace-service/
├── app/
│   ├── static/
│   │   ├── index.html       # Веб-интерфейс NovaMarket (4 роли + монитор Flash Sale & Outbox)
│   │   ├── styles.css       # Современная дизайн-система (адаптивная сетка, карточки, модалки)
│   │   └── app.js           # Живой клиент REST API, SVG-карта трекинга и симулятор нагрузки
│   ├── main.py              # REST API эндпоинты (ФТ-1..ФТ-15), middleware логирования и Rate Limit
│   ├── config.py            # Конфигурация через переменные окружения (12-Factor App)
│   ├── database.py          # Подключение SQLAlchemy к PostgreSQL (+psycopg2) / SQLite
│   ├── models.py            # ORM-модели ER-диаграммы (User, Seller, Warehouse, Courier, Product, WarehouseStock, Order, OrderItem, Payment, OutboxEvent, Review)
│   ├── schemas.py           # Pydantic-схемы валидации запросов и ответов (OpenAPI / Swagger)
│   ├── flash_sale_engine.py # Сложный узел (Этап 5): 10 шардированных бакетов стока + мягкий резерв с TTL
│   └── seed.py              # Автоматическое заполнение БД стартовыми данными (6 товаров, 2 Flash Sale)
├── mock_payment/
│   ├── Dockerfile           # Контейнер имитации платёжного шлюза банка
│   └── main.py              # Эндпоинт эквайринга с проверкой Idempotency-Key и выдачей чека
├── migrations/
│   └── 001_init_schema.sql  # SQL-скрипт миграции БД (таблицы, PK/FK, CHECK, индексы)
├── tests/
│   └── test_marketplace.py  # Интеграционные автотесты (pytest) всех сценариев и анти-оверселлинга
├── docs/                    # Отчёты о проделанной работе (PDF/DOCX), диаграммы архитектуры и скриншот UI
├── Dockerfile               # Dockerfile основного сервиса
├── docker-compose.yml       # Оркестрация контейнеров (backend + postgres + redis + payment-mock)
├── start_server.bat         # Быстрый локальный запуск под Windows (одним кликом)
├── requirements.txt         # Зависимости Python
├── openapi.json             # Экспортированная спецификация OpenAPI 3.1
├── .env.example             # Образец переменных окружения
└── README.md                # Документация и инструкция по запуску
```

---

## 4. Инструкция по запуску проекта

### Вариант А. Запуск всей системы в Docker Compose (рекомендуемый)

Требования: установленный и запущенный **Docker Desktop**.

```bash
git clone https://github.com/Nus-s/git-marketplace-.git
cd git-marketplace-
docker compose up --build -d
```

При старте:
* Контейнер `postgres` автоматически создаст схему БД из `migrations/001_init_schema.sql`.
* Контейнер `backend` дождётся готовности `postgres` и `redis` (`healthcheck`) и автоматически выполнит `seed_initial_data()` — заполнит базу тестовыми покупателями, продавцами, складами, курьерами, 6 товарами и разобьёт акционные **iPhone 16 Pro (SKU #1)** и **AirPods Pro 2 (SKU #4)** на **10 шардированных бакетов**.

Остановка контейнеров:
```bash
docker compose down
```

### Вариант Б. Локальный запуск без Docker (Windows / macOS / Linux)

Требования: **Python 3.11+**.

1. Установите зависимости:
   ```bash
   pip install -r requirements.txt
   ```
2. Запустите Mock-сервис банка (в первом терминале):
   ```bash
   cd mock_payment
   uvicorn main:app --host 0.0.0.0 --port 8001
   ```
3. Запустите основной сервис и веб-интерфейс (во втором терминале из корня проекта):
   ```bash
   # Windows PowerShell:
   $env:PAYMENT_MOCK_URL="http://localhost:8001"
   uvicorn app.main:app --host 0.0.0.0 --port 8000

   # Linux / macOS:
   PAYMENT_MOCK_URL=http://localhost:8001 uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
   *(На Windows также можно просто дважды кликнуть по файлу `start_server.bat` — он автоматически запустит оба сервера и откроет веб-интерфейс в браузере. При локальном запуске без Docker сервис автоматически использует встроенную БД SQLite и потокобезопасные In-Memory бакеты).*

### Доступные адреса после запуска

| Сервис | URL |
| :--- | :--- |
| **Веб-интерфейс NovaMarket (4 роли + Flash Sale UI)** | [http://localhost:8000](http://localhost:8000) |
| **Swagger UI (интерактивная документация OpenAPI)** | [http://localhost:8000/docs](http://localhost:8000/docs) |
| **ReDoc документация** | [http://localhost:8000/redoc](http://localhost:8000/redoc) |
| **Healthcheck основного сервиса** | [http://localhost:8000/health](http://localhost:8000/health) |
| **Mock-сервис банка (Swagger UI)** | [http://localhost:8001/docs](http://localhost:8001/docs) |

---

## 5. Запуск интеграционных автотестов (`pytest`)

Набор тестов в [`tests/test_marketplace.py`](./tests/test_marketplace.py) проверяет все 15 функциональных требований, идемпотентность платежей, возврат стока по компенсации Saga и защиту от оверселлинга (8 параллельных попыток на пул из 5 штук → ровно 5 успешных и 3 отказа `409 Conflict`):

```bash
# Внутри контейнера Docker:
docker compose exec backend python -m pytest -v

# Или локально:
python -m pytest -v
```

Ожидаемый результат:
```text
tests/test_marketplace.py::test_01_health_and_observability_headers PASSED                     [ 20%]
tests/test_marketplace.py::test_02_catalog_search_and_product_card_ft1_ft2 PASSED              [ 40%]
tests/test_marketplace.py::test_03_cart_with_promo_code_ft3 PASSED                             [ 60%]
tests/test_marketplace.py::test_04_full_order_lifecycle_ft4_to_ft15 PASSED                     [ 80%]
tests/test_marketplace.py::test_05_seller_cabinet_and_flash_sale_anti_overselling_stage5 PASSED [100%]
======================== 5 passed in 3.11s ========================
```

---

## 6. Примеры тестирования REST API (`curl`)

### 6.1. Поиск товаров и просмотр 10 шардированных бакетов Flash Sale (ФТ-1, ФТ-2)
```bash
curl -X GET "http://localhost:8000/api/v1/catalog/products?only_flash_sale=true"
curl -X GET "http://localhost:8000/api/v1/catalog/products/1"
```

### 6.2. Корзина с промокодом `SALE5` (ФТ-3)
```bash
curl -X POST "http://localhost:8000/api/v1/cart/items" \
  -H "Content-Type: application/json" \
  -d '{"buyer_id": 1, "product_id": 2, "quantity": 1, "promo_code": "SALE5"}'
```

### 6.3. Оформление заказа и атомарный резерв стока на 10 минут (ФТ-4 + Узел Этапа 5)
```bash
curl -X POST "http://localhost:8000/api/v1/orders" \
  -H "Content-Type: application/json" \
  -d '{
    "buyer_id": 1,
    "warehouse_id": 1,
    "delivery_address": "г. Москва, Ленинский пр-т, д. 45, кв. 12",
    "delivery_slot": "18:00-22:00",
    "items": [{"product_id": 1, "quantity": 1}]
  }'
```

### 6.4. Идемпотентная онлайн-оплата через Mock-банк (ФТ-5)
```bash
curl -X POST "http://localhost:8000/api/v1/orders/1/pay" \
  -H "Content-Type: application/json" \
  -d '{"idempotency_key": "pay-order-1-unique-uuid", "payment_method": "SBP"}'
```
*(Повторный запрос с тем же `idempotency_key` вернёт `"idempotent_replay": true` без повторного списания).*

### 6.5. Склад фулфилмента WMS (ФТ-12, ФТ-13) и курьерская доставка (ФТ-14, ФТ-15, ФТ-6)
```bash
curl -X GET  "http://localhost:8000/api/v1/wms/picking-tasks?warehouse_id=1"
curl -X POST "http://localhost:8000/api/v1/wms/orders/1/pack"
curl -X POST "http://localhost:8000/api/v1/delivery/orders/1/pickup" -H "Content-Type: application/json" -d '{"courier_id": 1}'
curl -X POST "http://localhost:8000/api/v1/delivery/couriers/1/location" -H "Content-Type: application/json" -d '{"lat": 55.751244, "lon": 37.618423}'
curl -X GET  "http://localhost:8000/api/v1/orders/1/tracking"
curl -X POST "http://localhost:8000/api/v1/delivery/orders/1/complete" -H "Content-Type: application/json" -d '{"courier_id": 1, "verification_code": "1379"}'
```

---

## 7. Записка о соответствии требованиям первой части проекта

| Требование первой части | Статус | Как реализовано в коде |
| :--- | :---: | :--- |
| **ФТ-1..ФТ-6 (Покупатель)** | ✅ 100% | Эндпоинты `/api/v1/catalog/*`, `/api/v1/cart/*`, `/api/v1/orders/*`, `/tracking`, `/reviews` + вкладка «Покупатель» в UI. |
| **ФТ-7..ФТ-10 (Продавец)** | ✅ 100% | Эндпоинты `/api/v1/seller/products`, `/flash-sale`, `/inbound-supplies`, `/analytics` + вкладка «Продавец» в UI. |
| **ФТ-11..ФТ-13 (Склад WMS)** | ✅ 100% | Эндпоинты `/api/v1/wms/receive`, `/wms/stocks`, `/picking-tasks`, `/pack` + вкладка «Склад (WMS)» в UI. |
| **ФТ-14..ФТ-15 (Курьер)** | ✅ 100% | Эндпоинты `/api/v1/delivery/orders/{id}/pickup`, `/couriers/{id}/location`, `/complete` + вкладка «Курьер» и GPS-карта. |
| **ER-диаграмма (Этап 6)** | ✅ 100% | Таблицы `users`, `sellers`, `warehouses`, `couriers`, `products`, `warehouse_stocks` (N:M), `orders` (центр), `order_items` (N:M), `payments`. |
| **Сложный узел Flash Sale (Этап 5)** | ✅ 100% | `FlashSaleReservationEngine`: деление стока на 10 бакетов `sku:{id}:bucket:{0..9}`, выбор по `hash(user_id) % 10`, `TTL = 600 с` + симулятор нагрузки в UI. |
| **NFR: Идемпотентность, логи, Rate Limit** | ✅ 100% | `UNIQUE`-индекс `idempotency_key`, замер `X-Process-Time-Ms`, Rate Limiter (`HTTP 429`), настройки через ENV (`app/config.py`). |
| **Компромиссы для локального запуска** | ℹ️ Примечание | Вместо кластера из 64 серверов (Kafka + Elasticsearch + ClickHouse) шина событий реализована через паттерн **Transactional Outbox** (`outbox_events`), а внешний банк — в контейнере `payment-mock`. |
