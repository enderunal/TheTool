/** Build once, then test and photograph only the files Chrome will receive. */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const AdmZip = require('adm-zip');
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
    const materials = ['01-overview.png', '02-focus.png', '03-planning.png', '04-workspace.png',
        '05-themes.png', 'promo-small.png', 'promo-marquee.png', 'README.md', 'listing.md'];
    const files = [`${release}.zip`, 'icons/icon128.png', 'privacy.md', ...materials.map(name => `store/${name}`)];
    for (const file of files) {
        fs.copyFileSync(path.join(root, file), path.join(kit, file));
    }
    const listing = fs.readFileSync(path.join(kit, 'store/listing.md'), 'utf8');
    const copy = {
        'description.txt': listing.match(/## Detailed description\s+([\s\S]+?)\s+## What's new/)[1],
        'release-notes.txt': listing.match(/## What's new in [\d.]+\s+([\s\S]+?)\s+## Dashboard reference/)[1],
        'reviewer-fields.txt': listing.split('## Dashboard reference — not part of the description')[1].trim().replace(/\*\*|`/g, '')
    };
    for (const [name, body] of Object.entries(copy)) {
        fs.writeFileSync(path.join(kit, 'store', name), body + '\n');
        files.push(`store/${name}`);
    }
    const bundle = new AdmZip();
    const sums = files.map(file => {
        const bytes = fs.readFileSync(path.join(kit, file));
        bundle.addFile(file, bytes);
        return `${createHash('sha256').update(bytes).digest('hex')}  ${file}\n`;
    }).join('');
    fs.writeFileSync(path.join(kit, 'SHA256SUMS.txt'), sums);
    bundle.addFile('SHA256SUMS.txt', Buffer.from(sums));
    bundle.writeZip(`${kit}-release-kit.zip`);
    console.log(`Verified release kit: ${kit}`);
} finally {
    fs.rmSync(unpacked, { recursive: true, force: true });
}
