const fs = require('fs');
const path = require('path');
const chalk = require('chalk');

function getVersionFromManifest() {
    try {
        const manifestPath = path.join(__dirname, '..', 'manifest.json');
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        return manifest.version;
    } catch (error) {
        console.error(chalk.red('Error reading manifest.json:'), error.message);
        return 'unknown';
    }
}

function cleanPackages() {
    const projectRoot = path.join(__dirname, '..');
    const version = getVersionFromManifest();
    const packageName = `TheTool-v${version}`;
    let removedCount = 0;

    console.log(chalk.blue('🧹 Cleaning current version package files...'));

    const targets = [
        `${packageName}.zip`,
        `${packageName}.crx`,
        `TheTool.crx` // for older versions of the script
    ];

    for (const file of targets) {
        const filePath = path.join(projectRoot, file);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log(chalk.yellow(`🗑️  Removed: ${file}`));
            removedCount++;
        }
    }

    const tempDir = path.join(projectRoot, 'temp-extension');
    if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        console.log(chalk.yellow('🗑️  Removed: temp-extension/'));
        removedCount++;
    }

    if (removedCount === 0) {
        console.log(chalk.gray('✨ No current version package files found'));
    } else {
        console.log(chalk.green(`✅ Cleaned ${removedCount} item(s)`));
    }
}

cleanPackages();