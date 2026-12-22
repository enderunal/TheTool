/** Build once, then test and photograph only the files Chrome will receive. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { buildPackage } = require('./package');

const root = path.resolve(__dirname, '..');
const zip = buildPackage();
const release = `TheTool-v${require('../manifest.json').version}`;
const temp = path.join(root, 'tmp');
fs.mkdirSync(temp, { recursive: true });
const unpacked = fs.mkdtempSync(path.join(temp, 'store-test-'));
const run = args => execFileSync(process.execPath, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, THETOOL_EXTENSION: unpacked }
});

try {
    zip.extractAllTo(unpacked);
    const tests = fs.readdirSync(path.join(root, 'tests'))
        .filter(name => name.endsWith('.test.js')).map(name => `tests/${name}`);
    run(['--test', ...tests, 'screenshots/extension.test.js']);
    run(['screenshots/store.js']);

    // Keep the dashboard materials next to the upload, never inside it.
    const kit = path.join(root, 'dist', release);
    fs.mkdirSync(path.join(kit, 'icons'), { recursive: true });
    fs.mkdirSync(path.join(kit, 'store'), { recursive: true });
    const materials = fs.readdirSync(path.join(root, 'store'))
        .filter(name => /\.(md|png)$/.test(name)).map(name => `store/${name}`);
    for (const file of [`${release}.zip`, 'icons/icon128.png', 'privacy.md', ...materials]) {
        fs.copyFileSync(path.join(root, file), path.join(kit, file));
    }
    console.log(`Verified release kit: ${kit}`);
} finally {
    fs.rmSync(unpacked, { recursive: true, force: true });
}
