/** Shared between the popup and worker; persisted times are in seconds. */
function phaseDuration({ currentPhase, settings }) {
    return settings[currentPhase === 'focus' ? 'focusTime' : currentPhase] * 60;
}

function dailyStats(stats, timestamp = Date.now()) {
    const date = new Date(timestamp).toDateString();
    return stats?.date === date ? stats : { date, completedPomodoros: 0, totalFocusMinutes: 0 };
}

/** Only an elapsed focus phase counts toward today's totals, never Skip. */
function advancePhase(state, completedAt) {
    if (state.currentPhase === 'focus') {
        if (completedAt) {
            state.totalStats = dailyStats(state.totalStats, completedAt);
            state.totalStats.totalFocusMinutes += state.settings.focusTime;
            state.totalStats.completedPomodoros++;
            state.sessionCount++;
        }
        const longBreak = state.sessionCount && state.sessionCount % state.settings.longBreakInterval === 0;
        state.currentPhase = longBreak ? 'longBreak' : 'shortBreak';
    } else {
        state.currentPhase = 'focus';
    }
    state.timeRemaining = phaseDuration(state);
    state.isRunning = !!completedAt && state.settings.autoAdvance;
    state.isPaused = false;
    state.startTime = Date.now();
}

function initializePomodoro(saved) {
    const state = { currentPhase: 'focus', sessionCount: 0, isRunning: false, ...saved };
    state.settings = {
        focusTime: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4,
        autoAdvance: true, soundEnabled: true, ...saved?.settings
    };
    state.timeRemaining ||= phaseDuration(state);
    const names = { focus: 'Focus time', shortBreak: 'Short break', longBreak: 'Long break' };
    const byId = id => document.getElementById(id);
    const save = bindClock('pomodoro', state, () => phaseDuration(state), seconds => {
        state.totalStats = dailyStats(state.totalStats);
        byId('pomodoro-phase').textContent = names[state.currentPhase];
        byId('pomodoro-session').textContent = `Session ${state.sessionCount + 1}`;
        byId('pomodoro-minutes').textContent = String(Math.floor(seconds / 60)).padStart(2, '0');
        byId('pomodoro-seconds').textContent = String(seconds % 60).padStart(2, '0');
        byId('today-focus').textContent = `${state.totalStats.totalFocusMinutes} min`;
        byId('completed-pomodoros').textContent = state.totalStats.completedPomodoros;
    }, byId('mute-toggle'));
    byId('pomodoro-skip').onclick = () => {
        advancePhase(state);
        save();
    };
    byId('pomodoro-reset').onclick = () => {
        Object.assign(state, { isRunning: false, isPaused: false, currentPhase: 'focus', sessionCount: 0 });
        state.timeRemaining = phaseDuration(state);
        save();
    };
    const dialog = byId('pomodoro-settings-dialog');
    const fields = {
        focusTime: byId('focus-time-setting'),
        shortBreak: byId('short-break-setting'),
        longBreak: byId('long-break-setting'),
        longBreakInterval: byId('long-break-interval-setting')
    };
    const auto = byId('auto-advance-setting');
    byId('pomodoro-settings-btn').onclick = () => {
        for (const [key, input] of Object.entries(fields)) input.value = state.settings[key];
        auto.checked = state.settings.autoAdvance;
        dialog.returnValue = '';
        dialog.showModal();
    };
    dialog.onclose = () => {
        if (dialog.returnValue !== 'apply') return;
        const oldDuration = phaseDuration(state);
        for (const [key, input] of Object.entries(fields)) state.settings[key] = input.valueAsNumber;
        state.settings.autoAdvance = auto.checked;
        if (phaseDuration(state) !== oldDuration) {
            state.timeRemaining = phaseDuration(state);
            state.startTime = Date.now();
        }
        save();
    };
}

if (typeof module !== 'undefined') module.exports = { advancePhase, phaseDuration, dailyStats };
