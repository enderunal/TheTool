const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const chalk = require('chalk');

const manifest = require('../manifest.json');
const packageJson = require('./package.json');
const version = manifest.version;

const projectRoot = path.join(__dirname, '..');
const packageName = `TheTool-v${version}`;
const zipPath = path.join(projectRoot, `${packageName}.zip`);

if (fs.existsSync(zipPath)) {
  console.log(chalk.yellow(`Package ${packageName}.zip already exists. Skipping.`));
  process.exit(0);
}

const output = fs.createWriteStream(zipPath);
const archive = archiver('zip', {
    zlib: { level: 9 } // Sets the compression level.
});

output.on('close', function () {
    console.log(chalk.green(`Successfully created package ${packageName}.zip`));
    console.log(chalk.cyan(`Total size: ${archive.pointer()} bytes`));
});

archive.on('warning', function (err) {
    if (err.code === 'ENOENT') {
        console.warn(chalk.yellow('Warning:'), err);
    } else {
        throw err;
    }
});

archive.on('error', function (err) {
    throw err;
});

archive.pipe(output);

const filesToInclude = packageJson.files;

for (const file of filesToInclude) {
  const fullPath = path.join(projectRoot, file);
  if (fs.existsSync(fullPath)) {
    if (fs.statSync(fullPath).isDirectory()) {
      archive.directory(fullPath, file);
    } else {
      archive.file(fullPath, { name: file });
    }
  } else {
    console.warn(chalk.yellow(`Warning: File or directory not found, but listed in package.json files: ${file}`));
  }
}

console.log(chalk.blue('Starting to package the extension...'));
archive.finalize();