/** Elapsed time, not calendar boundaries: a day is exactly 24 hours. */
function formatDuration(seconds) {
    const parts = [
        [Math.floor(seconds / 86400), 'day'],
        [Math.floor(seconds / 3600) % 24, 'hour'],
        [Math.floor(seconds / 60) % 60, 'minute'],
        [seconds % 60, 'second']
    ];
    return parts.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}${n === 1 ? '' : 's'}`).join(', ') || '0 seconds';
}

function initializeDateMath() {
    const difference = document.getElementById('difference-mode');
    const offset = document.getElementById('add-subtract-mode');
    const from = document.getElementById('from-datetime');
    const to = document.getElementById('to-datetime');
    const base = document.getElementById('base-datetime');
    const result = document.getElementById('calculation-result');
    const displayDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
    const now = Date.now();
    function localInput(ms) {
        return new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    base.value = from.value = localInput(now);
    to.value = localInput(now + 3600000);

    function display(title, text) {
        const heading = document.createElement('strong');
        const detail = document.createElement('span');
        heading.textContent = title;
        detail.textContent = text;
        result.replaceChildren(heading, detail);
    }

    function calculate(form) {
        result.replaceChildren();
        if (!form.checkValidity()) return;
        if (form === difference) {
            const delta = Date.parse(to.value) - Date.parse(from.value);
            if (!Number.isFinite(delta)) return display('Invalid date', 'Check the date range.');
            const seconds = Math.abs(delta) / 1000;
            const days = seconds / 86400;
            const totals = [
                [days / 365.25, 'year', true], [days / 30.44, 'month', true],
                [days / 7, 'week'], [days, 'day'], [seconds / 3600, 'hour'],
                [seconds / 60, 'minute'], [seconds, 'second']
            ].filter(([n]) => n >= 1).map(([n, unit, approximate]) => {
                const value = n.toLocaleString(undefined, { maximumFractionDigits: 2 });
                return `${approximate ? '≈ ' : ''}${value} ${unit}${n === 1 ? '' : 's'}`;
            });
            display(formatDuration(seconds) + (delta < 0 ? ' earlier' : ''),
                totals.join('  ·  ') || 'The dates are the same.');
        } else {
            const [days, hours, minutes, seconds] = [...form.querySelectorAll('input[type="number"]')]
                .map(input => Number(input.value));
            const duration = ((days * 24 + hours) * 60 + minutes) * 60 + seconds;
            const add = document.getElementById('operation').value === 'add';
            const date = new Date(Date.parse(base.value) + (add ? 1 : -1) * duration * 1000);
            if (!Number.isFinite(date.getTime())) return display('Date out of range', 'Use a shorter duration.');
            display(displayDate.format(date), duration
                ? `${formatDuration(duration)} ${add ? 'after' : 'before'} the start time.`
                : 'Enter a duration to move the start time.');
        }
    }

    const buttons = document.querySelectorAll('#datetime-calc .modes button');
    document.getElementById('swap-dates').onclick = () => {
        [from.value, to.value] = [to.value, from.value];
        calculate(difference);
    };
    const forms = [difference, offset];
    forms.forEach((form, i) => {
        buttons[i].onclick = () => {
            forms.forEach((other, index) => {
                other.hidden = other !== form;
                buttons[index].setAttribute('aria-pressed', other === form);
            });
            calculate(form);
        };
        form.oninput = () => calculate(form);
        form.onsubmit = event => {
            event.preventDefault();
            calculate(form);
        };
    });
    calculate(difference);
}

if (typeof module !== 'undefined') module.exports = { formatDuration };
