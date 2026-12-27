/** The popup observes local storage directly. Reading preferences never writes them back. */
async function initializeOptions() {
    const tabs = [...document.querySelectorAll('.nav-tab')];
    const palette = ['Classic', 'Sapphire', 'Emerald', 'Amethyst', 'Ruby', 'Copper', 'Gold', 'Steel', 'Platinum', 'Midnight', 'Obsidian'];
    const template = document.getElementById('theme-tile');
    for (const mode of ['light', 'dark']) {
        const group = document.getElementById(`${mode}-themes`);
        for (const name of palette) {
            const theme = name.toLowerCase() + (mode === 'dark' ? '-dark' : '');
            const card = template.content.firstElementChild.cloneNode(true);
            card.setAttribute('aria-label', `${name} ${mode}`);
            card.dataset.theme = theme;
            card.querySelector('.theme-preview').dataset.theme = theme;
            card.querySelector('.theme-name').textContent = name;
            group.append(card);
        }
    }
    const cards = [...document.querySelectorAll('.theme-card')];
    const storage = chrome.storage.local;
    document.getElementById('app-version').textContent = chrome.runtime.getManifest().version;
    const saved = await storage.get(['currentTheme', 'theme', 'activeOptionsTab', 'hideDeveloperApps']);
    const recommendations = document.getElementById('more-apps');
    const showApps = document.getElementById('show-apps');
    const hideApps = document.getElementById('hide-apps');

    function displayRecommendations(hidden) {
        recommendations.hidden = hidden;
        showApps.hidden = !hidden;
    }

    async function setRecommendationsHidden(hidden) {
        await storage.set({ hideDeveloperApps: hidden });
        displayRecommendations(hidden);
        (hidden ? showApps : recommendations.querySelector('a')).focus();
    }
    hideApps.onclick = () => setRecommendationsHidden(true);
    showApps.onclick = () => setRecommendationsHidden(false);

    function showTab(tab) {
        for (const button of tabs) {
            const selected = button === tab;
            button.classList.toggle('active', selected);
            button.setAttribute('aria-selected', selected);
            button.tabIndex = selected ? 0 : -1;
            document.getElementById(button.getAttribute('aria-controls')).classList.toggle('active', selected);
        }
    }
    function showTheme(theme) {
        if (!cards.some(card => card.dataset.theme === theme)) theme = 'classic';
        document.body.dataset.theme = theme;
        for (const card of cards) {
            const selected = card.dataset.theme === theme;
            card.classList.toggle('selected', selected);
            card.setAttribute('aria-pressed', selected);
            if (selected) document.getElementById('chosen-theme').textContent = card.getAttribute('aria-label');
        }
    }

    const requestedApps = location.hash === '#more-apps';
    const initialTab = requestedApps ? 'about' : saved.activeOptionsTab;
    showTab(tabs.find(tab => tab.dataset.tab === initialTab) || tabs[0]);
    showTheme(saved.currentTheme || saved.theme || 'classic');
    displayRecommendations(!!saved.hideDeveloperApps);
    if (requestedApps && !recommendations.hidden) {
        recommendations.scrollIntoView({ block: 'nearest' });
        document.getElementById('more-apps-title').focus({ preventScroll: true });
    }
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.hideDeveloperApps) {
            displayRecommendations(!!changes.hideDeveloperApps.newValue);
        }
        if (area === 'local' && changes.currentTheme && changes.currentTheme.newValue !== document.body.dataset.theme) {
            showTheme(changes.currentTheme.newValue);
        }
    });
    tabs.forEach((tab, i) => {
        tab.onclick = () => {
            if (location.hash) history.replaceState(null, '', location.pathname);
            showTab(tab);
            storage.set({ activeOptionsTab: tab.dataset.tab });
        };
        tab.onkeydown = event => {
            if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            const direction = event.key === 'ArrowLeft' ? -1 : 1;
            const next = tabs[(i + direction + tabs.length) % tabs.length];
            next.click();
            next.focus();
        };
    });
    cards.forEach(card => {
        card.onclick = () => {
            const { theme } = card.dataset;
            showTheme(theme);
            storage.set({ theme, currentTheme: theme });
        };
    });

    const links = {
        'privacy-policy': chrome.runtime.getURL('privacy.html'),
        license: chrome.runtime.getURL('license.html'),
        'report-issue': 'https://github.com/enderunal/TheTool/issues'
    };
    for (const [id, url] of Object.entries(links)) {
        document.getElementById(id).onclick = () => chrome.tabs.create({ url });
    }
}

initializeOptions();
