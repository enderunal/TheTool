const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const assert = require('node:assert/strict');

const manifest = require('../manifest.json');
const projectRoot = path.join(__dirname, '..');
const zipPath = path.join(projectRoot, `TheTool-v${manifest.version}.zip`);

// Only ship runtime files. Never recurse into the working tree or the signing directory.
const files = [
    'manifest.json', 'LICENSE', 'background.js',
    'popup.html', 'popup.css', 'popup.js', 'calculator.js', 'calendar.js', 'datetime-calc.js',
    'notes.js', 'stopwatch.js', 'timer.js', 'pomodoro.js', 'tab-copy.js',
    'options.html', 'options.js', 'license.html', 'license.js', 'privacy.html', 'privacy.js',
    'styles/options.css', 'styles/themes.css', 'styles/summit.svg',
    'styles/inter-latin.woff2', 'styles/inter-license.txt',
    'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png'
];

/** Refuse to silently reuse or overwrite a different release with the same version. */
function buildPackage() {
    const archive = new AdmZip();
    for (const file of files) {
        const bytes = fs.readFileSync(path.join(projectRoot, file));
        assert(bytes.length, `Empty release file: ${file}`);
        archive.addFile(file, bytes);
        archive.getEntry(file).header.time = new Date(2000, 0, 1);
    }
    const bytes = archive.toBuffer();
    const checked = new AdmZip(bytes);
    assert.deepEqual(checked.getEntries().map(entry => entry.entryName).sort(), [...files].sort());
    for (const file of files) {
        assert(checked.readFile(file).equals(fs.readFileSync(path.join(projectRoot, file))), `ZIP mismatch: ${file}`);
    }
    if (fs.existsSync(zipPath)) {
        assert(bytes.equals(fs.readFileSync(zipPath)), `Different ZIP exists at ${zipPath}. Move it or bump the version.`);
    } else {
        fs.writeFileSync(zipPath, bytes, { flag: 'wx' });
    }
    console.log(`${path.basename(zipPath)}: ${files.length} files, ${bytes.length} bytes`);
    return new AdmZip(zipPath);
}

if (require.main === module) buildPackage();
module.exports = { buildPackage };