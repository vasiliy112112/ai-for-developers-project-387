# Трекер задач: GitHub Issues

Трекер проекта: https://github.com/vasiliy112112/ai-for-developers-project-387/issues

Обращения, спецификации и тикеты живут только в GitHub Issues этого репозитория. Локальных копий нет. Для всех операций используй `gh`. Перед первой записью в сессии проверь цель: `gh repo view --json nameWithOwner` должен вернуть `vasiliy112112/ai-for-developers-project-387`.

## Операции

- **Создать**: `gh issue create --title "..." --body-file -`.
- **Прочитать**: `gh issue view <номер> --json number,title,body,labels,comments`.
- **Список**: `gh issue list --state open --json number,title,labels` с нужными `--label`.
- **Комментарий**: `gh issue comment <номер> --body-file -`.
- **Метки**: `gh issue edit <номер> --add-label "..."` / `--remove-label "..."`. Значения — в `triage-labels.md`.
- **Дочерний тикет**: `gh issue create --parent <спецификация> ...`. Если недоступно, первая строка тела — `Part of #<спецификация>`.
- **Блокировка**: `gh issue create --blocked-by <номер>,<номер> ...` или `gh issue edit <номер> --add-blocked-by <номер>`. Если недоступно, строка `Blocked by: #<номер>` в начале тела. Тикет разблокирован, когда закрыты все блокирующие.
- **Закрытие**: реализованные тикеты закрывает мерж PR строками `Closes #<номер>`. Вручную тикет закрывает человек.

Когда скилл говорит «publish to the issue tracker» — создай GitHub Issue. Когда говорит «fetch the relevant ticket» — прочитай Issue командой выше.

PRs as a request surface: no.

## Связи

- Обращение → спецификация → тикеты → комментарий человека с согласованием → PR. Каждый следующий документ ссылается на предыдущие.
- Спецификация получает метку `specification`, тикеты — `ticket`. По этим меткам их отличают от входящих обращений: повторный триаж им не нужен.
- До комментария человека с согласованием реализация не начинается.

## Wayfinding operations

- **Карта**: Issue с меткой `wayfinder:map`.
- **Тикет-решение**: дочерний Issue карты с меткой `wayfinder:<тип>` (`research`, `prototype`, `grilling`, `task`).
- **Ответ**: комментарий с решением, затем закрытие и ссылка в разделе «Decisions so far» карты.

## История первого проекта

Приложение спроектировано и реализовано в https://github.com/vasiliy112112/ai-for-developers-project-386, перенесён коммит `c9bbf11`. Его Issues остаются там. Номера в этом репозитории с ними не связаны, поэтому на задачи первого проекта ссылайся только полным URL.

| Что | Где |
| --- | --- |
| Карта решений | https://github.com/vasiliy112112/ai-for-developers-project-386/issues/1 |
| Решения 01–08 | Issues [2](https://github.com/vasiliy112112/ai-for-developers-project-386/issues/2)–[9](https://github.com/vasiliy112112/ai-for-developers-project-386/issues/9), копии в `docs/decisions/` |
| Исходная спецификация | https://github.com/vasiliy112112/ai-for-developers-project-386/issues/10 |
| Тикеты T01–T09 | Issues [11](https://github.com/vasiliy112112/ai-for-developers-project-386/issues/11)–[19](https://github.com/vasiliy112112/ai-for-developers-project-386/issues/19) |
| Отчёты по шагам и остальные документы | https://github.com/vasiliy112112/ai-for-developers-project-386/tree/c9bbf11b26db479daa7a28591f49286c17013fa8/docs |

Обозначения T01–T09, «шаг N» и «ревью Codex» в `docs/adr/` и `docs/decisions/` относятся к первому проекту.
