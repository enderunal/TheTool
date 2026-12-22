/** Both clocks use epoch deadlines, so throttled frames never extend a session. */
function secondsLeft(state, duration, now = Date.now()) {
    if (!state.isRunning) return state.timeRemaining;
    return Math.max(0, (state.startTime + duration * 1000 - now) / 1000);
}

/** Use one short-lived oscillator, only when a popup is open. */
function playCue(frequency) {
    const context = new AudioContext();
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.connect(volume).connect(context.destination);
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.25, context.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.8);
    tone.onended = () => context.close();
    tone.start();
    tone.stop(context.currentTime + 0.8);
}

/**
 * Render only the visible clock. Chrome wakes the worker on completion, and
 * an open popup can also signal a short countdown before Chrome's alarm floor.
 */
function bindClock(name, state, duration, render, muteButton) {
    const key = `${name}State`;
    const root = document.getElementById(name);
    const start = document.getElementById(`${name}-start`);
    const pause = document.getElementById(`${name}-pause`);
    const progress = document.getElementById(`${name}-progress`);
    const startLabel = start.querySelector('span');
    const tab = document.getElementById(`tab-${name}`);
    const phaseArc = document.getElementById('phase-arc');
    const status = document.getElementById('timer-status');
    const pomodoro = name === 'pomodoro';
    const muted = () => pomodoro ? !state.settings.soundEnabled : !!state.isMuted;
    let timeout;

    function refresh() {
        clearTimeout(timeout);
        const remaining = secondsLeft(state, duration());
        const visible = root.classList.contains('active') && !document.hidden;
        tab.classList.toggle('running', state.isRunning);
        if (visible) {
            render(Math.ceil(remaining));
            progress.value = duration() ? remaining / duration() : 0;
            root.classList.toggle('running', state.isRunning);
            if (pomodoro) {
                phaseArc.setAttribute('stroke-dasharray', `${progress.value} 1`);
            } else {
                status.textContent = state.isRunning ? 'Counting down' : state.isPaused ? 'Paused' :
                    !duration() ? 'Set a duration' : remaining ? 'Ready' : 'Time’s up';
            }
            start.disabled = state.isRunning || !remaining;
            startLabel.textContent = remaining && remaining < duration() ? 'Resume' : 'Start';
            pause.disabled = !state.isRunning;
            muteButton.setAttribute('aria-pressed', muted());
            muteButton.title = muted() ? 'Unmute alerts' : 'Mute alerts';
            muteButton.setAttribute('aria-label', muteButton.title);
        }
        if (!state.isRunning) return;
        if (!remaining) {
            chrome.runtime.sendMessage({ type: 'clockDue', name });
            return;
        }
        const ms = Math.ceil(remaining * 1000);
        timeout = setTimeout(refresh, visible ? (ms % 1000 || 1000) : ms);
    }

    function save() {
        chrome.storage.local.set({ [key]: state });
        if (state.isRunning) chrome.alarms.create(name, { when: state.startTime + duration() * 1000 });
        else chrome.alarms.clear(name);
        refresh();
    }

    start.onclick = () => {
        if (!state.timeRemaining || state.isRunning) return;
        state.startTime = Date.now() - Math.round((duration() - state.timeRemaining) * 1000);
        state.isRunning = true;
        state.isPaused = false;
        save();
    };
    pause.onclick = () => {
        state.timeRemaining = secondsLeft(state, duration());
        if (!state.timeRemaining) return refresh();
        state.isRunning = false;
        state.isPaused = true;
        save();
    };
    muteButton.onclick = () => {
        if (pomodoro) state.settings.soundEnabled = !state.settings.soundEnabled;
        else state.isMuted = !state.isMuted;
        save();
    };
    chrome.storage.onChanged.addListener((changes, area) => {
        const next = changes[key]?.newValue;
        if (area !== 'local' || !next || !next.completedAt || next.completedAt === state.completedAt) return;
        Object.assign(state, next);
        refresh();
        if (!muted()) playCue(pomodoro ? 600 : 800);
    });
    document.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.repeat || event.altKey || event.metaKey || event.ctrlKey ||
            !root.classList.contains('active') || event.target.closest('input, textarea, select, dialog')) return;
        if (event.key === ' ' || event.key === 'Enter') {
            if (event.target.matches('button:focus-visible')) return;
            event.preventDefault();
            (state.isRunning ? pause : start).click();
        }
        if (event.key.toLowerCase() === 'r') document.getElementById(`${name}-reset`).click();
        if (pomodoro && event.key.toLowerCase() === 's') document.getElementById('pomodoro-skip').click();
    });
    document.addEventListener('toolchange', refresh);
    document.addEventListener('visibilitychange', refresh);
    refresh();
    return save;
}

function initializeTimer(saved) {
    const state = { totalTime: 0, timeRemaining: 0, isRunning: false, ...saved };
    const units = ['hours', 'minutes', 'seconds'];
    const inputs = units.map(unit => document.getElementById(`input-${unit}`));
    const digits = units.map(unit => document.getElementById(`timer-${unit}`));
    const presets = document.querySelectorAll('.preset-btn');
    const split = seconds => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    const save = bindClock('timer', state, () => state.totalTime, remaining => {
        split(remaining).forEach((value, i) => { digits[i].textContent = String(value).padStart(2, '0'); });
    }, document.getElementById('timer-mute'));

    function syncInputs() {
        split(state.totalTime).forEach((value, i) => { inputs[i].value = value; });
        presets.forEach(btn => btn.setAttribute('aria-pressed', Number(btn.dataset.time) === state.totalTime));
    }
    function set(seconds) {
        Object.assign(state, { totalTime: seconds, timeRemaining: seconds, isRunning: false, isPaused: false });
        syncInputs();
        save();
    }
    function apply() {
        if (!inputs.every(input => input.reportValidity())) return;
        const [h, m, s] = inputs.map(input => Number(input.value));
        set(h * 3600 + m * 60 + s);
    }
    inputs.forEach(input => {
        input.onchange = apply;
        input.onkeydown = event => {
            if (event.key === 'Enter') apply();
        };
    });
    presets.forEach(button => { button.onclick = () => set(Number(button.dataset.time)); });
    document.getElementById('setTimer').onclick = apply;
    document.getElementById('timer-reset').onclick = () => set(state.totalTime);
    syncInputs();
}

if (typeof module !== 'undefined') module.exports = { secondsLeft };
