/** Smoke test the unpacked MV3 build with disposable storage, never the user's profile. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');

test('TheTool popup: existing data, navigation, shortcuts and persistence', async t => {
    const root = path.resolve(__dirname, '..');
    const extension = process.env.THETOOL_EXTENSION || root;
    const context = await chromium.launchPersistentContext('', {
        channel: 'chromium',
        headless: true,
        args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
        viewport: { width: 580, height: 536 }
    });
    t.after(() => context.close());
    context.setDefaultTimeout(4000);
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    assert.equal(await worker.evaluate(() => chrome.runtime.getManifest().version), require('../manifest.json').version);
    const origin = new URL(worker.url()).host;
    const page = await context.newPage();
    const errors = [];
    const storeVisits = [];
    context.on('request', request => {
        if (request.url().startsWith('https://chromewebstore.google.com/')) storeVisits.push(request.url());
    });
    context.on('requestfailed', request => {
        if (request.url().startsWith(`chrome-extension://${origin}/`)) {
            errors.push(`${request.url()} ${request.failure()?.errorText}`);
        }
    });
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
    });
    const url = `chrome-extension://${origin}/popup.html`;
    const tab = name => page.locator(`[data-tab="${name}"]`).click();
    const key = key => page.keyboard.press(key);
    const text = id => page.locator(id).textContent();
    const get = key => page.evaluate(async key => (await chrome.storage.local.get(key))[key], key);
    const snapshot = async (name, view = page) => {
        if (!process.env.PREVIEWS) return;
        await view.mouse.move(1, 1);
        await view.screenshot({ path: path.join(root, 'tmp', `${name}.png`), fullPage: true });
    };
    await worker.evaluate(() => chrome.storage.local.set({
        activeTab: 'calculator', calculatorState: { currentOperand: '42', format: 'en' },
        notes: [{ id: 'existing', title: 'Earlier note', content: 'Existing text', modified: new Date().toISOString() }],
        activeNoteId: 'existing',
        stopwatchState: { elapsedTime: 50000, startTime: Date.now() - 60000, isRunning: true, laps: [] }
    }));
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('.current-operand')?.textContent === '42');
    await page.evaluate(() => document.fonts.ready);
    const assets = await page.evaluate(async () => {
        const icons = Object.entries(chrome.runtime.getManifest().icons);
        for (const [size, src] of icons) {
            const image = new Image();
            image.src = src;
            await image.decode();
            if (image.naturalWidth !== Number(size)) throw Error(`Incorrect icon size: ${src}`);
        }
        const scene = new Image();
        scene.src = 'styles/summit.svg';
        await scene.decode();
        const license = await fetch('styles/inter-license.txt');
        return { inter: document.fonts.check('13px Inter'), license: license.ok };
    });
    assert.deepEqual(assets, { inter: true, license: true });
    t.diagnostic(`Popup navigation to DOMContentLoaded (ms): ${await page.evaluate(() =>
        performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)}`);
    await key('c');
    await page.keyboard.type('12+8');
    await key('Enter');
    assert.equal(await text('.current-operand'), '20');
    await key('Enter');
    assert.equal(await text('.current-operand'), '28');
    await page.fill('#calcExpression', '(100 + 5%) * 2');
    await key('Enter');
    assert.equal(await text('.current-operand'), '210');
    await key('h');
    assert.equal(await page.locator('.calc-history-item').count(), 3);
    await snapshot('history');
    await key('h');
    await page.mouse.move(1, 1);
    await snapshot('calculator');
    await page.click('#appearance');
    await page.waitForFunction(() => document.body.dataset.theme === 'classic-dark');
    await snapshot('calculator-dark');
    await page.click('#appearance');
    await page.waitForFunction(() => document.body.dataset.theme === 'classic');
    await key('p');
    assert.equal(await page.locator('#calcPctResults').evaluate(el => el.scrollHeight <= el.clientHeight), true);
    await snapshot('percent');
    await key('Escape');
    await key('c');
    await page.keyboard.type('987654321098765');
    assert.equal(await page.locator('.current-operand').evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await page.locator('#tab-calculator').focus();
    await key('ArrowDown');
    await page.waitForFunction(() => document.querySelector('#elapsed').textContent !== '00:00:00');
    assert.match(await text('#elapsed'), /^00:01:0\d$/);
    await key('l');
    assert.equal(await page.locator('#lapList li').count(), 1);
    await page.click('#startStop');
    await snapshot('stopwatch');
    await key('Alt+3');
    await page.click('[data-time="45"]');
    await page.click('#timer-start');
    await page.click('#timer-pause');
    await snapshot('timer');
    assert.equal((await get('timerState')).isRunning, false);
    await page.click('#timer-mute');
    await page.fill('#input-seconds', '2');
    await page.click('#setTimer');
    await page.click('#timer-start');
    await page.goto('about:blank');
    // The disposable worker must finish a muted countdown with no popup open.
    await worker.evaluate(async () => {
        if (!(await chrome.storage.local.get('timerState')).timerState.isRunning) return;
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(Error('Clock did not finish')), 5000);
            chrome.storage.onChanged.addListener(function check(changes) {
                if (changes.timerState?.newValue?.isRunning !== false) return;
                chrome.storage.onChanged.removeListener(check);
                clearTimeout(timeout);
                resolve();
            });
        });
    });
    await page.goto(url);
    await page.locator('#timer.active').waitFor();
    assert.equal((await get('timerState')).timeRemaining, 0);
    assert.equal(await page.locator('#timer-mute').getAttribute('aria-pressed'), 'true');
    await tab('pomodoro');
    await snapshot('pomodoro-light');
    await page.click('#pomodoro-settings-btn');
    await page.locator('dialog[open]').waitFor();
    await snapshot('durations');
    await key('Escape');
    await tab('calendar');
    await page.click('#today');
    await snapshot('calendar');
    await key('ArrowRight');
    assert.equal(await page.locator('.day-cell.selected').count(), 1);
    await tab('notes');
    await page.waitForFunction(() => document.querySelector('#note-title').value === 'Earlier note');
    await snapshot('notes');
    await page.fill('#note-content', 'Keep this edit');
    await tab('tab-copy');
    assert.equal((await get('notes'))[0].content, 'Keep this edit');
    await tab('notes');
    await page.click('#new-note');
    await page.fill('#note-title', 'Draft');
    await page.fill('#note-content', 'Save before listing');
    await page.click('#show-list');
    await snapshot('notes-list');
    await page.fill('#search-notes', 'before listing');
    assert.equal(await page.locator('.note-item').count(), 1);
    await page.click('.note-pin-btn');
    await page.click('.note-item-content');
    assert.equal(await page.inputValue('#note-content'), 'Save before listing');
    await tab('tab-copy');
    await snapshot('tabs');
    await page.fill('#paste-input', 'invalid');
    await page.click('#open-normal');
    assert.equal(await page.inputValue('#paste-input'), 'invalid');
    const before = context.pages().length;
    await page.fill('#paste-input', 'chrome://version/');
    assert.equal(await text('#link-count'), '1 link');
    await page.click('#open-incognito');
    await page.waitForFunction(() => document.querySelector('#tab-status').textContent.includes('Allow in Incognito'));
    assert.equal(context.pages().length, before);
    assert.equal(await page.inputValue('#paste-input'), 'chrome://version/');
    const newTab = context.waitForEvent('page');
    await page.click('#open-normal');
    const opened = await newTab;
    await page.waitForFunction(() => document.querySelector('#paste-input').value === '');
    assert.equal(context.pages().length, before + 1);
    await opened.close();
    await tab('datetime-calc');
    await page.fill('#from-datetime', '2026-01-01T12:00');
    await page.fill('#to-datetime', '2026-01-01T14:05');
    assert.match(await text('#calculation-result'), /2 hours, 5 minutes/);
    await page.click('#swap-dates');
    assert.match(await text('#calculation-result'), /earlier/);
    await snapshot('dates');
    await page.click('#mode-add-subtract');
    await snapshot('duration');
    await page.fill('#duration-days', '-1');
    assert.equal(await text('#calculation-result'), '');
    await page.fill('#duration-days', '2');
    const metrics = await page.evaluate(() => {
        const samples = [];
        const overflow = [];
        for (let n = 0; n < 5; n++) {
            for (const tab of document.querySelectorAll('[data-tab]')) {
                const start = performance.now();
                tab.click();
                const panel = document.querySelector('.tab-pane.active');
                if (panel.scrollWidth > panel.clientWidth || panel.scrollHeight > panel.clientHeight + 1) {
                    overflow.push(panel.id);
                }
                samples.push(performance.now() - start);
            }
        }
        samples.sort((a, b) => a - b);
        return { overflow, median: samples[20], p95: samples[37], max: samples.at(-1) };
    });
    t.diagnostic(`40 warm tool switches including layout (ms): ${JSON.stringify(metrics)}`);
    assert.deepEqual(metrics.overflow, []);
    await page.reload();
    await page.locator('#datetime-calc.active').waitFor();
    const appsTab = context.waitForEvent('page');
    await page.click('#more-apps-button');
    const apps = await appsTab;
    apps.on('pageerror', error => errors.push(String(error)));
    await apps.waitForURL(`chrome-extension://${origin}/options.html#more-apps`);
    const cards = apps.locator('#more-apps a');
    await cards.first().waitFor();
    assert.equal(await cards.count(), 2);
    assert.equal(await get('activeTab'), 'datetime-calc');
    assert.equal(await get('activeOptionsTab'), undefined);
    assert.deepEqual(storeVisits, []);
    await snapshot('more-apps', apps);
    const ids = ['kbnejigpbcogccaakoafohhkpjpdnipo', 'ddkljpcfkfjfemcjjjjmanobgfeekoef'];
    // Exercise the native links without contacting the store or mocking a privileged page.
    await context.setOffline(true);
    for (const [i, id] of ids.entries()) {
        const card = cards.nth(i);
        const url = `https://chromewebstore.google.com/detail/${id}`;
        assert.equal(await card.getAttribute('rel'), 'noopener noreferrer');
        const [listing] = await Promise.all([
            context.waitForEvent('page'), i === 0 ? card.press('Enter') : card.click()
        ]);
        const found = await worker.evaluate(async href =>
            (await chrome.tabs.query({})).some(tab => [tab.url, tab.pendingUrl].includes(href)), url);
        assert.ok(found, `Expected a new tab pointing to ${url}`);
        await listing.close();
    }
    await context.setOffline(false);
    await apps.click('#hide-apps');
    await page.locator('#more-apps-button').waitFor({ state: 'hidden' });
    await Promise.all([apps.reload(), page.reload()]);
    await apps.locator('#show-apps').waitFor();
    await page.locator('#datetime-calc.active').waitFor();
    assert.equal(await cards.first().isVisible(), false);
    assert.equal(await page.locator('#more-apps-button').isVisible(), false);
    await apps.click('#show-apps');
    await page.locator('#more-apps-button').waitFor();
    await apps.setViewportSize({ width: 360, height: 720 });
    assert.equal(await apps.evaluate(() => document.documentElement.scrollWidth), 360);
    assert.equal(await page.evaluate(() => document.querySelector('aside').scrollHeight <= innerHeight), true);
    await apps.close();
    const settings = context.waitForEvent('page');
    await page.click('#options-button');
    const options = await settings;
    options.on('pageerror', e => errors.push(String(e)));
    await options.waitForURL(`chrome-extension://${origin}/options.html`);
    await options.setViewportSize({ width: 1200, height: 840 });
    assert.equal(await get('activeTab'), 'datetime-calc');
    assert.equal(await options.locator('.theme-card').count(), 22);
    await snapshot('appearance', options);
    const themes = await options.locator('.theme-card').evaluateAll(cards => cards.map(card => card.dataset.theme));
    const layoutIssues = await page.evaluate(themes => {
        const issues = [];
        const saved = document.body.dataset.theme;
        for (const theme of themes) {
            document.body.dataset.theme = theme;
            const dark = getComputedStyle(document.body).colorScheme === 'dark';
            if (dark !== theme.endsWith('-dark')) issues.push(`${theme}: color scheme`);
            for (const tab of document.querySelectorAll('[data-tab]')) {
                tab.click();
                const panel = document.querySelector('.tab-pane.active');
                for (const el of [document.documentElement, panel, ...panel.querySelectorAll('button, header')]) {
                    if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
                        issues.push(`${theme}: ${panel.id} / ${el.id || el.tagName}`);
                    }
                }
            }
        }
        document.body.dataset.theme = saved;
        return issues;
    }, themes);
    assert.deepEqual(layoutIssues, []);
    for (const width of [360, 768, 940, 1200]) {
        await options.setViewportSize({ width, height: 840 });
        assert.equal(await options.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await options.click('[data-theme="classic-dark"].theme-card');
    await page.waitForFunction(() => document.body.dataset.theme === 'classic-dark');
    await options.click('#about-tab');
    await snapshot('about', options);
    for (const pageName of ['license', 'privacy']) {
        const info = await context.newPage();
        await info.goto(`chrome-extension://${origin}/${pageName}.html`);
        await info.waitForFunction(() => document.body.dataset.theme === 'classic-dark');
        assert.equal(await info.locator('.back-button').count(), 1);
        await info.close();
    }
    await tab('pomodoro');
    await page.mouse.move(1, 1);
    await snapshot('pomodoro');
    await page.click('#mute-toggle');
    await page.click('#pomodoro-start');
    const phase = await get('pomodoroState');
    phase.startTime = Date.now() - 1501000;
    await page.evaluate(async state => {
        await chrome.storage.local.set({ pomodoroState: state });
        await Promise.all([1, 2].map(() => chrome.runtime.sendMessage({ type: 'clockDue', name: 'pomodoro' })));
    }, phase);
    await page.waitForFunction(() => document.querySelector('#pomodoro-phase').textContent === 'Short break');
    assert.equal((await get('pomodoroState')).totalStats.completedPomodoros, 1);
    await page.click('#pomodoro-pause');
    await page.goto(`${url}?note=existing`);
    await page.setViewportSize({ width: 800, height: 600 });
    await page.locator('#notes.active').waitFor();
    await page.waitForFunction(() => document.querySelector('#note-content').value === 'Keep this edit');
    await page.fill('#note-content', 'Detached edit');
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#note-content').value === 'Detached edit');
    await snapshot('detached', page);
    assert.equal(await get('activeTab'), 'pomodoro');
    assert.deepEqual(errors, []);
});
