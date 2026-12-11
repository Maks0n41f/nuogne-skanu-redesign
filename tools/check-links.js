/* Checks every page: relative links resolve to a file, nothing links to the original site, no root-absolute paths. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  if (['.git', '.claude', 'node_modules', 'lab', 'tools', 'data'].includes(e.name)) continue;
  const p = path.join(d, e.name); e.isDirectory() ? walk(p) : p.endsWith('.html') && files.push(p);
} })(ROOT);
let bad = 0, n = 0;
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8'), rel = path.relative(ROOT, f);
  for (const m of html.matchAll(/\b(href|src)="([^"]*)"/g)) {
    const [, attr, url] = m; n++;
    if (/^https:\/\/nuogneskanu\.lt(?!\/wp-content\/)/.test(url) && attr === 'href') { console.log('ORIGINAL SITE', rel, url); bad++; continue; }
    if (/^\//.test(url)) { console.log('ROOT-ABSOLUTE', rel, url); bad++; continue; }
    if (/^(https?:|mailto:|tel:|#|data:)/.test(url)) continue;
    const clean = url.split('#')[0].split('?')[0];
    let target = path.resolve(path.dirname(f), clean || '.');
    if (clean === '' || clean.endsWith('/') || clean === '.' || clean === './') target = path.join(target, 'index.html');
    if (!fs.existsSync(target)) { console.log('MISSING', rel, url); bad++; }
  }
  for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!html.includes(`id="${m[1]}"`)) { console.log('NO ANCHOR', rel, m[1]); bad++; }
}
for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/href="sventes\/#([^"]+)"/g))
  if (!fs.readFileSync(path.join(ROOT, 'sventes/index.html'), 'utf8').includes(`id="${m[1]}"`)) { console.log('NO ANCHOR sventes#' + m[1]); bad++; }
console.log(`${files.length} pages, ${n} links checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
