// Browsers keep old copies of scripts for a while. This puts a fingerprint of each file in its link in index.html,
// so a changed file always has a new address and people never get a mix of old and new files.
// node stamp.js updates the links. node stamp.js --check fails if they are out of date.
const fs = require('fs'), path = require('path'), page = path.join(__dirname, 'index.html'), old = fs.readFileSync(page, 'utf8');
const now = old.replace(/(src|href)="((?:js\/)?[\w-]+\.(?:js|css))(?:\?v=\w+)?"/g, (_, a, f) => `${a}="${f}?v=${require('crypto').createHash('sha256').update(fs.readFileSync(path.join(__dirname, f), 'utf8')).digest('hex').slice(0, 10)}"`);
if (process.argv[2] !== '--check') fs.writeFileSync(page, now);
else if (now !== old) { console.log('index.html links are out of date. Run: npm run stamp'); process.exit(1); }
