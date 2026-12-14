"""Сводка полка по боям между ежемесячными замерами."""

import argparse
import csv
import html
import io
import json
import re
from calendar import monthrange
from datetime import date
from decimal import Decimal
from pathlib import Path
from urllib.parse import quote


ROOT = Path(__file__).resolve().parent.parent
TITLE = "Таблица игроков"
TABLE = f"{TITLE}.csv"
SQUAD_TABLE = "Состав полка.md"
MOBILE_VIEW = "https://aktair07021998-rgb.github.io/war-thunder-squadron-stats/?layout=compact"
SORT_DIR = "Рабочие файлы/Сортировка"
# Поля в том же порядке, что и месячные столбцы после ника.
SORT_FIELDS = ("звание", "рб-первый-замер", "сб-первый-замер", "рб-второй-замер",
               "сб-второй-замер", "рб-за-месяц", "сб-за-месяц")
RANK_ORDER = {"рядовой": 1, "сержант": 2, "офицер": 3, "заместитель": 4,
              "заместитель командира": 4, "командир": 5}
SQUAD_URL = "https://warthunder.com/ru/community/claninfo/The%20organized%20gang%20of%20beasts"
COMPETING_RANKS = {"Рядовой", "Сержант"}
TRIAL_TABLE = "Проверка таблицы.csv"
SOURCE = "Рабочие файлы/История замеров.csv"
INTERVALS = "Рабочие файлы/Интервалы замеров.json"
JOINED = "Рабочие файлы/Даты вступления.json"
MARKER = f"<!-- Сформировано по файлу «{SOURCE}». -->"
MODES = ("РБ", "СБ")
FIELDS = ("месяц", "дата", "игрок", "РБ_бои", "СБ_бои")
MONTH_NAMES = "Январь Февраль Март Апрель Май Июнь Июль Август Сентябрь Октябрь Ноябрь Декабрь".split()
DASH = "—"


def adjacent(month, step):
    year, number = map(int, month.split("-"))
    year, index = divmod(year * 12 + number - 1 + step, 12)
    return f"{year:04d}-{index + 1:02d}"


def month_name(month):
    year, number = month.split("-")
    return f"{MONTH_NAMES[int(number) - 1]} {year}"


def parse_day(raw):
    try:
        taken = date.fromisoformat(raw)
    except ValueError:
        taken = None
    if taken is None or taken.isoformat() != raw:
        raise ValueError("укажите дату в формате ГГГГ-ММ-ДД")
    return taken


def load_history(path):
    players = {}
    by_day = {}
    trials = {}
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not set(FIELDS).issubset(reader.fieldnames or ()):
            raise ValueError(f"Проверьте заголовок файла «{SOURCE}».")
        for row in reader:
            try:
                if None in row:
                    raise ValueError("лишний столбец")
                month, day, nick, rb, sb = ((row[name] or "").strip() for name in FIELDS)
                trial_from = (row.get("проверка_от") or "").strip()
                rank = (row.get("звание") or "").strip()
                if not any((month, day, nick, rb, sb, trial_from, rank)):
                    continue
                if not re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", month):
                    raise ValueError("укажите отчётный месяц в формате ГГГГ-ММ")
                if not nick or any(ord(c) < 32 for c in nick):
                    raise ValueError("укажите игровой ник в одну строку")
                taken = parse_day(day)
                key = nick.casefold()
                daily = by_day.setdefault(key, {})
                if taken in daily:
                    raise ValueError(f"повтор снимка игрока {nick} за {day}")
                reading = {"ник": (taken, nick)}
                if rank:
                    if any(ord(c) < 32 for c in rank):
                        raise ValueError("укажите звание в одну строку")
                    reading["звание"] = (taken, rank)
                for mode, raw in zip(MODES, (rb, sb)):
                    if not raw:
                        continue
                    if not re.fullmatch(r"[0-9]+", raw):
                        raise ValueError(f"счётчик {mode} должен быть целым и неотрицательным")
                    reading[mode] = (taken, int(raw))
                daily[taken] = reading
                if trial_from:
                    start = parse_day(trial_from)
                    if start >= taken:
                        raise ValueError("дата начала проверки должна предшествовать дате замера")
                    trials.setdefault(taken, {})[key] = start
                    continue
                # Для каждого режима берём последний основной замер отчётного месяца.
                period = players.setdefault(key, {}).setdefault(month, {})
                period.setdefault("замеры", {})[taken] = reading
                for field, value in reading.items():
                    if field not in period or taken > period[field][0]:
                        period[field] = value
            except ValueError as exc:
                raise ValueError(f"Строка {reader.line_num}. {exc}") from exc
    return players, by_day, trials


def cell(value):
    return DASH if value is None else str(value)


def snapshot_cells(snapshot):
    return [cell(snapshot[mode][1]) if mode in snapshot else DASH for mode in MODES]


def played(before, after):
    if not before or not after:
        return None
    if after[0] <= before[0] or after[1] < before[1]:
        return None
    return after[1] - before[1]


def markdown_totals(rb, sb):
    if rb is None or sb is None or rb == sb:
        return cell(rb), cell(sb)
    if rb > sb:
        return rf"$\color{{red}}{rb}$", cell(sb)
    return cell(rb), rf"$\color{{green}}{sb}$"


def covers_month(start, end):
    months = (end.year - start.year) * 12 + end.month - start.month
    last_day = monthrange(end.year, end.month)[1]
    if months == 0:
        return start.day == 1 and end.day == last_day
    return months > 1 or (months == 1 and end.day >= min(start.day, last_day))


def inactivity_badge(history, period):
    if period not in history:
        return ""
    previous_month = None
    previous = []
    last_counters = None
    unchanged_since = date.min
    is_sergeant = False
    for month in sorted(key for key in history if key <= period):
        if adjacent(month, -1) != previous_month:
            previous = []
            last_counters = None
        current = []
        for day, reading in sorted(history[month]["замеры"].items()):
            if "звание" in reading:
                is_sergeant = reading["звание"][1].casefold() == "сержант"
            if is_sergeant:
                # После перевода первый замер в другом звании станет началом нового отсчёта.
                current.append((day, 0))
                last_counters = None
                continue
            counters = tuple(reading[mode][1] if mode in reading else None for mode in MODES)
            if counters != last_counters or None in counters:
                unchanged_since = day
            streak = 0
            if previous and None not in counters and day > previous[-1][0]:
                # Берём ближайшее начало полного месяца. Короткий замер может только сохранить отметку.
                full = next((point for point in reversed(previous) if covers_month(point[0], day)), None)
                start, prior_streak = full or previous[-1]
                if unchanged_since <= start:
                    streak = min(2, prior_streak + 1) if full else prior_streak
            current.append((day, streak))
            last_counters = counters
        previous_month, previous = month, current
    return ("", "❗ ", "❗❗ На рассмотрении · ")[previous[-1][1]]


def escape_nick(nick):
    return re.sub(r"[|\\\x60*_~@!\[\]()$]", lambda m: f"&#{ord(m[0])};", html.escape(nick))


def late_first_measurements(players, period):
    """First readings of new members taken after the last regular measurement."""
    regular = [day for history in players.values()
               if any(month < period for month in history)
               for day in history.get(period, {}).get("замеры", {})]
    if not regular:
        return {}
    cutoff = max(regular)
    return {key: next(iter(history[period]["замеры"]))
            for key, history in players.items()
            if period in history and min(history) == period
            and len(history[period]["замеры"]) == 1
            and next(iter(history[period]["замеры"])) > cutoff}


def column_title(players, period, mode, fallback):
    if not period:
        return f"{fallback} {mode}"
    if isinstance(period, date):
        return f"{period:%d.%m.%Y} {mode}"
    dates = set()
    individual = late_first_measurements(players, period)
    for key, history in players.items():
        if key in individual:
            continue
        reading = history.get(period, {}).get(mode)
        if reading:
            dates.add(reading[0])
    label = next(iter(dates)).strftime("%d.%m.%Y") if len(dates) == 1 else month_name(period)
    return f"{label} {mode}"


def player_result(nick, before, after, snapshots):
    rb, sb = (played(before.get(mode), after.get(mode)) for mode in MODES)
    return nick, snapshots, rb, sb


def monthly_results(players, start, end):
    headers = ["Игрок", "Звание"]
    for period, label in ((start, "Первый замер"), (end, "Второй замер")):
        headers.extend(column_title(players, period, mode, label) for mode in MODES)
    headers.extend(f"{mode} за период" for mode in MODES)

    records = []
    for history in players.values():
        known = [key for key in history if key <= end]
        if not known:
            continue
        nick = history[max(known)]["ник"][1]
        ranks = (history[month]["звание"] for month in known if "звание" in history[month])
        rank = max(ranks, default=(None, DASH))[1]
        before, after = history.get(start, {}), history.get(end, {})
        snapshots = [rank, *snapshot_cells(before), *snapshot_cells(after)]
        records.append(player_result(nick, before, after, snapshots))
    records.sort(key=lambda record: record[0].casefold())
    return headers, records


def interval_results(players, period, end, spec, monthly, individual):
    """Сравнение двух общих замеров внутри месяца. Архив и месячная планка не меняются."""
    start = parse_day(spec["начало"])
    if start >= end or start.strftime("%Y-%m") != period:
        raise ValueError("Проверьте начало интервала замеров.")
    actual = {nick.casefold(): parse_day(day)
              for nick, day in spec.get("фактические_даты_старта", {}).items()}
    headers = ["Игрок", "Звание"]
    headers.extend(f"{day:%d.%m.%Y} {mode}" for day in (start, end) for mode in MODES)
    headers.extend(f"{mode} за период" for mode in MODES)
    notes = individual.copy()
    records = []
    for nick, snapshots, _, _ in monthly:
        key = nick.casefold()
        days = players[key].get(period, {}).get("замеры", {})
        if end not in days and key not in individual:
            continue
        # У вступившего позже исходным служит его первый индивидуальный замер.
        first = min((day for day in days if start <= day < end), default=None)
        before = days.get(first, {})
        after = days[individual.get(key, end)]
        if first is not None:
            measured = actual.pop(key, first)
            if not start <= measured < end:
                raise ValueError(f"Проверьте дату стартового замера {nick}.")
            if measured != start:
                notes[key] = measured
        cells = [snapshots[0], *snapshot_cells(before), *snapshot_cells(after)]
        records.append(player_result(nick, before, after, cells))
    if actual:
        raise ValueError("Не найден стартовый замер для " + ", ".join(sorted(actual)))
    return headers, records, notes


def trial_results(by_day, end, previous_dates):
    headers = ["Игрок", "Предыдущий замер (РБ / СБ)", f"{end:%d.%m.%Y} (РБ / СБ)",
               "РБ за период", "СБ за период"]
    records = []
    for key, history in by_day.items():
        start = previous_dates.get(key)
        if start is None:
            start = max((day for day in history if day < end), default=None)
        before, after = history.get(start, {}), history.get(end, {})
        if not (before or after):
            continue
        nick = (after or before)["ник"][1]
        previous = f"{start:%d.%m.%Y} · {' / '.join(snapshot_cells(before))}" if before else DASH
        current = " / ".join(snapshot_cells(after)) if after else DASH
        records.append(player_result(nick, before, after, [previous, current]))
    return headers, records


def battle_totals(values):
    known = [count for count in values if count is not None]
    return sum(known), len(known)


def sb_totals(records):
    return battle_totals(sb for _, _, _, sb in records)


def format_mean(total, count):
    if not count:
        return DASH
    return f"{Decimal(total) / count:.2f}".rstrip("0").rstrip(".").replace(".", ",")


def profile_link(nick):
    url = "https://warthunder.com/ru/community/userinfo/?nick=" + quote(nick, safe="")
    return f"[{escape_nick(nick)}]({url})"


def rank_color(rank):
    colors = {"командир": "#B8860B", "заместитель командира": "#A855F7",
              "заместитель": "#A855F7", "офицер": "#3984D8", "сержант": "#299C65"}
    color = colors.get(rank.casefold())
    label = "Зам. ком." if rank.casefold() in ("заместитель", "заместитель командира") else rank
    return rf"$\color{{{color}}}\text{{{label}}}$" if color else escape_nick(label)


def display_number(value):
    if value == DASH:
        return value
    whole, sep, fraction = str(value).partition(",")
    return f"{int(whole):,}".replace(",", "\u202f") + (sep + fraction if sep else "")


def display_counter(value, changed=False):
    if value == DASH:
        return value
    if value == "0":
        return r"$\color{gray}0$"
    text = display_number(value)
    return f"**{text}**" if changed else text


def display_total(value):
    return r"$\color{gray}0$" if value == "0" else value


def result_table(headers, records, threshold, link_profiles=False, *, inactivity=None, newcomers=()):
    previous_total, previous_count = threshold
    current_rb = battle_totals(rb for _, _, rb, _ in records)
    current_sb = sb_totals(records)
    space = [""] * (len(headers) - 3)
    target_row = ["Планка СБ", *space, "", format_mean(*threshold)]
    plain = [target_row]
    rich = [[f"**{value}**" if value and value != DASH else value for value in target_row]]
    for nick, snapshots, rb, sb in records:
        badge = ""
        if sb is not None and previous_count:
            # Сравнение с точным средним прошлого периода до округления для вывода.
            badge = "🟢 " if sb * previous_count >= previous_total else "🔴 "
        if nick.casefold() in newcomers:
            badge = "🆕 " + badge
        elif inactivity and rb == sb == 0:
            badge += inactivity.get(nick.casefold(), "")
        plain.append([badge + nick, *snapshots, cell(rb), cell(sb)])
        name = profile_link(nick) if link_profiles else escape_nick(nick)
        if len(headers) == 8:
            counters = [display_counter(s, i >= 3 and snapshots[i-2] != DASH and s != DASH
                                        and int(s) > int(snapshots[i-2]))
                        for i, s in enumerate(snapshots[1:], 1)]
            rich.append([badge + name, rank_color(snapshots[0]), *counters,
                         *(display_total(s) for s in markdown_totals(rb, sb))])
        else:
            rich.append([badge + name, *(escape_nick(s) for s in snapshots), *markdown_totals(rb, sb)])
    average_label = "Среднее на игрока"
    snapshot_means = [
        format_mean(*battle_totals(int(snapshots[i]) for _, snapshots, _, _ in records
                                   if snapshots[i] != DASH))
        for i in range(1, len(headers) - 3)
    ] if len(headers) == 8 else [""] * (len(headers) - 3)
    average_row = [average_label, "", *snapshot_means, format_mean(*current_rb), format_mean(*current_sb)] if len(headers) == 8 else [average_label, *space, format_mean(*current_rb), format_mean(*current_sb)]
    plain.append(average_row)
    rich.append([rf"$\color{{#3196A0}}\text{{{display_number(s)}}}$"
                 if i >= 2 and s and s != DASH else f"**{s}**" if s and s != DASH else s
                 for i, s in enumerate(average_row)])
    return plain, rich, current_sb


def csv_text(headers, rows):
    out = io.StringIO(newline="")
    writer = csv.writer(out, lineterminator="\n")
    writer.writerows([headers, *rows])
    return out.getvalue()


def markdown_table(headers, rows, *, linked_headers=None):
    def line(items):
        return "| " + " | ".join(items) + " |"
    alignment = ["---" if h in ("Игрок", "Звание") else "---:" for h in headers]
    return "\n".join([line(linked_headers or headers), line(alignment),
                      *(line(row) for row in rows)])


SORT_HELP = """Нажмите на название столбца. Нажмите ещё раз, чтобы развернуть порядок.

<details>
<summary>Как работает сортировка</summary>

На телефоне откройте «Вид для телефона» над таблицей. РБ и СБ каждого игрока показаны друг под другом. Порядок игроков можно выбрать в списке «Сортировка».

- **Звание** ставит командира первым. За ним идут заместитель командира, офицеры, сержанты и рядовые. При повторном нажатии рядовые будут сверху.
- **Ник** и **СБ за месяц** включают одну сортировку — по числу симуляторных боёв за месяц. При порядке ↓ сверху игрок с наибольшим числом СБ. 🟢 у ника означает, что игрок достиг планки прошлого месяца или превысил её, 🔴 — сыграл меньше. Сам ник открывает профиль игрока.
- **РБ и СБ с датой или названием месяца** сортируют накопительные счётчики на момент замера. **РБ за месяц** и **СБ за месяц** сортируют прирост между двумя замерами. Стрелка ↓ означает «сначала больше», ↑ — «сначала меньше».
- При равенстве ники идут по алфавиту. Ноль участвует в сортировке, а прочерк всегда остаётся внизу списка игроков. Планка СБ закреплена в первой строке. В последней строке видны средние за период по РБ, по СБ и по обоим режимам вместе.

</details>"""


def sort_filename(field, descending):
    order = "убывание" if descending else "возрастание"
    return f"{field}-{order}.md"


def compact_heading(title):
    # Полная подпись также доступна в подсказке ссылки.
    if title.endswith((" РБ", " СБ")) and title.count(".") == 2:
        day, month, year = title[:-3].split(".")
        return f"{day}.{month}<br>{title[-2:]}"
    if title in ("РБ за месяц", "СБ за месяц", "РБ за период", "СБ за период"):
        return "Итог<br>" + title[:2]
    first, space, last = title.rpartition(" ")
    return f"{first}<br>{last}" if space else title


def sort_headers(headers, prefix="", active=None, descending=True):
    links = []
    # Заголовок ника управляет той же сортировкой, что и итог СБ.
    for title, field in zip(["Ник", *headers[1:]], (SORT_FIELDS[-1], *SORT_FIELDS)):
        arrow = ""
        next_descending = True
        if field == active and title != "Ник":
            arrow = " ↓" if descending else " ↑"
            next_descending = not descending
        target = sort_filename(field, next_descending)
        label = compact_heading(title)
        if label.endswith(("<br>РБ", "<br>СБ")):
            label = label[:-2] + ("🟠 " if label.endswith("РБ") else "🔵 ") + label[-2:]
        label += arrow.replace(" ", "&nbsp;")
        links.append(f'[{label}](<{prefix}{target}#игроки> "{title}")')
    return links


def sorted_reports(root, headers, records, rows, coverage, sections=""):
    players = []
    for (_, snapshots, rb, sb), row in zip(records, rows[1:-1]):
        rank, *counters = snapshots
        totals = [None if value == DASH else int(value) for value in counters]
        values = [RANK_ORDER.get(rank.casefold()), *totals, rb, sb]
        players.append((values, row))

    reports = {}
    for index, field in enumerate(SORT_FIELDS):
        # Исходный список уже отсортирован по никам. При равенстве сохраняем этот порядок.
        known = [(values[index], row) for values, row in players if values[index] is not None]
        missing = [row for values, row in players if values[index] is None]
        for descending in (True, False):
            ordered = [row for _, row in sorted(known, key=lambda entry: entry[0], reverse=descending)]
            links = sort_headers(headers, active=field, descending=descending)
            table = markdown_table(headers, [rows[0], *ordered, *missing, rows[-1]], linked_headers=links)
            path = root / SORT_DIR / sort_filename(field, descending)
            reports[path] = squad_report(table, order=path.stem, coverage=coverage, sections=sections)
    return reports


PRIZES = ("Призовые места определяем по числу СБ за месяц среди рядовых и сержантов. "
          "Первое место — 7 дней премиум-аккаунта, второе — 3 дня, третье — 1 день. "
          "Командир, заместитель и офицеры вне конкурса.")


LEGEND = """<details>
<summary>🧭 Обозначения и управление</summary>

**🔗 Управление**

- 🔗 **Ник** — профиль на официальном сайте War Thunder.
- ↕️ **Заголовок столбца** — смена сортировки.
- 📱 **Телефон / ПК** — поиск, фильтры, краткий и подробный виды.
- 📊 **Итоги** — переход к средним.
- 👥 **Таблица игроков** — свёрнута; страницы сортировки открыты.
- ▾ **Стрелка карточки** — раскрыть замеры в HTML.
- 🎖️ **Сортировка по званиям** — группировка в HTML.

---

**🚦 Статус игрока**

- 🆕 Новый участник. Дата у значка показывает, когда он вступил в полк.
- 🟢 Планка СБ выполнена.
- 🔴 Планка СБ не выполнена.
- ❗ Предупреждение.
- ❗❗ На рассмотрении.

---

**📈 Статистика**

- 🟠 **РБ** — реалистичные бои.
- 🔵 **СБ** — симуляторные бои.
- 📌 **Планка СБ** — среднее предыдущего периода.
- 🟢 Зелёное число — преимущество СБ.
- 🔴 Красное число — преимущество РБ.
- ⚪ Серый ноль — боёв нет; **—** нет данных.
- **Жирное число** — прирост счётчика.
- 🔹 Бирюзовые числа — средние по полку.

---

**🎖️ Звания**

- 🟡 Командир · 🟣 Зам. ком. · 🔵 Офицер
- 🟢 Сержант · ⚪ Рядовой

</details>"""


def analytics_sections(records, rich, players, by_day, trials, count, threshold, full_dates=()):
    def section(title, lines):
        return "<details>\n<summary>" + title + "</summary>\n\n" + "\n".join("- " + line for line in lines) + "\n\n</details>"
    pairs = [(rb, sb) for _, _, rb, sb in records if rb is not None and sb is not None]
    rb, nr = battle_totals(a for _, _, a, _ in records)
    sb, ns = battle_totals(b for _, _, _, b in records)
    total = rb + sb
    share = lambda n: f"{Decimal(n)*100/total:.1f}".replace(".", ",") + "%" if total else DASH
    stats = section("📊 Общая статистика полка", [
        f"👥 **Игроков в последнем замере**: {count}",
        f"🔎 **Сопоставимых по обоим режимам**: {len(pairs)}",
        f"🟠 **РБ**: {rb if nr else DASH} · 🔵 **СБ**: {sb if ns else DASH} · ⚔️ **Всего**: {total if nr and ns else DASH}",
        f"🟠 **Доля РБ**: {share(rb) if nr and ns else DASH} · 🔵 **Доля СБ**: {share(sb) if nr and ns else DASH}",
        f"🟠 **Среднее РБ**: {format_mean(rb,nr)} · 🔵 **Среднее СБ**: {format_mean(sb,ns)}",
        "ℹ️ Показатели относятся к интервалу между замерами, а не к завершённому месяцу."
    ])
    warning = sum("❗" in row[0].split("[",1)[0] and "❗❗" not in row[0].split("[",1)[0] for row in rich[1:-1])
    review = sum("❗❗" in row[0].split("[",1)[0] for row in rich[1:-1])
    plan = format_mean(*threshold)
    activity = section("🚦 Мониторинг активности", [
        f"✅ **Активные**: {sum(a+b>0 for a,b in pairs)} · ⚪ **Без боёв**: {sum(a+b==0 for a,b in pairs)}",
        f"🔵 **Преимущественно СБ**: {sum(b>a for a,b in pairs)} · 🟠 **Преимущественно РБ**: {sum(a>b for a,b in pairs)}",
        f"🚫 **Без боёв в СБ**: {sum(b==0 for a,b in pairs)}",
        f"❔ **Нет полного сравнения**: {len(records)-len(pairs)}",
        f"❗ **Предупреждения**: {warning} · ❗❗ **На рассмотрении**: {review}",
        f"📌 **Планка СБ**: {plan}" + (" (нет данных предыдущего периода)" if plan == DASH else "")
    ])
    days = {}
    for key, history in by_day.items():
        for day in history:
            kind = "тестовый" if key in trials.get(day,{}) else "основной"
            days[(day,kind)] = days.get((day,kind),0)+1
    max_main = max((n for (day,kind),n in days.items() if kind=="основной"),default=0)
    archive_rows = []
    for (day, kind), n in sorted(days.items(), reverse=True):
        partial = kind == "основной" and n < max_main and day not in full_dates
        icon = "🧪" if kind == "тестовый" else "🗂️" if partial else "📅"
        suffix = " (частичный)" if partial else ""
        archive_rows.append(f"{icon} **{day:%d.%m.%Y}** — {n} игрок(ов) · {kind}{suffix}")
    archive_rows.append("ℹ️ Тестовые замеры не участвуют в месячных итогах.")
    archive = section("🕘 История замеров", archive_rows)
    competition_lines = [
        f"🔴 **РБ**: {rb if nr else DASH} · 🟡 **СБ**: {sb if ns else DASH} · ⚔️ **Всего**: {total if nr and ns else DASH}",
        f"🔴 **Доля РБ**: {share(rb) if nr and ns else DASH} · 🟡 **Доля СБ**: {share(sb) if nr and ns else DASH}",
        f"🔴 **РБ — среднее число боёв на игрока**: {format_mean(rb,nr)} · 🟡 **СБ — среднее число боёв на игрока**: {format_mean(sb,ns)}",
        f"**Разница СБ − РБ**: {format(sb-rb, '+d') if nr and ns else DASH}",
    ]
    for index, label, color, mode_total in ((3, "СБ", "🟡", sb), (2, "РБ", "🔴", rb)):
        competition_lines.append("🔴 **Активность РБ**" if label == "РБ" else "🟡 **ТОП-3 СБ**")
        leaders = sorted((r for r in records if r[index] is not None and r[index] > 0),
                         key=lambda r: (-r[index], r[0].casefold(), r[0]))[:3]
        if not leaders:
            competition_lines.append("Нет известных боёв за период.")
        for place, entry in enumerate(leaders, 1):
            contribution = f"{Decimal(entry[index])*100/mode_total:.1f}".replace(".", ",")
            marker = "❗" if label == "РБ" else f"🟩⚑ {place}."
            competition_lines.append(f"{marker} {profile_link(entry[0])} — **{entry[index]}** боёв ({contribution}% боёв режима)")
    competition_lines.append("ℹ️ ТОП только для СБ. ❗ РБ обозначает активность, а не дисциплинарное предупреждение. Проценты — доля боёв, не винрейт. Средние — число боёв на игрока по известным замерам, включая нули. У новичков интервал может быть короче.")
    competition = section("🏆 Соревновательный отчёт", competition_lines)
    return "\n\n".join((stats, activity, archive, competition))


def squad_report(table, order=None, coverage="", sections=""):
    url = MOBILE_VIEW
    desktop = MOBILE_VIEW.split("?")[0]
    if order:
        url += "&order=" + quote(order, safe="")
        desktop += "?order=" + quote(order, safe="")
    table_section = '<details open>' if order else '<details>'
    return (f'<a name="игроки"></a>\n\n# Состав полка .3BEPb.\n\n{coverage}\n\n'
            f'[📋 Состав](https://github.com/aktair07021998-rgb/war-thunder-squadron-stats/blob/main/%D0%A1%D0%BE%D1%81%D1%82%D0%B0%D0%B2%20%D0%BF%D0%BE%D0%BB%D0%BA%D0%B0.md) · [📱 Телефон]({url}) · [🖥️ ПК]({desktop}) · [📘 Инструкция](https://github.com/aktair07021998-rgb/war-thunder-squadron-stats/blob/main/%D0%98%D0%BD%D1%81%D1%82%D1%80%D1%83%D0%BA%D1%86%D0%B8%D1%8F.md) · [📝 Обновления](https://github.com/aktair07021998-rgb/war-thunder-squadron-stats/blob/main/%D0%98%D0%B7%D0%BC%D0%B5%D0%BD%D0%B5%D0%BD%D0%B8%D1%8F%20%D0%B8%20%D0%BE%D0%B1%D0%BD%D0%BE%D0%B2%D0%BB%D0%B5%D0%BD%D0%B8%D1%8F.md) · [📊 Итоги ↓](#itogi)\n\n{LEGEND}\n\n{table_section}\n<summary>👥 Таблица игроков</summary>\n\n{table}\n\n<a name="itogi"></a>\n\n[⬆️ К началу](#игроки)\n\n</details>\n\n{sections}\n')



RULES = """## Правила подсчёта

1. **Сыгранные бои** считаем отдельно для РБ и СБ. Из нового счётчика «Миссий завершено» вычитаем предыдущий. Если один из замеров пропущен или счётчик уменьшился, ставим прочерк.
2. **Планка в первой строке** — среднее число боёв СБ на игрока за предыдущий календарный месяц. В тестовой таблице берём среднее из предыдущей проверки. Одна планка действует для всех игроков текущего периода.
3. **У ника** ставим 🟢, если игрок достиг планки в СБ или превысил её, и 🔴, если сыграл меньше. Пока прошлое среднее или личный результат неизвестны, показываем ник без отметки.
4. **В среднем на игрока** показывает, сколько боёв сыграно между двумя замерами. Для РБ и СБ считаем среднее отдельно по игрокам с двумя сопоставимыми замерами в соответствующем режиме. Для значения **«всего»** складываем РБ и СБ каждого игрока с полными данными по обоим режимам и делим общую сумму на число таких игроков. Нулевые результаты входят в расчёт. Если данных для среднего нет, ставим прочерк. Планку следующего периода задаёт среднее СБ до округления.
5. **РБ за месяц** и **СБ за месяц** показывают по одному числу. Если РБ больше, красным выделяем только число РБ. Если СБ больше, зелёным выделяем только число СБ. При равенстве или неполных данных оба итога показываем обычным цветом.
6. """ + PRIZES + """

7. Сержанты освобождены от проверки на неактивность. У игроков других званий при 0 РБ и 0 СБ за полный месяц рядом с ником появляется ❗. Два таких месяца подряд дают отметку «❗❗ На рассмотрении». Один бой в любом из двух режимов обнуляет серию."""


def build(root=ROOT, publish=False):
    players, by_day, trials = load_history(root / SOURCE)
    if not publish and not (root / SQUAD_TABLE).is_file():
        return False
    months = sorted({month for history in players.values() for month in history})
    if not months:
        raise ValueError("История замеров пуста.")
    completed = months[1:]
    displayed = completed[-1] if completed else adjacent(months[0], 1)
    monthly_totals = {}
    outputs = {}
    for period in completed or [displayed]:
        start = adjacent(period, -1)
        headers, records = monthly_results(players, start, period)
        if period == displayed:
            individual = late_first_measurements(players, period)
            latest = max((day for key, history in players.items() if key not in individual
                          for day in history.get(period, {}).get("замеры", {})), default=None)
            count = sum(latest in history.get(period, {}).get("замеры", {}) for history in players.values()) if latest else 0
            config = root / INTERVALS
            intervals = {}
            if config.exists():
                raw = json.loads(config.read_text(encoding="utf-8"))
                intervals = {parse_day(day): spec for day, spec in raw.items()}
            notes = individual
            if latest in intervals:
                spec = intervals[latest]
                if count != spec["участников"]:
                    raise ValueError(f"Замер {latest} содержит {count} строк при ожидаемых {spec['участников']}.")
                headers, records, notes = interval_results(players, period, latest, spec, records, individual)
            # Вступление подтверждаем по составу War Thunder, а не по дате первого замера.
            source = root / JOINED
            joined = {nick.casefold(): parse_day(day) for nick, day in
                      json.loads(source.read_text(encoding="utf-8")).items()} if source.exists() else {}
            newcomers = {key for key, history in players.items()
                         if len(months) > 1 and period in history and min(history) == period}
            marks = {key: inactivity_badge(history, period) for key, history in players.items()}
            _, rich, _ = result_table(
                headers, records, monthly_totals.get(start, (0, 0)), link_profiles=True, inactivity=marks,
                newcomers=newcomers
            )
            starts = {}
            for record, row in zip(records, rich[1:-1]):
                nick = record[0]
                key = nick.casefold()
                if key in newcomers and key in joined:
                    row[0] = row[0].replace("🆕 ", f"🆕 с {joined[key]:%d.%m.%Y} ", 1)
                if key in notes and key not in individual:
                    starts[nick] = notes[key].strftime("%d.%m.%Y")
            links = sort_headers(headers, prefix=f"{SORT_DIR}/")
            table = markdown_table(headers, rich, linked_headers=links)
            date_label = latest.strftime("%d.%m") if latest else DASH
            coverage = f"{month_name(period).capitalize()} · Игроков: {count} · Замер {date_label}"
            sections = analytics_sections(records, rich, players, by_day, trials, count, monthly_totals.get(start, (0, 0)), intervals)
            if starts:
                # Передаём приложению фактические даты начала без второй подписи у ника.
                data = json.dumps(starts, ensure_ascii=False).replace("-", r"\u002d").replace("<", r"\u003c")
                sections += f"\n\n<!-- measurement-starts {data} -->"
            outputs[root / SQUAD_TABLE] = squad_report(table, coverage=coverage, sections=sections)
            outputs.update(sorted_reports(root, headers, records, rich, coverage, sections))
        else:
            monthly_totals[period] = sb_totals(records)
    for path, body in outputs.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(body, encoding="utf-8")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish", action="store_true", help="опубликовать таблицу после паузы")
    try:
        if not build(publish=parser.parse_args().publish):
            print("Публикация таблицы приостановлена.")
    except (ValueError, OSError) as error:
        raise SystemExit(str(error))
