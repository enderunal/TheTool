importScripts('pomodoro.js');

/** MV3 alarms survive the popup. Only the worker commits a completed phase. */
const pending = new Map();
const clockNames = ['timer', 'pomodoro'];

function reconcileClock(name) {
    if (!clockNames.includes(name)) return;
    if (!pending.has(name)) {
        pending.set(name, updateClock(name).finally(() => pending.delete(name)));
    }
    return pending.get(name);
}

async function updateClock(name) {
    const key = `${name}State`;
    const state = (await chrome.storage.local.get(key))[key];
    if (!state?.isRunning) return;
    const pomodoro = name === 'pomodoro';
    const phase = state.currentPhase;
    const settings = state.settings;
    const seconds = pomodoro ? phaseDuration(state) : state.totalTime;
    const deadline = state.startTime + seconds * 1000;
    if (!Number.isFinite(deadline)) return;
    if (deadline > Date.now()) {
        await chrome.alarms.create(name, { when: deadline });
        return;
    }

    state.timeRemaining = 0;
    state.isRunning = false;
    state.completedAt = deadline;
    if (pomodoro) {
        advancePhase(state, deadline);
        if (state.isRunning) {
            await chrome.alarms.create(name, { when: state.startTime + state.timeRemaining * 1000 });
        }
    }
    await chrome.storage.local.set({ [key]: state });
    if (pomodoro ? !settings.soundEnabled : state.isMuted) return;
    const messages = {
        focus: 'Focus session complete. Time for a break.',
        shortBreak: 'Short break complete. Ready to focus?',
        longBreak: 'Long break complete. Ready to focus?'
    };
    await chrome.notifications.create(`${name}-complete`, {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: pomodoro ? 'Pomodoro' : 'Timer finished',
        message: messages[phase] || 'Your countdown has reached zero.'
    });
}

chrome.alarms.onAlarm.addListener(alarm => reconcileClock(alarm.name));
chrome.runtime.onStartup.addListener(() => clockNames.forEach(reconcileClock));
chrome.runtime.onInstalled.addListener(() => {
    clockNames.forEach(reconcileClock);
    chrome.contextMenus.create({ id: 'openOptions', title: 'Open TheTool Settings', contexts: ['action'] });
});
chrome.contextMenus.onClicked.addListener(info => {
    if (info.menuItemId === 'openOptions') chrome.runtime.openOptionsPage();
});

/** Keep opening the list even if Chrome dismisses the popup when focus changes. */
async function openTabList({ urls, incognito, currentWindow, targetWindowId }) {
    if (!Array.isArray(urls) || !urls.length ||
        !urls.every(url => typeof url === 'string' && /^(https?|chrome|chrome-extension|file):\/\//i.test(url))) {
        return { success: false, message: 'Check the URLs in the list.' };
    }
    if (incognito && !(await chrome.extension.isAllowedIncognitoAccess())) {
        return { success: false, message: 'Enable “Allow in Incognito” in TheTool’s Chrome extension settings.' };
    }
    let opened = 0;
    if (!currentWindow) {
        // Use the first URL directly: no stray blank tab or duplicated single URL.
        const win = await chrome.windows.create({ incognito, url: urls[0] });
        targetWindowId = win.id;
        opened++;
    }
    // Sequential creation preserves list order without artificial delays.
    for (const url of urls.slice(opened)) {
        try {
            await chrome.tabs.create({ windowId: targetWindowId, url, active: false });
            opened++;
        } catch {
            // Chrome may reject a particular internal URL. Continue the list.
        }
    }
    return { success: opened === urls.length, message: `Opened ${opened} of ${urls.length} tabs.` };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type === 'openTabsFromList') {
        openTabList(message).then(respond, () => respond({ success: false, message: 'Chrome could not open this window.' }));
        return true;
    }
    if (message.type === 'clockDue' && clockNames.includes(message.name)) {
        reconcileClock(message.name).then(() => respond(true), () => respond(false));
        return true;
    }
});
