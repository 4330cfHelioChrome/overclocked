// One-off: regenerate src/i18n/keys.js from i18n-src/keys.txt (the numbered English key list).
import fs from 'node:fs';
const keys = fs.readFileSync('i18n-src/keys.txt', 'utf8').split('\n').filter(Boolean).map((l) => l.slice(l.indexOf('|') + 1).replace(/\\n/g, '\n'));
fs.writeFileSync('src/i18n/keys.js', `// English source strings, in the order every language pack follows.\nexport default ${JSON.stringify(keys, null, 0).replace(/","/g, '",\n"')};\n`);
console.log(keys.length);
