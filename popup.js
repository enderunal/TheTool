/** The popup and the detached editor share one shell and the same saved data. */
(() => {
    const storage = globalThis.chrome?.storage;
    const expanded = new URLSearchParams(location.search).has('note');
    const keys = ['currentTheme', 'theme', 'activeTab'];
    if (!expanded) keys.push('timerState', 'pomodoroState', 'stopwatchRunning', 'hideDeveloperApps');
    const preferences = storage?.local.get(keys);
    const tabs = [...document.querySelectorAll('[data-tab]')];
    const initialized = new Set();
    let active;

    document.body.classList.toggle('expanded', expanded);
    for (const [index, tab] of tabs.entries()) {
        tab.id = `tab-${tab.dataset.tab}`;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', tab.dataset.tab);
        tab.setAttribute('aria-selected', 'false');
        tab.setAttribute('aria-keyshortcuts', `Alt+${index + 1}`);
        tab.title = `${tab.textContent.trim()} (Alt+${index + 1})`;
        tab.tabIndex = -1;
        const panel = document.getElementById(tab.dataset.tab);
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tab.id);
        tab.addEventListener('click', () => activate(tab, true));
    }

    /** Initialize expensive tool views once, only when first requested. */
    function activate(tab, persist = false) {
        if (active === tab) return;
        if (active) {
            active.classList.remove('active');
            active.setAttribute('aria-selected', 'false');
            active.tabIndex = -1;
            document.getElementById(active.dataset.tab).classList.remove('active');
        }
        active = tab;
        const id = tab.dataset.tab;
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        tab.tabIndex = 0;
        document.getElementById(id).classList.add('active');
        if (!initialized.has(id)) {
            if (id === 'calculator') new Calculator();
            if (id === 'stopwatch') initializeStopwatch();
            if (id === 'calendar') initializeCalendar();
            if (id === 'notes') initializeNotes();
            if (id === 'tab-copy') initializeTabCopy();
            if (id === 'datetime-calc') initializeDateMath();
            initialized.add(id);
        }
        document.dispatchEvent(new CustomEvent('toolchange', { detail: id }));
        if (persist && !expanded) storage?.local.set({ activeTab: id });
    }

    document.addEventListener('keydown', event => {
        if (expanded || event.defaultPrevented || event.metaKey || event.ctrlKey ||
            event.isComposing || document.querySelector('dialog[open]')) return;
        let tab;
        if (event.altKey) {
            const number = /^Digit([1-8])$/.exec(event.code)?.[1] ?? event.key;
            tab = tabs[Number(number) - 1];
        } else if (event.target.matches('[data-tab]')) {
            const direction = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
            if (direction) tab = tabs[(tabs.indexOf(active) + direction + tabs.length) % tabs.length];
            if (event.key === 'Home') tab = tabs[0];
            if (event.key === 'End') tab = tabs.at(-1);
        }
        if (!tab) return;
        event.preventDefault();
        activate(tab, true);
        if (event.altKey) document.activeElement.blur();
        else tab.focus();
    });

    document.getElementById('options-button').addEventListener('click', () => {
        if (globalThis.chrome?.runtime?.openOptionsPage) chrome.runtime.openOptionsPage();
        else location.href = 'options.html';
    });

    const moreApps = document.getElementById('more-apps-button');
    moreApps.onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('options.html#more-apps') });

    const appearance = document.getElementById('appearance');
    function applyTheme(theme) {
        document.body.dataset.theme = theme;
        const dark = theme.endsWith('-dark');
        appearance.setAttribute('aria-pressed', dark);
        appearance.title = dark ? 'Use light mode' : 'Use dark mode';
    }
    appearance.addEventListener('click', () => {
        const current = document.body.dataset.theme || 'classic';
        const theme = current.endsWith('-dark') ? current.slice(0, -5) : `${current}-dark`;
        applyTheme(theme);
        storage?.local.set({ currentTheme: theme, theme });
    });
    storage?.onChanged.addListener((changes, area) => {
        if (!expanded && area === 'local' && changes.hideDeveloperApps) {
            moreApps.hidden = !!changes.hideDeveloperApps.newValue;
        }
        if (area === 'local' && (changes.currentTheme || changes.theme)) {
            applyTheme(changes.currentTheme?.newValue || changes.theme?.newValue || 'classic');
        }
    });

    document.addEventListener('DOMContentLoaded', async () => {
        const saved = await preferences?.catch(() => ({})) ?? {};
        applyTheme(saved.currentTheme || saved.theme || 'classic');
        if (!expanded && storage) {
            moreApps.hidden = !!saved.hideDeveloperApps;
            document.getElementById('tab-stopwatch').classList.toggle('running', !!saved.stopwatchRunning);
            initializeTimer(saved.timerState);
            initializePomodoro(saved.pomodoroState);
        }
        const initial = expanded ? 'notes' : saved.activeTab;
        if (!active) activate(tabs.find(tab => tab.dataset.tab === initial) || tabs[0]);
    });
})();
