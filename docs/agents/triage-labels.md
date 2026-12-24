# Метки

Стандартные роли mattpocock/skills, строки меток совпадают с ролями.

| Роль в mattpocock/skills | Метка у нас | Значение |
| --- | --- | --- |
| `needs-triage` | `needs-triage` | Нужна оценка мейнтейнера |
| `needs-info` | `needs-info` | Ждём уточнений от автора |
| `ready-for-agent` | `ready-for-agent` | Полностью описано, можно отдавать агенту |
| `ready-for-human` | `ready-for-human` | Нужна реализация человеком |
| `wontfix` | `wontfix` | Делать не будем |

Категории обращений: `bug` и `enhancement`.

Задачи регулярного аудита получают метку `audit` вместе с категорией и `needs-triage`. `audit-log` — единственный журнал аудита, это не задача, триаж ему не нужен.

Подготовленные документы, которые не проходят триаж: `specification` (спецификация от `/to-spec`) и `ticket` (тикет от `/to-tickets`). Для карт решений используются `wayfinder:map` и `wayfinder:grilling`.
