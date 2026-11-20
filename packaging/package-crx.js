const Crx = require('crx');
const path = require('path');
const fs = require('fs');
const chalk = require('chalk');
const AdmZip = require('adm-zip');

const manifest = require('../manifest.json');
const version = manifest.version;
const packageName = `TheTool-v${version}`;

const projectRoot = path.join(__dirname, '..');
const keyPath = path.join(__dirname, 'extension-key.pem');
const zipPath = path.join(projectRoot, `${packageName}.zip`);
const crxPath = path.join(projectRoot, `${packageName}.crx`);
const tempDir = path.join(projectRoot, 'temp-extension');

if (!fs.existsSync(zipPath)) {
    console.error(chalk.red(`Error: ${zipPath} not found.`));
    console.log(chalk.yellow('Please run "npm run package" first to create the zip file.'));
    process.exit(1);
}

if (!fs.existsSync(keyPath)) {
    console.error(chalk.red(`Error: Private key not found at ${keyPath}`));
    console.log(chalk.yellow('Please run "npm run generate-key" to create a private key.'));
    process.exit(1);
}

// Clean and create temp directory
if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
}
fs.mkdirSync(tempDir, { recursive: true });

// Extract zip to temp directory
console.log(chalk.blue(`Extracting ${packageName}.zip to temporary directory...`));
const zip = new AdmZip(zipPath);
zip.extractAllTo(tempDir, true);

const crx = new Crx({
    privateKey: fs.readFileSync(keyPath)
});

async function buildCrx() {
    try {
        console.log(chalk.blue(`Loading extension from temporary directory...`));
        const extension = await crx.load(tempDir);
        const buffer = await extension.pack();

        console.log(chalk.blue(`Creating ${packageName}.crx...`));
        fs.writeFileSync(crxPath, buffer);

        console.log(chalk.green(`Successfully created ${packageName}.crx`));
        const stats = fs.statSync(crxPath);
        console.log(chalk.yellow(`Total size: ${stats.size} bytes`));

    } catch (err) {
        console.error(chalk.red('Error packing CRX:'), err);
        process.exit(1);
    } finally {
        // Clean up temp directory
        if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }
    }
}

buildCrx();