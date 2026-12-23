# Календарь звонков (продолжение)


[![hexlet-check](https://github.com/vasiliy112112/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/vasiliy112112/ai-for-developers-project-387/actions)

Интегрируйте работу агентов в GitHub проект

Учебный проект Хекслета: https://ru.hexlet.io/programs/ai-for-developers
Как это должно работать: https://files.hexlet.app/a/2ipc5m

Сервис записи на звонок: владелец календаря создаёт типы встреч, гость без регистрации выбирает свободный слот и бронирует его. В этом репозитории вокруг готового приложения автоматизируется процесс разработки в GitHub.

## Происхождение

Приложение перенесено из первого проекта, [ai-for-developers-project-386](https://github.com/vasiliy112112/ai-for-developers-project-386), коммит [`c9bbf11`](https://github.com/vasiliy112112/ai-for-developers-project-386/tree/c9bbf11b26db479daa7a28591f49286c17013fa8). Там остаются его [спецификация](https://github.com/vasiliy112112/ai-for-developers-project-386/issues/10), [карта решений](https://github.com/vasiliy112112/ai-for-developers-project-386/issues/1), тикеты и отчёты по шагам. Словарь (`GLOSSARY.md`), ADR (`docs/adr/`) и решения (`docs/decisions/`) скопированы сюда. Новые задачи ведутся в [Issues этого репозитория](https://github.com/vasiliy112112/ai-for-developers-project-387/issues).

## Как открыть приложение

Работающий адрес: https://call-calendar-0v1l.onrender.com/

По этому адресу развёрнута версия из первого проекта. Доработки этого репозитория туда не выкладываются; чтобы посмотреть их, запустите приложение [в контейнере](#контейнер) или [локально](#использование).

Сервис работает на бесплатном тарифе Render: он засыпает после 15 минут без трафика, и первый запрос после сна ждёт около минуты. При сне и перезапуске все типы встреч и бронирования пропадают.

## Сценарий

1. Владелец календаря создаёт тип встречи: id, название, описание, длительность.
2. Гость без регистрации открывает каталог и выбирает тип встречи.
3. Гость выбирает день в окне 14 календарных дней и свободный слот.
4. Гость вводит имя и email и бронирует слот.
5. Гость видит подтверждение: тип, дата, время, часовой пояс.
6. Встреча появляется в списке предстоящих встреч владельца.

## Ограничения

- Один заранее заданный владелец, без регистрации и авторизации; гость тоже без аккаунта.
- Окно записи — с завтрашнего дня и ещё 13 дней; всё время считается и показывается по Москве (Europe/Moscow).
- Рабочее время 09:00–18:00 каждый день, включая выходные; слоты начинаются каждые 30 минут, встреча заканчивается не позже 18:00.
- Длительность типа — целое число минут от 15 до 480; типы встреч после создания не меняются.
- Одно время нельзя занять дважды: пересечения запрещены для любых типов, в том числе частичные и при одновременных запросах. Встречи встык разрешены.
- **Данные хранятся в памяти одного процесса и пропадают при перезапуске**; запускайте одну копию сервера.
- **Авторизации нет**: страницы и API владельца, включая имена и email гостей, открыты всем, кто знает адрес. На публичном стенде используйте только вымышленные имена и email.

## Стек

- TypeScript (strict), npm workspaces, Node 22.19.0, npm 11.18.0
- Контракт: TypeSpec → OpenAPI 3.1 → Hey API (SDK для UI; типы маршрутов Fastify и схемы zod для сервера) — `packages/contract`
- API: Fastify (`apps/api`), данные в памяти
- UI: React + Vite + Mantine + React Router (`apps/web`)
- Проверки: oxfmt, Oxlint, tsc, Knip, Vitest + Testing Library, Playwright
- Релизы: release-please; контейнер: Dockerfile (один процесс)

## Установка

```bash
git clone https://github.com/vasiliy112112/ai-for-developers-project-387.git
cd ai-for-developers-project-387
npm install --global npm@11.18.0  # в Node 22.19.0 встроен npm 10.9.3
npm ci
npx playwright install chromium   # браузер для npm run check (или PLAYWRIGHT_CHANNEL=chrome)
```

Нужны Node 22.19.0 (`.nvmrc`) и npm 11.18.0; при несовместимой версии `npm ci` завершится ошибкой `EBADENGINE`.

## Использование

```bash
npm run dev       # API на http://127.0.0.1:3000, UI на http://localhost:5173
npm run generate  # TypeSpec → OpenAPI → SDK и серверные артефакты (после правки packages/contract/main.tsp)
npm run check     # актуальность генерации, формат, линтер, типы, Knip, тесты API/UI, Playwright
npm run build     # сборка API и UI
npm start         # собранный сервер: API и UI на http://127.0.0.1:3000 (PORT, HOST)
```

Страницы: типы встреч — `/owner/event-types`, запись гостя — `/book`, предстоящие встречи — `/owner/bookings`.

Сгенерированные файлы (`packages/contract/generated`, `apps/web/src/api/generated`, `apps/api/src/generated`) вручную не правятся.

### Контейнер

```bash
docker build -t call-calendar .
docker run --rm -p 3000:3000 call-calendar           # http://localhost:3000
docker run --rm -e PORT=8080 -p 8080:8080 call-calendar
```

Один образ, один процесс: сервер отдаёт и API, и собранный UI. Не запускайте несколько реплик.

Переменная `APP_NOW` замораживает часы сервера и нужна только браузерным тестам; в обычном запуске и в контейнере её не задавайте.

## Воркфлоу

Прогоны — на вкладке [Actions](https://github.com/vasiliy112112/ai-for-developers-project-387/actions).

| Файл | Запуск | Назначение |
| --- | --- | --- |
| `check.yml` | push, pull request | `npm run check` и сборка |
| `release-please.yml` | push в `main` | release-PR с версией и changelog по Conventional Commits |
| `hexlet-check.yml` | push | автоматическая проверка Хекслета |

## Хостинг

`render.yaml` описывает деплой в Render по корневому Dockerfile: один экземпляр, проверка здоровья `/api/health`. `.mcp.json.example` — шаблон подключения Render MCP без ключей: скопируйте его в `.mcp.json` (файл в `.gitignore`) и задайте `RENDER_API_KEY` в окружении.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

## О Хекслете

[Хекслет](https://ru.hexlet.io/) — школа программирования: авторские программы обучения с практикой, поддержкой наставников и реальными проектами, которые остаются в резюме. Этот репозиторий — один из таких проектов.
