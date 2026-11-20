const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const chalk = require('chalk');

const keyPath = path.join(__dirname, 'extension-key.pem');

function generatePrivateKey() {
    if (fs.existsSync(keyPath)) {
        console.log(chalk.yellow('Private key already exists. Skipping generation.'));
        return;
    }

    try {
        console.log(chalk.blue('🔑 Generating private key with OpenSSL...'));
        execSync(`openssl genrsa -out "${keyPath}" 2048`, { stdio: 'pipe' });
        console.log(chalk.green('🔑 Generated new private key'));
        console.log(chalk.gray(`Key saved to: ${path.relative(process.cwd(), keyPath)}`));
        console.log(chalk.yellow('📝 Keep this key safe for future updates!'));

    } catch (error) {
        console.log(chalk.yellow('⚠️  OpenSSL not available, using Node.js crypto module.'));
        const crypto = require('crypto');
        try {
            const { privateKey } = crypto.generateKeyPairSync('rsa', {
                modulusLength: 2048,
                privateKeyEncoding: {
                    type: 'pkcs8',
                    format: 'pem'
                }
            });
            fs.writeFileSync(keyPath, privateKey);
            console.log(chalk.green('🔑 Generated new private key'));
            console.log(chalk.gray(`Key saved to: ${path.relative(process.cwd(), keyPath)}`));
            console.log(chalk.yellow('📝 Keep this key safe for future updates!'));
        } catch (keyGenError) {
            console.error(chalk.red('❌ Key generation failed:'), keyGenError.message);
            process.exit(1);
        }
    }
}

generatePrivateKey();