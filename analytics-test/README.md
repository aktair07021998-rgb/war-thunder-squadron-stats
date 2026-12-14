# Аналитика полка · Тест 1.15.0

[Проверить строки на ПК](https://aktair07021998-rgb.github.io/war-thunder-squadron-stats/analytics-test/?show=1&demo=officer&sort=sb&dir=desc#players-section) · [Структура активности](https://aktair07021998-rgb.github.io/war-thunder-squadron-stats/analytics-test/?layout=compact#activity-insights) · [Динамика](https://aktair07021998-rgb.github.io/war-thunder-squadron-stats/analytics-test/?layout=compact#dynamics) · [Тест уведомлений](https://aktair07021998-rgb.github.io/war-thunder-squadron-stats/analytics-test/?layout=compact&demo=officer#notifications)

В широкой таблице наведи курсор на игрока и нажми на число, чтобы закрепить подсветку. Повторный клик снимает её. Кнопки и ссылка на профиль работают независимо. В карточках на телефоне оформление прежнее.

Структура строится по опубликованному отчёту. Нажми на сектор, строку или полосу графика, чтобы открыть соответствующий список участников. Доля активности считается по строкам с двумя известными итогами.

Динамика сравнивает два смежных периода по трём полным замерам и учитывает длительность каждого. Даты индивидуальных замеров проверяются отдельно. Если данных пока недостаточно, кнопка «Посмотреть учебный пример» показывает вымышленные значения. Вернуться к реальным данным можно кнопкой «К замерам полка».

Роли и уведомления учебные. Вход, установка и запись на сервер отключены. Для выпуска используется обычная сборка из ветки разработки.

[Код тестовой сборки](https://github.com/aktair07021998-rgb/war-thunder-squadron-stats/tree/0918581c5d23b123946cb37fd40778e6dc4a2fb3). Для пересборки в этой ветке запусти `python3 core/build.py --check` и `python3 core/preview_menu.py ../preview/analytics-test`. Каталог вывода должен быть новым.
