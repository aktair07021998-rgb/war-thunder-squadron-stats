"""Сводка полка по боям между ежемесячными замерами."""

import argparse
import csv
import html
import io
import re
from datetime import date
from decimal import Decimal
from pathlib import Path
from urllib.parse import quote


ROOT = Path(__file__).resolve().parent
TITLE = "Таблица игроков"
TABLE = f"{TITLE}.csv"
SQUAD_TABLE = "Состав полка.md"
SORT_DIR = "Сортировка"
# Поля в том же порядке, что и месячные столбцы после ника.
SORT_FIELDS = ("звание", "рб-первый-замер", "сб-первый-замер", "рб-второй-замер",
               "сб-второй-замер", "рб-за-месяц", "сб-за-месяц")
RANK_ORDER = {"рядовой": 1, "сержант": 2, "офицер": 3, "заместитель": 4,
              "заместитель командира": 4, "командир": 5}
SQUAD_URL = "https://warthunder.com/ru/community/claninfo/The%20organized%20gang%20of%20beasts"
COMPETING_RANKS = {"Рядовой", "Сержант"}
TRIAL_TABLE = "Проверка таблицы.csv"
SOURCE = "История замеров.csv"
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


def mode_result(rb, sb, markdown):
    if rb is None or sb is None:
        return cell(sb)
    if rb == sb:
        return f"{sb} (поровну)"
    lead = "СБ" if sb > rb else "РБ"
    if markdown:
        color = "green" if sb > rb else "red"
        number = r"$\color{" + color + "}" + str(sb) + "$"
    else:
        mark = "🟩" if sb > rb else "🟥"
        number = f"{mark} {sb}"
    return f"{number} ({lead} +{abs(sb - rb)})"


def escape_nick(nick):
    return re.sub(r"[|\\\x60*_~@!\[\]()$]", lambda m: f"&#{ord(m[0])};", html.escape(nick))


def column_title(players, period, mode, fallback):
    if not period:
        return f"{fallback} {mode}"
    if isinstance(period, date):
        return f"{period:%d.%m.%Y} {mode}"
    dates = set()
    for history in players.values():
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
    headers.extend(f"{mode} за месяц" for mode in MODES)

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


def sb_totals(records):
    known_sb = [sb for _, _, _, sb in records if sb is not None]
    return sum(known_sb), len(known_sb)


def format_mean(total, count):
    if not count:
        return DASH
    return f"{Decimal(total) / count:.2f}".rstrip("0").rstrip(".").replace(".", ",")


def profile_link(nick):
    url = "https://warthunder.com/ru/community/userinfo/?nick=" + quote(nick, safe="")
    return f"[{escape_nick(nick)}]({url})"


def result_table(headers, records, threshold, link_profiles=False):
    previous_total, previous_count = threshold
    current = sb_totals(records)
    space = [""] * (len(headers) - 2)
    target_row = ["Планка СБ с прошлого замера", *space, format_mean(*threshold)]
    plain = [target_row]
    rich = [[f"**{value}**" if value and value != DASH else value for value in target_row]]
    for nick, snapshots, rb, sb in records:
        badge = ""
        if sb is not None and previous_count:
            # Сравнение с точным средним прошлого периода до округления для вывода.
            badge = "🟢 " if sb * previous_count >= previous_total else "🔴 "
        base = [*snapshots, cell(rb)]
        plain.append([badge + nick, *base, mode_result(rb, sb, False)])
        name = profile_link(nick) if link_profiles else escape_nick(nick)
        rich.append([badge + name, *(escape_nick(s) for s in base), mode_result(rb, sb, True)])
    next_row = ["Среднее СБ для следующего замера", *space, format_mean(*current)]
    plain.append(next_row)
    rich.append(next_row)
    return plain, rich, current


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

На телефоне проведите по таблице влево, чтобы увидеть столбцы справа.

- **Звание** ставит командира первым. За ним идут заместитель командира, офицеры, сержанты и рядовые. При повторном нажатии рядовые будут сверху.
- **Ник** и **СБ за месяц** включают одну сортировку — по числу симуляторных боёв за месяц. При порядке ↓ сверху игрок с наибольшим числом СБ. 🟢 у ника означает, что игрок достиг планки прошлого месяца или превысил её, 🔴 — сыграл меньше. Сам ник открывает профиль игрока.
- **РБ и СБ с датой или названием месяца** сортируют накопительные счётчики на момент замера. **РБ за месяц** и **СБ за месяц** сортируют прирост между двумя замерами. Стрелка ↓ означает «сначала больше», ↑ — «сначала меньше».
- При равенстве ники идут по алфавиту. Ноль участвует в сортировке, а прочерк всегда остаётся внизу списка игроков. Планка закреплена в первой строке, среднее за текущий месяц — в последней.

</details>"""


def sort_filename(field, descending):
    order = "убывание" if descending else "возрастание"
    return f"{field}-{order}.md"


def sort_headers(headers, prefix="", active=None, descending=True):
    links = []
    # Заголовок ника управляет той же сортировкой, что и итог СБ.
    for title, field in zip(["Ник", *headers[1:]], (SORT_FIELDS[-1], *SORT_FIELDS)):
        arrow = ""
        next_descending = True
        if field == active:
            arrow = " ↓" if descending else " ↑"
            next_descending = not descending
        target = sort_filename(field, next_descending)
        # Цельная надпись сохраняет область нажатия при узкой ширине столбца.
        label = (title + arrow).replace(" ", "\u00a0")
        links.append(f"[{label}](<{prefix}{target}#игроки>)")
    return links


def sorted_reports(root, headers, records, rows, coverage):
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
            reports[path] = squad_report(table, records, coverage, root_prefix="../")
    return reports


PRIZES = ("Призовые места определяем по числу СБ за месяц среди рядовых и сержантов. "
          "Первое место — 7 дней премиум-аккаунта, второе — 3 дня, третье — 1 день. "
          "Командир, заместитель и офицеры вне конкурса.")


def squad_report(table, records, coverage, root_prefix=""):
    eligible = [(nick, sb) for nick, snapshots, _, sb in records if snapshots[0] in COMPETING_RANKS]
    guide = SORT_HELP
    if root_prefix:
        guide += f"\n\n[Сбросить сортировку](<{root_prefix}{SQUAD_TABLE}#игроки>)"
    parts = [MARKER, "# Состав полка .3BEPb.",
             f"Игроков в таблице — {len(records)}. В призовом зачёте — {len(eligible)}. "
             f"[Состав на сайте War Thunder]({SQUAD_URL})",
             "РБ — реалистичные бои, СБ — симуляторные. В столбцах с датами указаны "
             "накопительные счётчики, в последних двух — число боёв между замерами.",
             coverage, "## Игроки", guide, table, "## Призовой зачёт по СБ", PRIZES]
    scores = sorted(((nick, sb) for nick, sb in eligible if sb is not None and sb > 0),
                    key=lambda item: (-item[1], item[0].casefold()))
    if scores:
        # На границе призовых мест показываем всех с равным результатом.
        cutoff = scores[:3][-1][1]
        leaders = [[profile_link(nick), str(sb)] for nick, sb in scores if sb >= cutoff]
        parts.append(markdown_table(["Игрок", "СБ за месяц"], leaders))
    elif any(sb is not None for _, sb in eligible):
        parts.append("У участников конкурса с двумя замерами за месяц пока 0 СБ.")
    else:
        parts.append("Зачёт появится, когда у участников будут два месячных замера СБ.")
    parts.append(f"[Правила подсчёта]({root_prefix}README.md#правила-подсчёта) · "
                 f"[Таблица в CSV](<{root_prefix}{TABLE}>) · [История замеров](<{root_prefix}{SOURCE}>)")
    return "\n\n".join(parts) + "\n"


RULES = """## Правила подсчёта

1. **Сыгранные бои** считаем отдельно для РБ и СБ. Из нового счётчика «Миссий завершено» вычитаем предыдущий. Если один из замеров пропущен или счётчик уменьшился, ставим прочерк.
2. **Планка в первой строке** — среднее число боёв СБ на игрока за предыдущий календарный месяц. В тестовой таблице берём среднее из предыдущей проверки. Одна планка действует для всех игроков текущего периода.
3. **У ника** ставим 🟢, если игрок достиг планки в СБ или превысил её, и 🔴, если сыграл меньше. Пока прошлое среднее или личный результат неизвестны, показываем ник без отметки.
4. **Среднее в последней строке** считаем по игрокам с двумя сопоставимыми замерами СБ. Делим сумму сыгранных ими боёв СБ за текущий период на число таких игроков, включая тех, у кого прирост равен нулю. Это планка следующего периода. При сравнении используем точное значение до округления.
5. **Цифра СБ** зелёная, если игрок сыграл больше в СБ, и красная, если больше в РБ. При равенстве цвет нейтральный. В скобках указан перевес в боях.
6. """ + PRIZES


def build(root=ROOT, publish=False):
    players, by_day, trials = load_history(root / SOURCE)
    if not publish and not (root / TABLE).is_file():
        return False
    months = sorted({month for history in players.values() for month in history})
    completed = months[1:]
    if completed:
        displayed = completed[-1]
    else:
        displayed = adjacent(months[0], 1) if months else None
    outputs = {}
    reports = root / "reports"
    monthly_totals = {}
    for period in completed or [displayed]:
        start = adjacent(period, -1) if period else None
        headers, records = monthly_results(players, start, period)
        plain, rich, current = result_table(headers, records, monthly_totals.get(start, (0, 0)), link_profiles=True)
        monthly_totals[period] = current
        _, count = current
        table = markdown_table(headers, rich)
        coverage = f"Игроков с двумя замерами СБ за текущий месяц — {count} из {len(records)}."
        if not count:
            coverage = "Пока ни у одного игрока нет двух сопоставимых замеров СБ за этот период."
        source_link = f"[История замеров](<{SOURCE}>)"
        if period in completed:
            parts = [MARKER, f"# {month_name(period)}", "[На главную](../README.md)", table, coverage, RULES]
            outputs[reports / f"{period}.md"] = "\n\n".join(parts) + "\n"
        if period == displayed:
            outputs[root / TABLE] = csv_text(headers, plain)
            links = sort_headers(headers, prefix=f"{SORT_DIR}/")
            table = markdown_table(headers, rich, linked_headers=links)
            outputs[root / SQUAD_TABLE] = squad_report(table, records, coverage)
            outputs.update(sorted_reports(root, headers, records, rich, coverage))
            parts = [MARKER, f"# {TITLE}", f"[Состав полка и призовой зачёт](<{SQUAD_TABLE}>)", SORT_HELP, table, coverage, RULES,
                     "Для следующего замера добавьте в историю одну строку на игрока и дату. "
                     "В профиле на сайте возьмите число «Законченные миссии» отдельно для РБ и СБ. "
                     "В игре это «Миссий завершено» в разделе «Случайные бои». "
                     "Звание можно указать при первом замере и при его изменении.",
                     f"[Таблица в CSV](<{TABLE}>) · {source_link}"]
            if trials:
                dates = sorted(trials)
                last = dates[-1]
                trial_threshold = (0, 0)
                previous_note = "Это первая проверка."
                if len(dates) > 1:
                    previous = dates[-2]
                    _, previous_records = trial_results(by_day, previous, trials[previous])
                    trial_threshold = sb_totals(previous_records)
                    previous_note = f"Предыдущая проверка — {previous:%d.%m.%Y}."
                trial_headers, trial_records = trial_results(by_day, last, trials[last])
                trial_plain, trial_rows, (_, trial_count) = result_table(trial_headers, trial_records, trial_threshold)
                outputs[root / TRIAL_TABLE] = csv_text(trial_headers, trial_plain)
                parts.extend(["## Проверка алгоритма", markdown_table(trial_headers, trial_rows),
                              f"{previous_note} Игроков с двумя замерами СБ в текущей проверке — "
                              f"{trial_count} из {len(trial_records)}. "
                              "Для пробы укажите дату предыдущего замера игрока в столбце «проверка_от» в истории. "
                              "Для основного замера оставьте этот столбец пустым.",
                              f"[Пробная таблица в CSV](<{TRIAL_TABLE}>)"])
            if completed:
                parts.extend(["## Отчёты по месяцам", "\n".join(
                    f"- [{month_name(m)}](reports/{m}.md)" for m in reversed(completed))])
            outputs[root / "README.md"] = "\n\n".join(parts) + "\n"
    for path, body in outputs.items():
        path.parent.mkdir(exist_ok=True)
        path.write_text(body, encoding="utf-8")
    if not trials:
        (root / TRIAL_TABLE).unlink(missing_ok=True)
    for path in reports.glob("????-??.md"):
        if path not in outputs and path.read_text(encoding="utf-8").startswith(MARKER + "\n"):
            path.unlink()
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--publish", action="store_true", help="опубликовать таблицу после паузы")
    try:
        if not build(publish=parser.parse_args().publish):
            print("Публикация таблицы приостановлена.")
    except (ValueError, OSError) as error:
        raise SystemExit(str(error))
