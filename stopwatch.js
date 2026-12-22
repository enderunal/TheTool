/** Keep the existing epoch startTime on disk. Use a monotonic clock between opens. */
async function initializeStopwatch() {
    const root = document.getElementById('stopwatch');
    const elapsed = document.getElementById('elapsed');
    const milliseconds = document.getElementById('milliseconds');
    const toggle = document.getElementById('startStop');
    const lap = document.getElementById('lap');
    const reset = document.getElementById('reset');
    const clear = document.getElementById('clearLaps');
    const copy = document.getElementById('copy-laps');
    const copyLabel = copy.lastChild;
    const list = document.getElementById('lapList');
    const storage = globalThis.chrome?.storage?.local;
    const { stopwatchState: state = {} } = await storage?.get('stopwatchState') ?? {};
    let running = !!state.isRunning;
    let startTime = state.startTime || Date.now();
    let total = running ? Math.max(0, Date.now() - startTime) : state.elapsedTime || 0;
    let origin = performance.now() - total;
    let laps = state.laps || [];
    let newRun = state.newRun ?? (total === 0);
    let frame;
    let feedback;

    const pad = value => String(Math.floor(value)).padStart(2, '0');
    const clock = ms => `${pad(ms / 3600000)}:${pad(ms / 60000 % 60)}:${pad(ms / 1000 % 60)}`;
    const fraction = ms => `.${String(Math.floor(ms % 1000)).padStart(3, '0')}`;
    const format = ms => clock(ms) + fraction(ms);
    const current = () => running ? Math.floor(performance.now() - origin) : total;
    const delta = (item, index) => {
        const previous = laps[index - 1]?.time || 0;
        return item.newRun || previous > item.time ? item.time : item.time - previous;
    };

    function draw() {
        if (document.hidden || !root.classList.contains('active')) return;
        const time = current();
        const seconds = clock(time);
        if (elapsed.textContent !== seconds) elapsed.textContent = seconds;
        milliseconds.textContent = fraction(time);
        if (running) frame = requestAnimationFrame(draw);
    }

    function refresh() {
        cancelAnimationFrame(frame);
        toggle.querySelector('span').textContent = running ? 'Stop' : total ? 'Resume' : 'Start';
        toggle.querySelector('use').setAttribute('href', running ? '#pause' : '#play');
        root.classList.toggle('running', running);
        document.getElementById('tab-stopwatch').classList.toggle('running', running);
        document.getElementById('watch-status').textContent = running ? 'Running' : total ? 'Stopped' : 'Ready';
        document.getElementById('lap-count').textContent = laps.length;
        lap.disabled = !running;
        clear.disabled = copy.disabled = !laps.length;
        draw();
    }

    function save() {
        refresh();
        storage?.set({ stopwatchRunning: running, stopwatchState: { startTime, isRunning: running, elapsedTime: current(), laps, newRun } });
    }

    function renderLap(item, index) {
        const row = document.createElement('li');
        const label = document.createElement('span');
        const split = document.createElement('small');
        label.textContent = `Lap ${item.number}`;
        split.textContent = `+${format(delta(item, index))}`;
        row.append(label, split, format(item.time));
        list.prepend(row);
    }

    toggle.onclick = () => {
        total = current();
        if (!running) {
            startTime = Date.now() - total;
            origin = performance.now() - total;
        }
        running = !running;
        save();
    };
    lap.onclick = () => {
        const item = { number: laps.length + 1, time: current(), newRun };
        newRun = false;
        laps.push(item);
        renderLap(item, laps.length - 1);
        list.scrollTop = 0;
        save();
    };
    clear.onclick = () => {
        laps = [];
        list.replaceChildren();
        save();
    };
    reset.onclick = () => {
        running = false;
        total = 0;
        newRun = true;
        save();
    };
    copy.onclick = async () => {
        const rows = laps.map((item, i) => `${item.number}\t${format(delta(item, i))}\t${format(item.time)}`);
        try {
            await navigator.clipboard.writeText(['Lap\tSplit\tElapsed', ...rows].join('\n'));
            copyLabel.textContent = 'Copied';
        } catch {
            copyLabel.textContent = 'Copy failed';
        }
        clearTimeout(feedback);
        feedback = setTimeout(() => { copyLabel.textContent = 'Copy laps'; }, 1400);
    };
    document.addEventListener('keydown', event => {
        if (!root.classList.contains('active') || event.defaultPrevented || event.repeat ||
            event.altKey || event.ctrlKey || event.metaKey || event.target.closest('dialog')) return;
        const key = event.key.toLowerCase();
        if ((key === ' ' || key === 'enter') && event.target.matches('button:focus-visible')) return;
        const action = { ' ': toggle, enter: toggle, r: reset, l: lap, c: clear }[key];
        if (action) {
            event.preventDefault();
            action.click();
        }
    });
    document.addEventListener('toolchange', refresh);
    document.addEventListener('visibilitychange', refresh);
    laps.forEach(renderLap);
    refresh();
}
