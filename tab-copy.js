/** A copied title may itself contain a URL. Prefer the final URL on each line. */
function extractTabUrls(text) {
    const urls = [];
    for (const line of text.split('\n')) {
        const matches = line.match(/(?:https?|chrome|chrome-extension|file):\/\/[^\s`]+/gi);
        if (!matches) continue;
        try {
            urls.push(new URL(matches.at(-1)).href);
        } catch {
            // Skip malformed lines; never pass arbitrary text to tabs.create.
        }
    }
    return urls;
}

function initializeTabCopy() {
    const status = document.getElementById('tab-status');
    const input = document.getElementById('paste-input');
    const count = document.getElementById('link-count');
    input.oninput = () => {
        const n = extractTabUrls(input.value).length;
        count.textContent = input.value.trim() ? `${n} ${n === 1 ? 'link' : 'links'}` : '';
        status.textContent = '';
    };
    const titles = document.getElementById('include-titles');
    const urls = document.getElementById('include-urls');
    const numbered = document.getElementById('numbered-list');
    const settings = {
        tabCopy_includeTitles: titles,
        tabCopy_includeUrls: urls,
        tabCopy_numberedList: numbered
    };
    const storage = globalThis.chrome?.storage?.local;
    storage?.get(Object.keys(settings)).then(saved => {
        for (const [key, checkbox] of Object.entries(settings)) checkbox.checked = saved[key] ?? true;
    });
    for (const [key, checkbox] of Object.entries(settings)) {
        checkbox.onchange = () => storage?.set({ [key]: checkbox.checked });
    }

    function notify(text, error = false) {
        status.textContent = text;
        status.classList.toggle('error', error);
    }

    async function copy(allWindows) {
        if (!titles.checked && !urls.checked) return notify('Select titles or URLs to copy.', true);
        try {
            const tabs = await chrome.tabs.query(allWindows ? {} : { currentWindow: true });
            const text = tabs.map((tab, index) => {
                const parts = [titles.checked && tab.title, urls.checked && tab.url].filter(Boolean);
                return (numbered.checked ? `${index + 1}. ` : '') + parts.join(' - ');
            }).join('\n');
            await navigator.clipboard.writeText(text);
            notify(`Copied ${tabs.length} ${tabs.length === 1 ? 'tab' : 'tabs'}.`);
        } catch {
            notify('Could not copy tabs. Check clipboard access.', true);
        }
    }

    const openButtons = document.querySelectorAll('#tab-copy [id^="open-"]');
    async function open(mode) {
        const text = input.value;
        const links = extractTabUrls(text);
        if (!links.length) return notify('Paste one valid URL per line.', true);
        for (const button of openButtons) button.disabled = true;
        notify('Opening tabs…');
        try {
            const currentWindow = mode === 'current';
            const response = await chrome.runtime.sendMessage({
                type: 'openTabsFromList', urls: links, incognito: mode === 'incognito',
                currentWindow, targetWindowId: currentWindow ? (await chrome.windows.getCurrent()).id : null
            });
            if (response.success && input.value === text) {
                input.value = '';
                count.textContent = '';
            }
            notify(response.message, !response.success);
        } catch {
            notify('Could not open these tabs. Your list is still here.', true);
        } finally {
            for (const button of openButtons) button.disabled = false;
        }
    }

    document.getElementById('copy-tabs').onclick = () => copy(true);
    document.getElementById('copy-current-window').onclick = () => copy(false);
    document.getElementById('open-normal').onclick = () => open('normal');
    document.getElementById('open-incognito').onclick = () => open('incognito');
    document.getElementById('open-current-window').onclick = () => open('current');
}

if (typeof module !== 'undefined') module.exports = { extractTabUrls };
