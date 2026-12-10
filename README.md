# АгроМаркет — лабораторные работы №9 и №12

**«АгроМаркет» выходит в интернет: деплой fullstack-приложения.** PostgreSQL в Neon, Express на Render, React на Vercel, CD-конвейер в GitHub Actions, smoke-тесты и откат релиза. Проект — продолжение ЛР8 (тесты, CI, ревью); описание ЛР8 сохранено ниже, в разделе «ЛР8».

```
Браузер → Vercel (React, dist/) → Render (Express, Frankfurt) → Neon (PostgreSQL, Frankfurt)
```

## Ссылки

Сайт: https://9labkaagromarket-kxnshi1.vercel.app
API: https://agromarket-api-kxnshi1.onrender.com/api/health
Pull Request'ы:
- https://github.com/kxnshi1/9labka/pull/1 (test/frontend, влит)
- https://github.com/kxnshi1/9labka/pull/3 (docs/lab12, влит)
- https://github.com/kxnshi1/9labka/pull/2 (красный PR, закрыт без merge)

## Что сделано в ЛР12 (тестирование фронтенда)

Клиент `agromarket-react` получил свои тесты и свой CI. Подробности, таблица «пирамида тестов» и ответы на вопросы — в [agromarket-react/README.md](agromarket-react/README.md); что осталось сделать руками (PR, Vercel) — в [docs/LAB12.md](docs/LAB12.md).

| Часть | Что сделано | Где |
|---|---|---|
| 1. Vitest + RTL | jsdom, jest-dom, общий `setup.js`, скрипты `test`, `test:run`, `e2e`, `e2e:smoke` | `vite.config.js`, `src/test/setup.js`, `package.json` |
| 2. Компонентные тесты | `ProductCard`, `LoginForm`, `AddProductForm`, `ContactForm` | `src/components/*.test.jsx` |
| 3. MSW | подмена API, состояния загрузки / пусто / 500, ответы 401, 429, 400, 403, 409 | `src/test/handlers.js`, `src/App.test.jsx` |
| 4. Playwright | 9 E2E-тестов (2 smoke), вход и регистрация, сценарий админа, проверка цены -500 | `e2e/*.spec.js`, `playwright.config.js` |
| 5. CI | шаг `npm run test:run` в job `frontend` | `.github/workflows/ci.yml` |
| 6. README | таблица пирамиды тестов, ответы, деплой на Vercel | `agromarket-react/README.md`, `docs/LAB12.md` |

Всего 34 компонентных теста и 9 E2E-тестов. Тесты нашли и помогли исправить недоделки в `App.jsx` (не было индикатора загрузки, сбой сервера выглядел как «Ничего не найдено») и в доступности форм.


## Что сделано в ЛР9

| Часть | Что сделано | Где |
|---|---|---|
| 1. Сервер к продакшену | порт и секреты из окружения, `trust proxy`, CORS для нескольких адресов, `/api/health` с проверкой базы и версией, скрытие деталей 5xx, SIGTERM, проверка переменных при старте | `server.js`, `app.js`, `db/pool.js`, `middleware/errorHandler.js` |
| 1. Миграции | `db:migrate` (идемпотентная), предохранитель `db:init --force` | `db/migrate.js`, `db/seed.js` |
| 2. База в облаке | первое заполнение Neon, шаблон `.env.neon.example` | [docs/LAB9.md](docs/LAB9.md) |
| 3. API на Render | Build/Start команды, переменные, Health Check | [docs/LAB9.md](docs/LAB9.md), `render.yaml` |
| 4. React на Vercel | SPA-rewrites, `VITE_API_URL`, исправление CORS | `agromarket-react/vercel.json` |
| 5. CD | job `deploy` (после merge в main), smoke-тест, CI для React | `.github/workflows/ci.yml`, `agromarket-server/scripts/smoke.js` |
| 6. Релиз | `GET /api/categories` + тесты | `routes/categories.js` |
| 7–8. Аудит, README | чек-лист и ответы | [agromarket-server/README.md](agromarket-server/README.md) |
| Бонусы | «Сервер просыпается…», ежедневный smoke, Render Blueprint | `App.jsx`, `smoke.yml`, `render.yaml` |

Подробная инструкция по выкладке в облако (в проекте один репозиторий, поэтому в Render и Vercel задаётся Root Directory) — [docs/LAB9.md](docs/LAB9.md). Переменные окружения, схема деплоя и ответы на вопросы ЛР9 — [agromarket-server/README.md](agromarket-server/README.md).

## Результаты локальных проверок (ЛР9)

| Проверка | Результат |
|---|---|
| `npm test` | 9 файлов, 56 тестов — PASS (в выводе видны `db:init` и `db:migrate`) |
| `npm run test:unit` | 2 файла, 15 тестов — PASS |
| `npm run coverage` | Lines 94.8%, Branches 77.55% |
| `db:init` на облачном адресе без `--force` | отказ, код выхода 1 |
| `db:migrate` дважды подряд | без ошибок, данные на месте |
| Старт без CORS_ORIGIN / JWT_SECRET | понятное сообщение, код 1 |
| Production + `JWT_SECRET=123` | отказ запуска, код 1 |
| `/api/health` при недоступной базе | 503 |
| `npm run smoke` на локальном production-режиме | 5 проверок пройдены |
| SIGTERM | корректное завершение, код 0 |
| React `npm run build` | успешно |

Логи: [docs/results/lab9](docs/results/lab9). Проверки в облаке (Render, Vercel, Neon, Actions) выполняются после выкладки — см. [docs/LAB9.md](docs/LAB9.md).

## Быстрый запуск и деплой

- Локально: см. раздел «Быстрый запуск на Windows» ниже (ЛР8). Новое в ЛР9: `npm run db:migrate` — безопасное создание недостающих таблиц; `npm run db:init` на облачной базе требует `--force`.
- Продакшен: [docs/LAB9.md](docs/LAB9.md).

---

## ЛР8 (предыдущая работа): тесты, CI и code-review

**Git-workflow, тесты API, Vitest + Supertest, CI и code-review.**

Локальная часть выполнена на основе полного проекта ЛР7. В архиве сервер, React, тесты, SQL, коллекция Postman, конфигурация GitHub Actions и результаты реального запуска. Открыт [PR №1](https://github.com/kxnshi1/labka7/pull/1), выполнены проверки GitHub Actions и эксперимент с ошибочным тестом. Для main включена защита; слияние ожидает ревью другого участника.

### Результаты

| Команда / эксперимент | Фактический результат |
| --- | --- |
| `npm test`, первый прогон | 8 файлов, 49 тестов — PASS |
| `npm test`, повторный прогон | 8 файлов, 49 тестов — PASS |
| `npm run test:unit` | 2 файла, 13 тестов — PASS, без базы |
| `npm run coverage` | Lines 94.75%, Branches 75%, Functions 83.33% |
| React: `npm run build` | Production-сборка успешна |
| Watch-режим | Изменение файла обнаружено, тесты повторно прошли |
| VITE_API_URL: порт 3001 → 3000 | Значения подхвачены после перезапуска; порт 3001 даёт ожидаемый ECONNREFUSED |
| Удаление adminOnly у POST /api/products | Три теста прав доступа падают; защита восстановлена |
| Ошибочное ожидание 201 в health | Тест падает: Expected 201, Received 200; ожидание восстановлено |
| GitHub Actions | Тесты и сборка React прошли на GitHub; PostgreSQL 17 service |
| Красный PR | Неверное ожидание 201 вызвало падение health-теста; после возврата 200 CI прошёл |
| PR и защита main | PR №1 открыт; слияние блокируется до одобрения |
| Ревью напарника и merge | Не выполнены: напарник пока не назначен |

**Среда проверки:** Node.js 24.19.0, Vitest 3.2.4, Linux. Интеграционные тесты здесь выполнены через обычный драйвер `pg` и TCP к PGlite 0.5.10 / pglite-socket 0.2.13 — движку PostgreSQL в WebAssembly. Запросы, ограничения и транзакции выполнялись реально, без mock базы. Однако это не отдельный нативный сервер PostgreSQL: его установка в среде сборки оказалась недоступна. Дополнительный прогон на нативном PostgreSQL 17 выполнен в GitHub Actions; ссылки приведены ниже. Запуск на Windows пользователя отдельно не подтверждён. PGlite не добавлен в зависимости приложения и для запуска на Windows не нужен.

Изображения ниже получены из фактического вывода команд; это не скриншоты GitHub и не подтверждение CI. Полные исходные логи сохранены рядом.

#### Тесты

![49 успешных тестов](docs/results/tests-run-2.png)

[Первый прогон](docs/results/tests-run-1.txt) · [Повторный прогон](docs/results/tests-run-2.txt) · [Unit-тесты](docs/results/unit.txt)

#### Покрытие

![Отчёт покрытия](docs/results/coverage.png)

![Сводка из JSON-отчёта Vitest](docs/results/coverage-summary.png)

[Полный вывод покрытия](docs/results/coverage.txt)

#### Сборка React

![Успешная сборка React](docs/results/frontend-build.png)

[Лог сборки](docs/results/frontend-build.txt)

#### Эксперимент с нарушением защиты

![Тесты обнаружили удаление adminOnly](docs/results/mutation-access.png)

[Падение тестов доступа](docs/results/mutation-access.txt) · [Ошибка ожидания health](docs/results/mutation-health.txt)

### Что изменено

- `agromarket-server/app.js` экспортирует Express-приложение без listen; все маршруты и обработчики сохранены.
- `server.js` загружает окружение, проверяет JWT_SECRET и запускает приложение.
- Vitest готовит отдельную базу и запускает файлы последовательно. После каждого файла закрывается pool.
- `tests/assertTestDatabase.js` разрешает только NODE_ENV=test и точное имя базы agromarket_test, без query-параметров подключения. Проверка вызывается до seed и при запуске seed в test-режиме.
- Генерация уникальных email использует randomUUID. Сценарии создают собственные данные.
- Истёкший JWT возвращает 401 с текстом «Срок действия токена истёк».
- `src/api.js` читает публичную VITE_API_URL; `.env.development` задаёт локальный backend.
- Workflow в корневой `.github/workflows/ci.yml` учитывает две подпапки проекта. Backend использует PostgreSQL 17 service; frontend проверяет сборку.
- Добавлен шаблон Pull Request. Исходные файлы отформатированы.

### Быстрый запуск на Windows

Распакуйте архив в новую папку. Не заменяйте старый рабочий проект до проверки. Терминалы запускайте из корня, где видны обе папки agromarket-server и agromarket-react.

#### 1. Backend

```powershell
cd agromarket-server
npm ci
Copy-Item .env.example .env
notepad .env
```

В `.env` задайте DATABASE_URL своей рабочей базы agromarket, CORS_ORIGIN=http://localhost:5173, ADMIN_EMAIL, ADMIN_PASSWORD и случайный JWT_SECRET. Секрет можно получить командой:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Если есть рабочий `.env` из ЛР7, перенесите его вместо создания нового. Для **новой пустой** базы выполните `npm run db:init`; команда пересоздаёт таблицы и удаляет их прежнее содержимое. Для уже настроенной базы этот шаг не нужен.

```powershell
npm run dev
```

API: http://localhost:3000/api/health. Администратор входит с данными, использованными при seed. Смена ADMIN_PASSWORD в .env сама по себе пароль существующего пользователя не меняет.

#### 2. React

В отдельном терминале из корня проекта:

```powershell
cd agromarket-react
npm ci
npm run dev
```

Откройте http://localhost:5173. Адрес API задаётся в `.env.development`:

```dotenv
VITE_API_URL=http://localhost:3000/api
```

После изменения этого файла перезапустите Vite. Значения VITE_ публичны: секреты и пароли туда не помещаются.

#### 3. Тестовая база

В pgAdmin откройте Query Tool базы postgres и выполните **один раз**:

```sql
CREATE DATABASE agromarket_test;
```

В agromarket-server:

```powershell
Copy-Item .env.test.example .env.test
notepad .env.test
```

Укажите пароль своего PostgreSQL вместо CHANGE_ME. Остальные значения можно оставить из примера:

```dotenv
DATABASE_URL=postgresql://postgres:CHANGE_ME@localhost:5432/agromarket_test
NODE_ENV=test
JWT_SECRET=local-test-secret-not-for-production
JWT_EXPIRES_IN=2h
ADMIN_EMAIL=admin@test.kz
ADMIN_PASSWORD=Admin12345
CORS_ORIGIN=http://localhost:5173
```

Спецсимволы пароля в URL нужно URL-кодировать. Тестовый пароль администратора — только учебное значение; он относится к заново создаваемой тестовой базе.

```powershell
npm test
npm run test:watch
npm run coverage
npm run test:unit
```

`test:watch` остаётся запущенным и реагирует на изменения файлов; выход — q. Остальные команды завершаются. HTML-отчёт после coverage: `agromarket-server/coverage/index.html`. Unit-команда не использует globalSetup и не требует подключения к БД.

Каждый полный запуск тестов удаляет и создаёт таблицы **только тестовой** базы. Не храните в agromarket_test нужные данные. Рабочий сервер на порту 3000 можно оставить запущенным: Supertest получает app и использует временный порт.

### Тестовые сценарии

| Файл | Что проверяет | Тестов |
| --- | --- | ---: |
| health.test.js | Подключение к базе, неизвестный маршрут | 2 |
| products.test.js | Список, поля, поиск, получение по id, 404, неверный id | 6 |
| auth.test.js | Регистрация, bcrypt, role injection, дубль, пароль, email, вход, профиль | 11 |
| access.test.js | 401/403, чужая подпись, CRUD администратора, заявки | 12 |
| middleware.test.js | requireRole и requireAuth с vi.fn, истёкший токен | 7 |
| database-guard.test.js | Точная проверка безопасного имени базы и режима | 6 |
| rate-limit.test.js | Шестой неуспешный вход — 429, Retry-After | 1 |
| security.test.js | Ошибочный JSON, 413, Helmet, CORS preflight | 4 |

Unit-тесты используют mock только для req/res/next. Интеграционные тесты выполняют настоящие HTTP-запросы к Express и SQL к базе.

### Лабораторная 8 — ответы

**Какие тесты упали после удаления adminOnly?** Три: POST без токена, POST покупателя и POST с чужой подписью. Вместо ожидаемых 401/403/401 сервер возвращал 201, создавая товар. После восстановления middleware полный набор снова прошёл.

**Что показал красный health-тест?** Тест ожидал 201, а endpoint корректно вернул 200. Expected — требование теста, Received — реальный ответ. Ошибка указывала на строку expect. Ожидание возвращено к 200.

**Покрытие и непокрытая строка.** Lines — 94.75%. Например, `routes/orders.js`, строки 23–24, возвращают 400 при отсутствии обязательных полей заявки. В текущем наборе есть заявка с количеством 1, но её имя и email присутствуют: она попадает в другую проверку. Поэтому ранний ответ для отсутствующих полей не выполняется. 100% строк не означало бы отсутствие ошибок: важны ветвления и содержательные assertions.

**Почему logger почти не покрыт?** В NODE_ENV=test он не подключается к приложению. Отчёт показывает 10% строк и 0% функций: импорт файла учитывается, но тело логгера не вызывается. Это сознательное отключение шумных логов.

**Чем unit requireRole отличается от access.test.js?** Unit вызывает одну функцию с mock req/res/next и проверяет вызовы. Интеграционный тест проходит всю цепочку HTTP → Express → JWT → роль → маршрут → SQL, поэтому проверяет и правильное подключение middleware к маршруту.

**Замечания, полученные на code-review.** Ревью напарника пока не проводилось; этот пункт нужно заполнить после PR. Подготовка кода с ИИ не заменяет ревью напарника.

**Замечания, оставленные напарнику.** Пока не оставлены. По заданию нужны два комментария к строкам, включая suggestion, и итоговое решение review.

**Использование ИИ.** ChatGPT использован для подготовки кода, тестов, конфигурации CI, документации, запуска проверок и изображений фактического вывода. Результаты прогона описаны с указанием среды и ограничений.

**Что ещё не выполнено.** Watch-режим проверен автоматическим изменением файла: [лог](docs/results/watch.txt). Изменение VITE_API_URL на 3001 и возврат на 3000 проверены через отдаваемый Vite модуль и HTTP-запрос: [лог](docs/results/env-config.txt). Это автоматическая проверка, а не скриншот браузерной вкладки Network. Проверить сохранность своей рабочей базы пользователь должен в своём pgAdmin: доступа к ней в среде подготовки нет. GitHub Actions с нативным PostgreSQL выполнен. Незавершены взаимное ревью, merge, зелёный CI на main после merge и демонстрация на Windows. Факт отклонения прямого push в main отдельно не проверялся.

### GitHub — результаты на 21 октября 2026

[![CI feature/api-tests](https://github.com/kxnshi1/labka7/actions/workflows/ci.yml/badge.svg?branch=feature%2Fapi-tests)](https://github.com/kxnshi1/labka7/actions/workflows/ci.yml)

[Pull Request №1](https://github.com/kxnshi1/labka7/pull/1): ветка `feature/api-tests` → `main`. Исходная точка main — подготовленное приложение из архива ЛР8; это не точный исторический снимок ЛР7.

#### Эксперимент «красный PR»

1. Коммит [c289480](https://github.com/kxnshi1/labka7/commit/c289480bf768bfeef4d94055d6b8e8d5d051fb4b): в health-тесте ожидание 200 заменено на 201.
2. [Красный запуск CI](https://github.com/kxnshi1/labka7/actions/runs/39558724728): job test завершился failure на npm test. Ошибка: Expected 201, Received 200, tests/health.test.js:6. Сборка frontend прошла; coverage был пропущен после ошибки теста.
3. Коммит [e968c55](https://github.com/kxnshi1/labka7/commit/e968c55840e5b673798ce4e0142d04223756f0f8): ожидание возвращено к 200, удалён временный комментарий watch experiment.
4. [Зелёный запуск после исправления](https://github.com/kxnshi1/labka7/actions/runs/39558845425): test и frontend завершились успешно, включая npm test, npm run coverage и npm run build.

Expected — ожидаемый результат теста, Received — фактический ответ API. Ошибка была намеренно внесена в тест; endpoint продолжал правильно возвращать 200.

#### Защита и оставшиеся пункты

На предоставленном скриншоте PR подтверждены Review required, All checks have passed и Merging is blocked: требуется одно одобрение участника с write-доступом. Защита не отключалась. Отдельный скрин блокировки именно во время красного запуска не снят; падение CI подтверждено логом.

- [x] Ветка, Conventional Commits и PR.
- [x] Проверки backend на PostgreSQL 17 и сборка React в GitHub Actions.
- [x] Эксперимент красного CI и восстановление.
- [x] Правило защиты main и блокировка до одобрения.
- [ ] Два комментария к строкам PR напарника, один с suggestion, и итоговое review.
- [ ] Получение и обработка замечаний к собственному PR.
- [ ] Merge после одобрения и зелёный CI на main.
- [ ] Локальная демонстрация на Windows и проверка отклонения прямого push.
- [ ] Согласование структуры: методичка требует два репозитория, текущий проект — один с двумя подпапками. Отдельный frontend PR пока не создан.

Ревью ИИ не выдаётся за ревью напарника. Чтобы завершить парную часть, нужен назначенный преподавателем участник. После одобрения и merge следует обновить бейдж на main и забрать изменения через git pull.

### Ответы для защиты

1. GitHub Flow: отдельная ветка → коммиты → push → PR → CI и review → merge в main. Так незавершённые изменения не попадают сразу в рабочую ветку.
2. PR — предложение объединить изменения. Ревьюер проверяет поведение, безопасность, независимость тестов и понятность кода. Замечания относятся к коду и объясняют причину.
3. Unit проверяет одну функцию; интеграционный тест проверяет взаимодействие компонентов. В проекте это middleware.test.js и access.test.js.
4. app.js позволяет импортировать приложение без запуска сервера на фиксированном порту. Supertest отправляет запросы к этому приложению.
5. Seed пересоздаёт таблицы, поэтому используется отдельная БД. Перед ним проверяются NODE_ENV и точное имя базы из URL.
6. vi.fn — функция-шпион, сохраняющая информацию о вызовах. Она позволяет проверить next(), res.status() и res.json().
7. Независимость нужна, чтобы порядок и повторный запуск не меняли результат. Используются уникальные UUID-email и собственные данные сценариев; файлы запускаются последовательно.
8. CI автоматически устанавливает зависимости и проверяет проект после push/PR. PostgreSQL в workflow запускается как service-контейнер.
9. Coverage показывает выполненные строки, функции и ветви; не гарантирует правильность требований и проверок.
10. Защита main блокирует слияние без установленных проверок и ревью. Деплой из проверенной main снижает риск публикации незавершённых изменений.
11. VITE_ значения встраиваются в клиентский JavaScript и доступны посетителям сайта.

### Документация и публикация

[Описание ЛР7 и API](docs/LAB7.md). Архив не содержит node_modules, .env, .env.test или реальных токенов. Файлы .env.example, .env.test.example и публичный .env.development включены. В Postman пароль администратора задаётся локально.

Документация инструментов: [Vitest coverage](https://vitest.dev/config/coverage), [fileParallelism](https://vitest.dev/config/fileparallelism), [setup-node](https://github.com/actions/setup-node), [PGlite Socket](https://github.com/electric-sql/pglite/tree/main/packages/pglite-socket).

## Что сделано в ЛР14 (итоговая фича: отзывы на товары, v1.2.0)

План, три таблицы (схема, контракт, экраны), сценарий демонстрации и ответы — [docs/LAB14.md](docs/LAB14.md).

- **БД:** миграция `agromarket-server/db/migrations/014_reviews.sql` — таблица `reviews` (CHECK оценки 1–5 и длины текста, UNIQUE (товар, пользователь), каскадное удаление). Повторяемая, только добавляет.
- **API:**
  - `GET /api/products/:id/reviews` — все; среднее, количество, `canReview`, `mine`.
  - `POST /api/products/:id/reviews` — только покупатель товара (не отменённый заказ): 400 / 401 / 403 / 404 / 409.
  - `DELETE /api/reviews/:id` — автор или администратор; чужое — 404.
- **React:** `ReviewsSection` в карточке товара (кнопка «Отзывы»): загрузка, пусто, ошибка, список, форма, удаление.
- **Тесты:** сервер `tests/reviews.test.js`; клиент `ReviewsSection.test.jsx` (MSW) и E2E `e2e/reviews.spec.js`.
- **CI:** шаг «Схема и все миграции на чистую базу (дважды)» в `.github/workflows/ci.yml`.
- **Использование ИИ:** код, тесты и документация фичи подготовлены с помощью Claude; перед защитой нужно прогнать тесты у себя и разобрать каждую строку.

## Что сделано в ЛР13 (заказы: от задачи до продакшена)

Подробный пошаговый план и ручные шаги (issue, Neon, релиз) — [docs/LAB13.md](docs/LAB13.md).

- **БД:** миграция `agromarket-server/db/migrations/013_orders.sql` — `products.stock`, `shop_orders`, `shop_order_items` (повторяемая, обратно совместимая).
- **API:** `/api/shop-orders` — оформление заказа в одной транзакции с `FOR UPDATE`, отмена с возвратом остатков, «мои заказы», «заказы на товары» (admin).
- **React:** `CartContext` (+ localStorage), `AddToCartButton`, `CartPage`, `OrdersPage`, `IncomingOrdersPage`, админ-редактор остатка.
- **Тесты:** серверные (откат, права, гонка), компонентные с MSW, E2E `e2e/order.spec.js` + `@smoke` «корзина открывается».
- **Отличия от текста лабы:** таблица `orders` уже занята заявками → `shop_orders`; ролей `farmer` нет → продавец `admin`; нет zod и React Router → ручная валидация и переключение экранов состоянием.


