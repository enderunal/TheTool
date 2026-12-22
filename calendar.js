/** ISO weeks start Monday; the Thursday determines the year. Use UTC to avoid DST. */
function isoWeek(date) {
    const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
    return Math.ceil(((thursday - Date.UTC(thursday.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

/** Clamp the selected day before moving from e.g. January 31 to February. */
function inMonth(date, year, month) {
    const last = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, Math.min(date.getDate(), last));
}

function initializeCalendar() {
    const root = document.getElementById('calendar');
    const prev = document.getElementById('prev-month');
    const next = document.getElementById('next-month');
    const month = document.getElementById('month-select');
    const year = document.getElementById('year-select');
    const days = document.getElementById('calendar-days');
    const label = document.getElementById('selected-day');
    const fullDate = new Intl.DateTimeFormat('en', { dateStyle: 'full' });
    const monthName = new Intl.DateTimeFormat('en', { month: 'long' });
    let selected = new Date();
    for (let i = 0; i < 12; i++) month.add(new Option(monthName.format(new Date(2000, i, 1)), i));

    function show(date, focus = false) {
        if (!(date.getFullYear() >= 1900 && date.getFullYear() <= 2100)) return;
        selected = date;
        const y = date.getFullYear();
        const m = date.getMonth();
        year.value = y;
        month.value = m;
        prev.disabled = y === 1900 && m === 0;
        next.disabled = y === 2100 && m === 11;
        label.textContent = fullDate.format(date);
        document.getElementById('week-caption').textContent = `Week ${isoWeek(date)}`;
        const today = new Date().toDateString();
        const cursor = new Date(y, m, 1);
        cursor.setDate(1 - (cursor.getDay() + 6) % 7);
        const fragment = document.createDocumentFragment();
        for (let i = 0; i < 42; i++) {
            if (i % 7 === 0) {
                const week = document.createElement('span');
                week.className = 'week-number';
                week.textContent = isoWeek(cursor);
                fragment.append(week);
            }
            const cell = document.createElement('button');
            const chosen = cursor.toDateString() === date.toDateString();
            cell.className = 'day-cell';
            cell.classList.toggle('selected', chosen);
            cell.classList.toggle('other-month', cursor.getMonth() !== m);
            if (cursor.toDateString() === today) {
                cell.classList.add('today');
                cell.setAttribute('aria-current', 'date');
            }
            cell.disabled = cursor.getFullYear() < 1900 || cursor.getFullYear() > 2100;
            cell.tabIndex = chosen ? 0 : -1;
            cell.setAttribute('aria-label', fullDate.format(cursor));
            cell.setAttribute('aria-pressed', chosen);
            cell.dataset.time = cursor.getTime();
            cell.textContent = cursor.getDate();
            fragment.append(cell);
            cursor.setDate(cursor.getDate() + 1);
        }
        days.replaceChildren(fragment);
        if (focus) days.querySelector('.selected').focus();
    }

    const move = offset => show(inMonth(selected, selected.getFullYear(), selected.getMonth() + offset));
    prev.onclick = () => move(-1);
    next.onclick = () => move(1);
    document.getElementById('today').onclick = () => show(new Date());
    month.onchange = year.onchange = () => {
        if (!year.validity.valid) year.value = selected.getFullYear();
        show(inMonth(selected, year.valueAsNumber, Number(month.value)));
    };
    days.onclick = event => {
        if (event.target.dataset.time) show(new Date(Number(event.target.dataset.time)), true);
    };
    document.addEventListener('keydown', event => {
        if (!root.classList.contains('active') || event.defaultPrevented || event.ctrlKey || event.metaKey ||
            event.altKey || event.target.matches('input, select, [data-tab]')) return;
        const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
        if (event.key === 'Home') show(new Date(), true);
        else if (event.key === 'PageUp') move(-1);
        else if (event.key === 'PageDown') move(1);
        else if (offset) {
            const date = new Date(selected);
            date.setDate(date.getDate() + offset);
            show(date, true);
        } else return;
        event.preventDefault();
    });
    show(selected);
}

if (typeof module !== 'undefined') module.exports = { isoWeek, inMonth };
