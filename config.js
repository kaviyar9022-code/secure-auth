const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const envFile = path.join(__dirname, '.env');

// First run: create .env with a random secret
if (!fs.existsSync(envFile)) {
  fs.writeFileSync(envFile,
    `PORT=3000\nMONGO_URI=mongodb://127.0.0.1:27017/secureauth_v2\nJWT_SECRET=${crypto.randomBytes(48).toString('hex')}\n`);
}
require('dotenv').config({ path: envFile });
module.exports = process.env;
