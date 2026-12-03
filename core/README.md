# Модульное ядро — System Core 2.0

Исходники JS в core объединяются в index.html; приложение по-прежнему работает из единого HTML. Service Worker и схема ручной установки не изменены. `version.json` — единственный источник метаданных выпуска. `core/build.py` формирует встроенное описание в release.js, HTML и `build-info.json` с SHA-256 файлов (без самохеширования), проверяет синтаксис через Node.js, обязательные ID, метаданные, PWA и размеры иконок. Отпечаток модулей в паспорте — отпечаток исходников без генерируемого release.js; это не проверка фактического локального кеша.

Сборка: `python3 core/build.py`; проверка без записи: `python3 core/build.py --check`. Нужны Python 3 и Node.js. Сборка не публикует сайт сама. Ветка system-core-development: CI собирает, проверяет и сохраняет только генерируемые файлы в той же ветке. Публикация стабильной версии — отдельное подтверждённое действие. `core/test_system.cjs` проверяет логику вкладок и состояний с имитацией DOM, а также реальный отчёт main (только чтение).

system.js объединяет существующую диагностику и обзор. Разделы: обзор (подключение, сохранённый отчёт, диагностика загрузки, журнал), модули, данные (целостность), версия (ручные обновления, паспорт, описание выпуска). Настройки модулей и ключи кеша сохранены. Менеджер скрывает необязательные компоненты, а не останавливает все расчёты. Автоматический сбор статистики Daily Engine вне объёма технических работ до отдельного решения владельца.

## Access Control 1.0 (System Core 2.1)
Единая политика в core/access.js: guest/member, deny by default, доступность модуля = политика И личная настройка. При запуске, возвращении к приложению и восстановлении сети сессия проверяется запросом Supabase /auth/v1/user; без подтверждения — гостевой режим. Гость сохраняет базовый состав, фильтры, сортировки, средние в таблице, полоски РБ/СБ, диагностику и обновления. Расширенные отчёты, архив, графики, история, экспорт и менеджер модулей — member. Личный кабинет пока только аккаунт; расширения позже. Это ограничение интерфейса, не серверная защита публичных файлов. Саморегистрация не доказывает членство. Роли командования и приватные данные только после серверных RBAC/RLS. Daily Engine не изменён.

## Compact Interface 1.0
Гостевой экран: состав открыт, поиск, фильтры, сортировка, вход; справка и версия/диагностика в сворачиваемых разделах. Пользователь: тот же список, дополнительные группы «Аналитика и участники» (статистика, мониторинг, карточки, звания, экспорт) и «История и архив» (замеры, архив, календарь). Настройки и система в отдельном свернутом блоке. Функции сохранены; права Access Control 1.0 не изменены. Это первый вариант компактного представления, не окончательная матрица UI.

## Account privileges 1.0 (candidate)
См. supabase/README.md. Подготовка серверной схемы, пока не активирована; клиентская обработка занятого ника.

## Owner panel candidate
Access Control 1.1 reads server grants; owner-only panel lists accounts and saves permissions via protected RPC. Not published until Supabase migration/bootstrap and integration test.

Миграция и назначение владельца подтверждены пользователем в SQL Editor; live-тест проверяет гостевые и обычные аккаунты. Полный цикл выдачи/отзыва прав владельцем проверяется отдельно в браузере.

## Выпуск v1.7.4
Владелец подтвердил работу тестовой панели 03.12.2026. Сборка выпуска сохраняет проверенный код и PWA; обновление метаданных. Тестовая и основная страницы используют разные локальные ключи сессии, потребуется вход на основном адресе. Облачная синхронизация и сбор статистики не входят в выпуск. Серверные запреты гостя и пользователя проверены; полный ручной цикл выдачи и отзыва прав и установка PWA отдельно не зафиксированы.

## Role Preview 1.0
Владелец может переключить эффективную роль на guest/member, не меняя серверную роль. Переключатель остаётся вне скрываемых блоков. Режим в sessionStorage, настройки предпросмотра в отдельных ключах localStorage; настоящий аккаунт не выходит из системы. Административные RPC блокируются интерфейсом в предпросмотре, сервер по-прежнему проверяет настоящего владельца. Будущие роли требуют определения политик и меток.

## Profile Settings 1.0 (v1.7.6)
Менеджер перенесён в Мой профиль → Настройки профиля → Модули; оба блока свёрнуты. Доступ определяется module-settings, гостю и ограниченному пользователю блок скрыт. Настройки, обязательные модули и диагностические счётчики сохранены. Центр системы: Обзор, Данные, Версия.

## Developer Profile 1.0 (v1.7.7)
Переключатель ролей перенесён внутрь account-panel, в свёрнутый раздел «Разработчик». Только подтверждённый владелец видит раздел. В режиме предпросмотра внутренний раздел открыт, заголовок профиля отмечен «тест»; возврат доступен через этот же профиль. Главный экран не содержит отдельного блока.

## Collapsed Roster 1.0 (v1.7.8)
Состав при каждой загрузке закрыт для всех ролей, в том числе в предпросмотре. Ранее сохранённый focus не восстанавливается. Явные действия пользователя раскрывают состав; данные и правила расчёта не изменены.

## Стабильный выпуск v1.7.8
Выпуск одобрен владельцем 03.12.2026. Сохранены все изменения v1.7.5–1.7.8. Резерв: backup-app-v1.7.4-20261203. Финальная сборка обновляет метаданные; миграция базы не требуется. Проверки CI автоматические; установка PWA и полная проверка переключений в браузере остаются ручными.

## Officer Core 1.0 candidate
Private RPCs from migration 002. Identity confirmation uses a live code and explicit roster selection. Staff rights are independent of nickname and old account permissions. No production publish until migration and security tests. Roster administration is manual. Role preview does not load real private staff data.

## v1.8.1 Officer Interface 1.1
Four compact tabs; explicit selection and search, direct Delo button, quick action groups, preset durations, localized audit labels. No server migration or changes to staff permissions. Existing roster defaults and main app untouched.

## v1.8.3 Officer Dialogs
Native modal dialogs for staff center and owner verification; direct table action opens dossier, closes without changing roster filters or layout. Server grants unchanged. Private modal content cleared on close/revocation. Safari 16.7/modern desktop browser manual checks pending.

## v1.8.4 Focused editor
Single modal with separate editor view; cancel unsaved drafts, save through existing RPCs, filter dossier history. No new SQL. UI changes only.

## v1.8.5 Owner Workspace
One owner launcher, account and roster search, confirmation and rights as focused forms. Ordinary account permissions use existing squadron RPCs, staff privileges remain separate. No migration. Owner data cleared on close.

## v1.8.6 Officer daily workspace
Shared latest 500 records via existing protected staff_records, mine/category/nick filters, active-person summary, direct dossier links. No SQL changes. Audit remains separately protected. Mobile CSS refinements.

## v1.8.7 Officer Home
Profile/registration remains first. Prominent compact officer launcher directly after profile, owner controls below. Personal section order deferred; no SQL changes.

## v1.8.8 Officer Inbox
Apply 003 after 002. Recipient rows created atomically from authorized staff audit events; no backfill, no own-event broadcast, identity and grants targeted only. Existing expiry notices retained. Per-account read state, up to 100 notices per request. In-app polling, no push.

## v1.8.9 Role Interface
Owner-only technical presentation; simple update view for guest/member, only allowed optional functional modules in profile. Underlying public data, validation and staff authorization unchanged. Notifications still require migration 003. No new SQL.

## v1.8.10 App activity
Migration 004 after 001/002. Owner-only report, authenticated account-level section telemetry with visible disclosure. No guest identity, search queries, contents, target IDs or IP. Recent means last heartbeat within 3 min. 30 day report retention; housekeeping on future pings. Client visits are indicative, not a security audit. Last sign-in from Auth. No server secrets.

## v1.8.11 Officer Preview
Owner-only officer preview, effective member role, exact default officer grants from 002, local in-memory fixture and mock writes. Real staff, activity and owner RPC blocked; public roster stays real, simulated dossiers are labeled. No new SQL.

## v1.8.12 Shared officer actions
005 read-only RPC exposes record add/close history to staff read grant; excludes identity, grants and roster administration. Actor, target, reason and parent comment context. Existing audit/history reused; no backfill or write changes. Preview mock events only.

## v1.8.13 What's new
Append one ordered entry to version.json history on each new version. Build checks current entry and strict numeric ordering. Embedded history works offline. Acknowledgement per local web/app/preview channel; no account or database changes. Legacy journal approximation explicitly labeled; new visitors no automatic notice. Acknowledgement only on close, manual full history in updates. No PWA worker changes.

Early history restored from gh-pages commits v1.0.0–1.3.1. The rolled-back experiment is explicitly identified. Intermediate candidate notes are included where documented.

## v1.8.14 Registration Help
Client-side validation, inline feedback and manual auth connectivity check. Preserve password input only on failed attempts, no storage changes or SQL migration. Existing nickname policy unchanged.

## v1.8.15 Officer Inbox 1.1
Apply 006 after 003. Full record/decision text and original reply context from scoped inbox; no new recipient or grants policy. Inline reply uses existing staff_add comment permission and parent record; read acknowledgement independent. Older backend gracefully shows metadata only.

## v1.8.16 Officer Journal Clear
Apply 007. Owner-only server-side global audit view cutoff with confirmation. Existing immutable events, dossiers, officer action feed and inbox remain intact. New events appear normally.

## v1.8.17 Officer Journal UI
Date-grouped cards, event categories, author/player search, own events via session actor comparison, full text matched by event ID with existing actions RPC, direct dossier links and separate owner clear controls. No new SQL.

## v1.8.18 Officer Journal UI polish
Compact mobile-first cards, short event labels, local time, two-column identity layout, grouped days and owner controls above the list. No migration or behavior changes.

## v1.8.19 Self-action policy
Apply 008. Verified linked person may create own leave and comment on existing records; only own leave may be closed by its author. Other self actions forbidden in UI and existing RPCs. Existing grants still required. Owner with a linked identity is subject to same rules; unlinked owner has no known own roster identity.

## v1.9.0 — Interface stage 1
Header profile launcher and existing officer inbox; native profile/settings dialogs reuse the original IDs, access policies and update controls. Local avatar initial only, custom avatar and appearance controls are later stages. No server migration.

## v1.9.1 — Separate profile dialogs
Account, preferences and developer have their own dialogs with back/close controls; system/update uses existing dialog. No duplicated controls, no new permissions or database migration.

## v1.9.2 — Header alignment
Explicit centered SVG, symmetric bell path and independent unread badge placement. No database changes.

## v1.9.3 — Appearance stage 2
Theme, six accessible accent choices, type scale, spacing and radius, live preview/reset, separate device class preferences per account. Custom avatar is locally cropped to 128px JPEG, never uploaded. No schema change. No roster or permission changes.

## v1.9.4 — Appearance header shortcut
Direct palette button between officer inbox and profile. Centered SVG, 44px targets, narrow-screen header sizing, close-only appearance dialog. No storage or server changes.

## v1.9.5 — Workspace stage 3
Two appearance tabs, reorder roster/analytics/history/help as groups without breaking filters; roster always visible, permission gates intact. Optional last-section restore after report load. Workspace settings per account and device, existing module controls moved to appearance without duplicating IDs. No database changes.

## v1.9.6 — Notifications stage 4
Local per-account/device notification settings, two original Web Audio tones, foreground toast, optional unread badge, existing authorized staff refresh only. Initial baseline is silent; repeated event IDs are deduplicated. No push, no schema change, no server read-state mutation. Toasts do not overlay modal dialogs.

## v1.9.7 — Quick inbox
Bell opens bounded unread-only modal with latest 5 events, exact notification navigation, all-notices and case feed shortcuts. Main staff launcher compact. Existing read acknowledgements and server permissions unchanged; no SQL migration.

## v1.9.8 — Release audit
Guard cumulative release notes against hash-opened settings; use per-request sequence for inbox loads; hide unavailable workspace groups; ignore stale avatar image errors. Browser regression uses Chromium on isolated localhost and mocked account/staff endpoints, with real read-only report and prior production shell for manual update. No database changes.

Release audit follow-up: browser close events are asynchronous; acknowledge release notes before closing, and test immediate reload.

## v1.9.9 — System Core 2.2 / Diagnostic Core 1.0
Read-only diagnostics in owner system center. Measured startup phases, explicit dependency descriptions, per-source HTTP counts/latency/failures (headers response, not body parse), last 40 sanitized failures, local self-check and copyable report. Session only; no URLs, credentials, response bodies, or server writes. No change to scheduling, authority or database. Completion of a phase is not a full health assertion. Browser and unit tests extended.

## v1.9.10 — Performance Journal 1.0 / System Core 2.2.1
Owner-local bounded history (30 launches, latest 40 saved events; 100 live events), per-version comparable median startup latency, current foreground duration and aggregate HTTP counters. Save at report completion, once per visible minute, on hide/pagehide or manual action. Explicit fixed-category serialization; no credentials, player content or new requests. Web/PWA, device class, report source and row count are separate comparison cohorts. No synthetic measurements or claims of controlled benchmark. Production not changed.

## v1.9.11 — Compact main-page system center
Single collapsible system section immediately after Help, including when workspace groups are reordered. Existing profile shortcuts navigate to the section; no duplicate modal. Owner diagnostics and performance history remain gated; public updates remain accessible. Summary comparison uses comparable medians, with detailed information collapsed. No database or collection changes.

## v1.9.12 — Preview update fix
Account-test treats legacy mode=app links as network mode; no worker registration, cache-busting reload on update. Production manual shell path unchanged. Browser regression covers preview update.

## v1.9.13 — Current system inventory and reload comparison
Release details describe current functionality; chronological history retained. System reload saves a one-time account-scoped sessionStorage marker, reopens overview after startup and compares two startup samples. Different data source, device class, mode or row count suppresses speed delta. Small version cohorts are labeled. No scheduling or server changes.
