/** Chrome Web Store artwork. All product views are captured from the unpacked release ZIP. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const extension = process.env.THETOOL_EXTENSION;
assert(extension, 'Run node packaging/release.js to build and verify the extension first.');
const output = path.resolve(__dirname, '../store');
const data = (type, bytes) => `data:${type};base64,${bytes.toString('base64')}`;
const asset = (type, file) => data(type, fs.readFileSync(path.join(extension, file)));
const font = asset('font/woff2', 'styles/inter-latin.woff2');
const scene = asset('image/svg+xml', 'styles/summit.svg');
// Promo artwork uses the original vector; Chrome only needs the raster icons.
const logo = data('image/svg+xml', fs.readFileSync(path.resolve(__dirname, '../icons/icon.svg')));
const brand = `<div class="brand"><img src="${logo}" alt="">TheTool</div>`;

/** Seed a disposable profile with fictional examples. Never inspect a user's open tabs. */
async function capture(context, worker) {
    const base = new URL('.', worker.url()).href;
    const date = '2026-06-15T09:30:00Z';
    await worker.evaluate(modified => chrome.storage.local.set({
        activeTab: 'calculator', currentTheme: 'classic',
        notes: [{
            id: 'trip', modified, created: modified, pinned: true, title: 'Weekend in Lisbon',
            content: 'Friday · Arrive at 18:30\nPick up transit cards at the airport.\n\nSaturday · Alfama\nMorning walk, then lunch at the market.\n\nSunday · Belém\nMeet Ana at 10:00. Bring the camera!'
        }],
        activeNoteId: 'trip',
        stopwatchState: {
            elapsedTime: 94621, isRunning: false,
            laps: [31230, 62256, 94621].map((time, i) => ({ time, number: i + 1 }))
        },
        pomodoroState: {
            currentPhase: 'focus', sessionCount: 2, isRunning: false, timeRemaining: 1092,
            totalStats: { completedPomodoros: 2, totalFocusMinutes: 50, date: new Date(modified).toDateString() }
        },
        timerState: { totalTime: 600, timeRemaining: 425, isPaused: true, isRunning: false }
    }), date);
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(date));
    await page.goto(`${base}popup.html`);
    await page.locator('#calculator.active').waitFor();
    const shots = {};
    const icons = await page.evaluate(() => ({
        definitions: document.querySelector('.symbols').outerHTML,
        tools: Array.from(document.querySelectorAll('.tab-button'), button => ({
            svg: button.querySelector('svg').outerHTML,
            color: getComputedStyle(button).getPropertyValue('--tool')
        }))
    }));
    async function take(name) {
        await page.mouse.move(0, 0);
        await page.evaluate(async () => {
            document.activeElement.blur();
            await document.fonts.ready;
        });
        shots[name] = data('image/png', await page.screenshot());
    }
    async function tool(name, theme) {
        await page.evaluate(theme => chrome.storage.local.set({ currentTheme: theme, theme }), theme);
        await page.waitForFunction(theme => document.body.dataset.theme === theme, theme);
        await page.click(`[data-tab="${name}"]`);
        await page.locator(`#${name}.active`).waitFor();
    }
    await page.fill('#calcExpression', '(320 + 15%) × 2');
    await page.press('#calcExpression', 'Enter');
    assert.equal(await page.locator('.current-operand').textContent(), '736');
    await take('calculator');
    await tool('stopwatch', 'sapphire');
    await page.locator('#lapList li').first().waitFor();
    await take('stopwatch');
    await tool('pomodoro', 'classic-dark');
    await take('pomodoro');
    await tool('calendar', 'emerald');
    await take('calendar');
    await tool('datetime-calc', 'emerald-dark');
    await page.fill('#from-datetime', '2026-06-15T09:30');
    await page.fill('#to-datetime', '2026-06-18T15:30');
    await take('dates');
    await tool('notes', 'copper');
    await page.waitForFunction(() => document.querySelector('#note-title').value === 'Weekend in Lisbon');
    await take('notes');
    await tool('tab-copy', 'midnight-dark');
    await page.fill('#paste-input', '1. City guide - https://example.org/lisbon\n2. Transit map - https://example.org/transit\n3. Weekend walks - https://example.org/walks');
    await take('tabs');
    await tool('timer', 'amethyst-dark');
    await take('timer');
    await page.setViewportSize({ width: 1160, height: 1072 });
    await page.goto(`${base}options.html`);
    await page.locator('.theme-card.selected').waitFor();
    await take('themes');
    await page.close();
    return { shots, icons };
}

/** Compose outside the extension so neither the product nor its CSP is modified. */
async function render(page, file, width, height, content, layout) {
    await page.setViewportSize({ width, height });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>
        @font-face {font-family:Inter;src:url("${font}");font-weight:100 900}
        * {box-sizing:border-box}
        body {margin:0;overflow:hidden;font:500 24px Inter;color:#fff;background:#161534;width:100vw;height:100vh}
        img {display:block}
        .brand {display:flex;gap:15px;align-items:center;font-weight:700;letter-spacing:-.05em;font-size:36px}
        .brand img {width:50px}
        h1 {font-weight:710;letter-spacing:-.055em;margin:0;line-height:1.07}
        p {margin:0;line-height:1.5;letter-spacing:-.02em}
        .shot {width:580px;height:536px;border-radius:16px;box-shadow:0 22px 48px #16103636,0 0 0 1px #ffffff33}
        ${layout}
    </style>${content}`);
    await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(image => image.decode()));
    });
    const png = await page.screenshot({ type: 'png' });
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
    assert.equal(png[24], 8, 'Expected 8-bit channels');
    assert.equal(png[25], 2, 'Store screenshots must be RGB without alpha');
    fs.writeFileSync(path.join(output, file), png);
    console.log(`${file} · ${width}×${height} RGB`);
}

async function compose(page, { shots, icons }) {
    const shot = key => `<img class="shot" src="${shots[key]}" alt="${key}">`;
    await render(page, '01-overview.png', 1280, 800, `
        <section>${brand}<h1>Eight tools.<br><em>One popup.</em></h1>
        <p>Calculate, focus and take notes<br>without leaving your tab.</p></section>${shot('calculator')}`, `
        html {color-scheme:dark}
        body {display:flex;align-items:center;justify-content:space-between;padding:0 80px;
            background:linear-gradient(105deg,#10112bf5 5%,#18153fbf 44%,#23195622),url("${scene}") center/cover}
        section {margin-top:-34px}
        h1 {font-size:79px;margin:54px 0 26px} em {font-style:normal;color:#c5bbff}
        p {font-size:26px;font-weight:430;color:#f1efff}
        .shot {box-shadow:0 36px 80px #07091f70,0 0 0 1px #ffffff45}`);

    const pairs = [
        ['02-focus', 'Track laps and focus sessions', 'stopwatch', 'pomodoro', '#d6ebff', '#d9d3ff'],
        ['03-planning', 'Plan dates and count the hours', 'calendar', 'dates', '#c0efe2', '#d8e7ff'],
        ['04-workspace', 'Keep notes and reopen tab lists', 'notes', 'tabs', '#ffe2c4', '#e2d8ff'],
        ['05-themes', 'Pick from 22 light and dark themes', 'timer', 'themes', '#e4cdff', '#c9e1ff']
    ];
    for (const [file, heading, a, b, from, to] of pairs) {
        await render(page, `${file}.png`, 1280, 800, `
            <header><h1>${heading}</h1>${brand}</header>
            <main>${shot(a)}${shot(b)}</main>`, `
            body {color:#17172f;padding:0 44px;background:linear-gradient(128deg,${from},${to})}
            header,main {display:flex;align-items:center;justify-content:space-between}
            header {height:176px}
            h1 {font-size:49px}
            .brand {font-size:28px;gap:10px}.brand img {width:40px}`);
    }

    // Text-free promo tiles use the actual tool symbols, palette and landscape.
    const tools = icons.tools.map(({ svg, color }) =>
        `<div class="tool" style="color:${color}">${svg}</div>`);
    for (const [file, width, height] of [['promo-small.png', 440, 280], ['promo-marquee.png', 1400, 560]]) {
        const wide = width > 440;
        await render(page, file, width, height, `${icons.definitions}
            <div class="group">${tools.slice(0, 4).join('')}</div><img src="${logo}" alt="">
            <div class="group">${tools.slice(4).join('')}</div>`, `
            body {display:flex;align-items:center;justify-content:center;gap:${wide ? 6 : 5}vw;
                background:linear-gradient(#25226255,#4535ae18),url("${scene}") center/100% 100%;color-scheme:dark}
            .symbols {display:none}
            img {width:${wide ? 20 : 27}vw;filter:drop-shadow(0 12px 16px #12113780)}
            .group {display:grid;grid-template-columns:repeat(2,1fr);gap:${wide ? 2.2 : 3}vw}
            .tool {display:grid;place-items:center;width:${wide ? 8.5 : 12}vw;aspect-ratio:1;background:#17192fee;
                box-shadow:0 8px 20px #0d123344,inset 0 0 0 1px #ffffff3a;border-radius:28%}
            svg {stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;width:55%;height:55%}`);
    }
}

async function main() {
    fs.mkdirSync(output, { recursive: true });
    const context = await chromium.launchPersistentContext('', {
        channel: 'chromium', headless: true, locale: 'en-US', timezoneId: 'UTC',
        args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
        viewport: { width: 580, height: 536 }
    });
    try {
        context.setDefaultTimeout(8000);
        const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
        const captures = await capture(context, worker);
        await compose(await context.newPage(), captures);
    } finally {
        await context.close();
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
