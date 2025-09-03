/**
 * Background service worker for TheTool
 * Handles theme changes and extension lifecycle
 */

// Handle extension installation and updates
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('TheTool installed');

        // Set default theme
        chrome.storage.local.set({
            currentTheme: 'classic',
            theme: 'classic'
        });
    } else if (details.reason === 'update') {
        console.log('TheTool updated to version', chrome.runtime.getManifest().version);
    }
});

// Handle messages from options page and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
        case 'themeChanged':
            // Broadcast theme change to all extension pages
            broadcastThemeChange(message.theme);
            sendResponse({ success: true });
            break;

        case 'getTheme':
            // Return current theme
            chrome.storage.local.get(['currentTheme', 'theme'], (result) => {
                sendResponse({ theme: result.currentTheme || result.theme || 'classic' });
            });
            return true; // Async response

        default:
            console.log('Unknown message type:', message.type);
    }
});

// Broadcast theme changes to all extension contexts
function broadcastThemeChange(theme) {
    // Store the theme
    chrome.storage.local.set({ currentTheme: theme });

    // Get all extension pages and send theme update
    chrome.tabs.query({}, (tabs) => {
        tabs.forEach(tab => {
            if (tab.url && (tab.url.includes(chrome.runtime.id))) {
                chrome.tabs.sendMessage(tab.id, {
                    type: 'themeUpdate',
                    theme: theme
                }).catch(() => {
                    // Ignore errors for tabs that don't have content scripts
                });
            }
        });
    });
}

// Handle storage changes to sync theme across all contexts
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && (changes.currentTheme || changes.theme)) {
        const newTheme = changes.currentTheme?.newValue || changes.theme?.newValue;
        if (newTheme) {
            broadcastThemeChange(newTheme);
        }
    }
});

// Context menu for quick access to options (optional)
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: 'openOptions',
        title: 'Open TheTool Settings',
        contexts: ['action']
    });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'openOptions') {
        chrome.tabs.create({
            url: chrome.runtime.getURL('options.html')
        });
    }
});

// Open tabs from list in the background (prevents popup from closing mid-flow)
(function registerOpenTabsFromListHandler() {
    if (!chrome || !chrome.runtime || !chrome.runtime.onMessage) return;

    async function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

    // Helper: check whether the extension is allowed to run in incognito
    async function isIncognitoAllowed() {
        return new Promise((resolve) => {
            try {
                chrome.extension.isAllowedIncognitoAccess((isAllowed) => resolve(!!isAllowed));
            } catch (_) {
                resolve(false);
            }
        });
    }

    // Helper: ensure we have a normal (non-incognito) window to use for fallbacks
    async function getOrCreateNormalWindowId() {
        try {
            const wins = await chrome.windows.getAll({ populate: false });
            const normal = wins.find(w => !w.incognito && w.type === 'normal');
            if (normal?.id != null) return normal.id;
        } catch (_) { /* ignore and create new */ }
        const nw = await chrome.windows.create({ incognito: false, url: 'about:blank', focused: false });
        return nw.id;
    }

    async function openUrlsInWindow(urls, windowId, incognito) {
        let opened = 0;
        let failed = 0;
        for (const rawUrl of urls) {
            try {
                const isChromeUrl = rawUrl.startsWith('chrome:') || rawUrl.startsWith('chrome-extension:');
                // For chrome:// and chrome-extension:// URLs in incognito, use a workaround
                if (isChromeUrl && incognito) {
                    const tab = await chrome.tabs.create({ windowId, url: 'about:blank', active: false });
                    await chrome.tabs.update(tab.id, { url: rawUrl });
                } else {
                    await chrome.tabs.create({ windowId, url: rawUrl, active: false });
                }
                opened++;
                // Small pacing to avoid throttling
                await delay(50);
            } catch (e) {
                console.warn('Failed to open URL', rawUrl, e);
                failed++;
            }
        }
        return { opened, failed };
    }

    async function createWindow(options) {
        try {
            return await chrome.windows.create(options);
        } catch (error) {
            console.error('Error creating window:', error);
            throw error;
        }
    }

    async function handle(message, sendResponse) {
        const { urls = [], incognito = false, currentWindow = false, targetWindowId = null } = message || {};
        console.log('Background: openTabsFromList received', { urls, incognito, currentWindow, targetWindowId });
    
        if (!Array.isArray(urls) || urls.length === 0) {
            sendResponse?.({ success: false, message: 'No URLs provided' });
            return;
        }
    
        try {
            let winId = targetWindowId;
            let isIncognito = incognito;
            let modeLabel = 'normal window';
            const notes = [];
    
            if (currentWindow) {
                modeLabel = 'current window';
                if (!winId) {
                    try {
                        const win = await chrome.windows.getCurrent({ populate: false });
                        winId = win?.id;
                        isIncognito = !!win?.incognito;
                    } catch (e) {
                        console.warn('Could not get current window, new tab(s) may open in last focused window');
                    }
                } else {
                    const win = await chrome.windows.get(winId, { populate: false });
                    isIncognito = !!win?.incognito;
                }
            } else if (incognito) {
                modeLabel = 'incognito';
                try {
                    const allowed = await isIncognitoAllowed();
                    if (!allowed) throw new Error('incognito_not_allowed');
    
                    const newWin = await createWindow({ incognito: true, url: 'about:blank', focused: true });
                    winId = newWin?.id;
                    if (typeof winId !== 'number') throw new Error('incognito_create_failed');
                } catch (err) {
                    const normalWin = await createWindow({ incognito: false, url: 'about:blank', focused: true });
                    winId = normalWin?.id;
                    isIncognito = false;
                    modeLabel = 'normal window (fallback from incognito)';
                    notes.push('Incognito window could not be created. To enable: chrome://extensions → TheTool → Details → Allow in incognito.');
                }
            } else {
                const firstUrl = urls[0] || 'about:blank';
                const newWin = await createWindow({ incognito: false, url: firstUrl, focused: true });
                winId = newWin.id;
                const rest = urls.slice(1);
                if (rest.length > 0) {
                    const { opened, failed } = await openUrlsInWindow(rest, winId, false);
                    let messageText = `Opened ${opened + 1} tab(s) in ${modeLabel}`;
                    if (failed > 0) messageText += ` (${failed} failed)`;
                    sendResponse?.({ success: true, message: messageText });
                    return;
                }
            }
    
            const { opened, failed } = await openUrlsInWindow(urls, winId, isIncognito);
    
            // Cleanup about:blank tab if necessary
            if (!currentWindow && opened > 0) {
                try {
                    const tabsInWin = await chrome.tabs.query({ windowId: winId });
                    if (tabsInWin.length > 1) {
                        const blankTab = tabsInWin.find(t => t.url === 'about:blank/');
                        if (blankTab) await chrome.tabs.remove(blankTab.id);
                    }
                } catch (e) {
                    console.warn('Failed to clean up about:blank tab', e);
                }
            }
    
            let messageText = `Opened ${opened} tab${opened === 1 ? '' : 's'} in ${modeLabel}`;
            if (failed > 0) messageText += ` (${failed} failed)`;
            if (notes.length) messageText += ` — ${notes.join(' ')}`;
            sendResponse?.({ success: true, message: messageText });
        } catch (e) {
            console.error('Background openTabsFromList error:', e);
            sendResponse?.({ success: false, message: `Error opening tabs: ${e.message}` });
        }
    }

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message && message.type === 'openTabsFromList') {
            // Keep the message channel open until we respond after finishing work
            (async () => { await handle(message, sendResponse); })();
            return true;
        }
        return false;
    });
})();