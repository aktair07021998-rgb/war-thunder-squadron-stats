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

## Technical Upgrade 1.0 — stage 1 candidate (not published)
Performance Core 1.0.0 adds local allowlisted timings, bounded 128-sample operation windows, cumulative counts, recent median/p95, supported long-task observation and 20 local startup summaries. No URL, RPC name, response, nick, token, account identifier or server payload is stored. Unsupported clock/observer features are reported as unavailable. Baseline is pinned in core/PERFORMANCE.md. The candidate retains application 1.9.8 and System Core 2.1.0; build ID distinguishes it from production. Account fetch instrumentation is optional in standalone tests. Existing UI, permission checks, update flow, Daily Engine and server schema remain unchanged. The new technical center and Journal integration are later stages. DevTools: PerformanceCore.snapshot() and PerformanceCore.history(). Timings are local measurements, not server telemetry. Run node core/test_performance.cjs and python3 core/build.py --check.

## Technical Upgrade 1.0 — stage 2 candidate
Journal Core 2.0.0 stores allowlisted structured records: session/build, timestamp, system/operation, level, error category, latest duration and repetition count. Startup and selected report timings are captured via the Performance Core subscription; all failed/slow (>=1000 ms) measured operations are captured, routine network successes are not. HTTP status classification refers to measured request failures, not business-level results. Legacy logEvent callers mapped to fixed codes; unknown text is replaced by a generic event. Old local v1 journal is read and sanitized once when v2 is absent, remains intact for rollback. New limits: 7 days, 1000 records, 512 KiB, latest 100 visible per filter, export all matching. Writes batched ~1 second and on visibility/pagehide, in-memory fallback; merge pending records with latest disk state on flush, storage-event synchronization and clear cutoff (best effort across concurrent tabs, localStorage is not transactional). Owner-only interface/export/clear, no server writes; local technical data is not a security audit or protected from device DevTools. No raw messages, account IDs, URL, credentials, RPC names or payloads. Application remains 1.9.8 in branch; no publication. Performance Core remains prerelease 1.0.0 with subscription API. See core/test_journal.cjs.

## Technical Upgrade 1.0 — stage 3 candidate
System Core 3.0.0 owns the ordered startup registry (18 registered startup tasks, not 18 independently loaded files). Dependency graph validates missing dependencies/cycles; duplicate starts share one promise. Required prerequisites failing block dependents and lock effective access to guest until reload; report failure is reported as critical without changing verified role, cached report as limited. Optional startup failures are isolated; officer failure disables its effective client guard and clears private state; server RBAC remains authoritative. Version compatibility validates the three technical core versions, not every legacy module. Registry tracks initialization, not continuous liveness or arbitrary background task suspension. Generic pause requires explicit cleanup hook and no active dependent; none of the legacy tasks is exposed as stoppable yet (stage 4). Existing report and update flows retained. Startup is sequential to preserve old initialization ordering; no claimed parallelization or speedup. Runtime owner-only summary and detail in existing system overview; complete center redesign is stage 5. Performance startup.interface aggregate retained with registry task boundaries. Initial bootstrap capture is best-effort; registry startup completion is not actual browser paint. No publication, no SQL migration, Daily Engine untouched. Candidate application version stays 1.9.8 until final release. Tests: core/test_lifecycle.cjs, core/bench_browser.cjs.

Stage 3 recovery: release check remains independent of the technical compatibility gate; critical startup failure offers reload and direct version dialog. Browser fixture tests inject optional appearance and critical access startup failures (without editing deployed pages or touching Supabase).

## Technical Upgrade 1.0 — stage 4 candidate
Module Core 2.0.0 owns seven optional report-view tasks (statistics, monitor, history, profile, ranks, archive, calendar). Mount only when module permission/preference and both section/group open; stop on close, hide or revoke, clearing rendered nodes and per-mount handlers. Charts, leaders and copy respect policy before computation; changing their policy remounts affected visible section. Profile/archive/calendar share one cancellable history fetch and one successful parsed result per report session; last consumer cancels pending fetch and stale completion is ignored. Failed history can be retried by reopening. Roster is mandatory and retains initial rendering; filter metadata indexed once and ratio computation skipped when disabled, with policy redraw. CSV click rechecks module policy. Journal collection, authorization, officer polling and update checks are not stopped by user presentation settings; required safety processes preserved. No schema changes or publication. Registry checks Module Core version; taskSnapshot reports current managed task states, starts/errors. Remaining work: final center UI, complete cross-device/PWA validation and release. Candidate stays app version 1.9.8.

## Technical Upgrade 1.0 — stage 5 candidate
Single System Center moved from profile modal to a collapsed main-page section immediately after Help (including workspace reorder). Profile/settings and update links navigate to the same section; no duplicated update controls. Owner tabs: Overview, Cores, Speed, Journal, Data, Version. Guests/members retain Version only. Overview shows actual startup readiness, registry health, enabled vs running tasks, data checks; speed shows current-session measured values, sample counts, median/P95, last five local startup records (no unsupported speedup claim). Registry readiness is initialization, not continuous liveness. UI refresh coalesced at 500 ms when the center is open; expensive journal/speed lists rendered only in the relevant view. Unsupported metrics show unavailable or dash; measured network operation count is not total traffic. Stage 6 full device/PWA and performance review remains. No release or DB changes.

Stage 5 UI refresh also follows managed task state changes; closed journal avoids list processing, hidden journal explains continued local technical capture. Browser fixtures include mobile-width navigation and manual release history.

## Technical Upgrade 1.0 — stage 6 validation candidate
Full browser regression uses mocked Supabase and pinned real report only. Candidate version 1.9.8 remains unchanged: PWA update test synthesizes 1.10.0 metadata and HTML in memory; no release promotion. Tests cover old shell preservation after version mismatch, retry, cumulative What's New, cached report offline, guest-only offline access and recovery. Added paired owner benchmarks (10 cold and warm runs each), optional history requests and document node counts, ordinary member diagnostic access gate. Focus mode now stops optional view tasks; report source fetch and body have an 8-second abort deadline per source, then fallback. Physical devices, production RPC, actual published upgrade are not covered. No live test account creation or DB writes.

## Technical Upgrade 1.0 — release 1.10.0
Release candidate metadata now matches the intended stable version. Prior stage 6 gate: CI run 47162955777 passed full Chromium regression, pinned report, manual PWA upgrade and offline recovery. Final release CI must pass on this exact commit before promotion. Preserve production PWA identity, existing preview directories and server schema. Recovery from publication failure: restore prior stable tree by a normal forward commit; for clients already pinned to 1.10.0, issue a higher fixed version rather than assuming a lower version will auto-install. Original 1.9.8 backup branch retained. Physical device and live RPC verification remain manual. No Daily Engine changes.

## Technical Upgrade 2.0 — stage 0–1 candidate
Baseline stable 1.10.0 commit da8123cc255462b504cba98424cd9a4ab5dc577e, backup branch backup-technical-upgrade-2.0-v1.10.0. Candidate remains app 1.10.0, build 20261203-technical-upgrade2-stage1; final target 1.11.0. Network Core 1.0.0 routes report, history, version, account and RPC requests through bounded queue (4 active, one slot reserved for P0, 64 jobs). Deadlines include queue and response body. Exact public report/history GET only can share a flight, with independent cancellation and last consumer abort. History only may retry once on 502/503/504 or transport TypeError, after 250ms within deadline. No automatic replay, deduplication or cache of private requests, authorization or RPC. Existing account guards and report fallback preserved; RPC rechecks session and effective role before dispatch and after body. Metrics contain only fixed categories/counts, no URLs, credentials or payloads. PWA service worker unchanged; private requests not cached. Source status is last observed response, not active connectivity probing. Baseline CI compares pinned report, 10 paired guest and owner runs and search burst; timers and extended background load remain for Scheduler stage. No production DB writes or publication.

## Technical Upgrade 2.0 — stage 2 candidate
Cache Core 1.0.0 centralizes public report/history caches; legacy keys and JSON fields remain readable by 1.10.0. Report always requests network first; verified cached report on failure only. History TTL 5 minutes, including across reload; stale history on network failure with explicit source/timestamp. Open history views keep current snapshot; reopening after TTL revalidates, no polling. L1 parsed objects and L2 legacy JSON; only validator-issued tickets can be stored. Per-entry budgets 512 KiB report, 1536 KiB history estimated UTF-16 serialized length (2 MiB total); oversized data can render without caching, prior valid disk copy retained. No unrelated keys deleted. Storage write failure retains valid memory copy. Cross-tab storage events invalidate corresponding L1; existing active view snapshot stays until reopened/reloaded. Metrics are local counters and estimates, not actual heap or total origin storage. Existing report.cache timing and history/ report journal events retained; separate cache timing and event categories deferred to integration stage. No credentials, permissions, private RPC or PWA shell in Cache Core. Build remains app 1.10.0. Stage 1 CI 47166309451 passed: owner 98.40/100.55 ms cold, 56.70/58.30 warm; 7 account/RPC fixture calls, 5 search redraws each; no speedup claimed. Physical network/device testing pending.

## Technical Upgrade 2.0 — stage 3 candidate
Scheduler Core 1.0.0 centralizes six foreground tasks: access.verify (60 s), staff.refresh (30 s), activity.heartbeat (60 s), activity.visit (2.2 s debounce / resume), activity.report (resume when owner dialog open), release.check (resume). One dispatcher timer, two independent lanes (critical P0 and ordinary P1–P3), max one run per task, coalesced triggers, no catch-up backlog, hidden/offline pause. Intervals counted from completion, not overlapping wall-clock ticks; critical access verification not queued behind ordinary jobs. Access offline revocation remains synchronous and epoch protects against stale in-flight access responses. Staff clears on permission loss and retains manual actions. Activity and release initial/manual paths unchanged. One-shot operation deadlines, UI notifications, journal durability and render coalescing intentionally retain specialized timers. Cancellation stops pending tasks; already executing writes are never replayed or presumed undone. Metrics include scheduler.wait/run and fixed journal failure code. System Center speed tab shows running/waiting/paused, counts; no new tab. Standalone legacy unit-test fallback retained. No production publication, DB or Daily Engine changes. Stage 2 CI 47168563561 fully passed including fresh history across reload, expiry, PWA recovery.

## Technical Upgrade 2.0 — stage 4 candidate
Recovery Core 1.0.0 handles public report failures only; three automatic recovery cycles per page (2s, 15s, 60s backoff) through Scheduler Core, no own recurring timer. Source-specific circuit breaker (two failures: 60s; HTTP 429 or denied: 120s), no offline attempts, no private replay. Initial fallback remains validated cached data. A failed initial mount is never repeated; if no mount happened, recovered report mounts once. Identical cached report can be revalidated and marked online without remount; changed report is validated/stored and a user-controlled reload offered, preserving in-progress UI and service worker identity. Registry confirms only explicitly recoverable report state, resumes previously blocked workspace restore if dependencies permit; no role or privilege escalation. Recovery counters/diagnostic events are fixed codes. Cache source isolation fix: legacy report key now follows actual branch and sorted path; no mixing experimental/sorted reports with main. Cache budget remains for current source pair, not all legacy keys. Browser fixtures simulate temporary source failure, cached and empty startup. Stage 3 local tests passed; its browser run was still installing dependencies at commit time. No DB changes or stable publication.

## Technical Upgrade 2.0 — stage 5 candidate
Render Core 1.0.0 coalesces search input with 80 ms trailing debounce; explicit submit/filter/reset remains immediate, composition events supported, pending search flushed on pagehide. Dirty check skips unchanged visible row sets. Normalized nick index avoids repeated lowercasing. Keyed LRU node pool (256 nodes) retains table rows and mobile cards within current layout/policy; table shell reused, rank headings/stripes rebuilt for visible rows. Staff data or access changes and ratio policy changes invalidate all retained nodes and redraw immediately; layout changes invalidate too. Original data, filtering, CSV, sort navigation and short-card expanded state preserved. Counts are draws/created/reused nodes, not actual browser paint or heap. No virtual scrolling; no frame slicing or complete incremental diff outside roster. Recovery stage 4 browser failure traced to CacheCore.configureReport invoked before its const declaration; moved after bundled modules. Stage 4 local checks passed; stage 5 suite reruns both recovery fixtures. Candidate remains app 1.10.0. No production publication or DB changes.

## Technical Upgrade 2.0 — stage 6 candidate
Integrated existing six tabs; overview summarizes network, cache, scheduler, render and recovery, cache details now live in Data (previous stage updated hidden fields on wrong tab). Cache read/write timings and bounded fixed journal codes for invalid/oversize/storage failures; separate filter categories cache/scheduler/recovery/render. Owner only. Latest startup sample avoids full percentile snapshot except Speed; unchanged lists reuse DOM; history read only when expanded, scheduled center refresh suppressed on closed, hidden, version-only or non-owner view. No new polling. Diagnostic values count session operations, not global service health, actual heap or browser paint. Existing startup registry, security, service worker, storage formats and report calculations unchanged. Stage 5 final CI 47197882054 passed: 5 search redraws -> 1; owner startup 136.35 -> 144.60 ms cold and 78.70 -> 81.05 ms warm, fixture network; no startup speedup proven. Stage 6 re-runs full suite plus integrated center regression. Target 1.11.0, candidate app still 1.10.0. No production publication.

Stage 6 follow-up: network queue changes/settlements explicitly refresh open diagnostics, even after timeout; unchanged runtime list reused. Overview includes both failures and timeouts (separate transport counters).

## Technical Upgrade 2.0 — stage 7 validation
Stage 6 final CI 47198809064 passed all checks. Final integration validation adds saturated network admission and stale session guard tests, deterministic 8h active + 8h hidden + 1h offline scheduler simulation, 2000 search inputs with bounded node pool, browser burst and owner offline/reconnect role transition. Normal jobs now reserve one of the 64 total admission slots for critical requests, in addition to the reserved execution lane; critical flood can still exhaust the queue. No live Supabase writes or actual 17h device run; simulated clock and fixture network. Browser readiness remains a DOM/report-ready measurement, not full paint. Stage 7 candidate stays 1.10.0; release 1.11.0 requires separate promotion. Previous stage owner startup 107.15 -> 114.90 ms cold, 62.65 -> 65.45 ms warm; search redraws 5 -> 1, seven account/RPC calls unchanged. Speed goals not guaranteed. No production changes.

## Technical Upgrade 2.0 — release candidate 1.11.0
Stage 7 CI 47199500092 passed deterministic build, offline regression, CPU benchmark, Chromium integration, 600 input events -> 30 roster draws, 97 retained elements, full 95-row restoration, offline permission demotion and online re-verification. Stage 7 paired owner readiness median: 93.80 -> 99.05 ms cold (+5.6%), 54.45 -> 57.45 ms warm (+5.5%); 7 startup account/RPC calls unchanged. All five new cores integrated; no startup acceleration proven. Actual 1.11.0 release candidate requires its own CI success before promotion. Preserve stable PWA identity, old preview pages, original backup branch backup-technical-upgrade-2.0-v1.10.0 and database schema. On release failure use normal forward recovery commit; installed clients already pinned to 1.11.0 need a higher fixed version to update. No live writes, real device or long physical endurance test. No Daily Engine changes.

Release candidate CI 47200615283 found a test synchronization race at owner reconnect: AccessCore intentionally reloads when a verified non-guest role is restored, and the previous browser assertion could address the departing document. Browser fixtures now explicitly await the main-frame navigation and new startup before inspecting restored permissions and diagnostics. Production bundle unchanged; complete suite must pass again.
