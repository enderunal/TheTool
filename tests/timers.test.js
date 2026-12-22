const test = require('node:test');
const assert = require('node:assert/strict');
const { secondsLeft } = require('../timer');
const { advancePhase, phaseDuration, dailyStats } = require('../pomodoro');

test('reopening or pausing does not add another interval of elapsed time', () => {
    const state = { isRunning: true, startTime: 1000, timeRemaining: 45 };
    assert.equal(secondsLeft(state, 60, 16750), 44.25);
    assert.equal(secondsLeft(state, 60, 61005), 0);
    state.isRunning = false;
    state.timeRemaining = 44.25;
    assert.equal(secondsLeft(state, 60, 61005), 44.25);
});

function session() {
    return {
        currentPhase: 'focus', sessionCount: 3, totalStats: dailyStats(),
        settings: { focusTime: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4, autoAdvance: true }
    };
}

test('every fourth completed focus earns a long break; breaks do not inflate totals', () => {
    const state = session();
    assert.equal(phaseDuration(state), 1500);
    advancePhase(state, Date.now());
    assert.equal(state.currentPhase, 'longBreak');
    assert.equal(state.timeRemaining, 900);
    assert.equal(state.isRunning, true);
    advancePhase(state, Date.now());
    assert.equal(state.currentPhase, 'focus');
    assert.equal(state.totalStats.totalFocusMinutes, 25);
    assert.equal(state.totalStats.completedPomodoros, 1);
    assert.equal(state.sessionCount, 4);
});

test('skipping is not a completion and disabled auto-advance stays paused', () => {
    const state = session();
    advancePhase(state);
    assert.equal(state.totalStats.completedPomodoros, 0);
    assert.equal(state.timeRemaining, 300);
    assert.equal(state.isRunning, false);
    state.settings.autoAdvance = false;
    advancePhase(state, Date.now());
    assert.equal(state.isRunning, false);
});

test('stats belong to the completion day even when restored later', () => {
    const state = session();
    advancePhase(state, new Date(2024, 0, 31, 23, 55).getTime());
    assert.equal(state.totalStats.completedPomodoros, 1);
    assert.equal(dailyStats(state.totalStats, new Date(2024, 1, 1).getTime()).completedPomodoros, 0);
});
