import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const pages = JSON.parse(read('scripts/generated-files.json')).filter(route => route.endsWith('.html'));

test('Public pages restrict scripts, fonts, frames and data submission before any resource loads', () => {
  for (const file of pages) {
    const html = read(file);
    const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/i);
    assert.ok(policy && policy.index < html.indexOf('<link '), file);
    const directives = policy[1].split(';').map(part => part.trim());
    for (const deny of ["default-src 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'none'", "script-src 'self'", "font-src 'self'"]) {
      assert.ok(directives.includes(deny), file + ' missing ' + deny);
    }
    assert.equal(policy[1].includes('https://www.youtube-nocookie.com'), file === 'trainingsplan/index.html');
    assert.doesNotMatch(policy[1], /unsafe-inline|unsafe-eval/);
    assert.doesNotMatch(html, /\sstyle=|\son\w+=/i);
    assert.match(html, /<meta name="referrer" content="same-origin">/);
  }
});

test('The two font families ship with the site and do not contact Google on load', () => {
  const styles = ['style.css', 'pages.css', 'assets/trainingsplan/planner.css'].map(read).join('\n');
  assert.doesNotMatch(styles, /@import|url\(['"]?(?:https?:)?\/\//i);
  const fonts = [...styles.matchAll(/url\(['"]?(\/assets\/fonts\/[^'")]+\.woff2)/g)];
  assert.ok(fonts.length >= 2);
  for (const [,path] of fonts) assert.ok(existsSync(new URL('..' + path, import.meta.url)), path);
});

test('The privacy page links to the current provider policy and the planner links back to its explanation', () => {
  const privacy = read('datenschutz/index.html');
  assert.ok(privacy.includes('href="https://www.infomaniak.com/de/agb/datenschutzrichtlinien"'));
  assert.ok(privacy.includes('id="trainingsplaner"'));
  assert.ok(read('trainingsplan/index.html').includes('href="/datenschutz/#trainingsplaner"'));
});

test('The menu trigger precedes its links in tab order and the initial contact is directly accessible', () => {
  for (const file of pages) {
    const header = read(file).match(/<header[\s\S]*?<\/header>/)[0];
    assert.ok(header.indexOf('aria-controls="main-nav"') > -1 && header.indexOf('aria-controls="main-nav"') < header.indexOf('id="main-nav"'), file);
    assert.match(header, /href="\/coaching\/#kontakt"/);
  }
  const home = read('index.html');
  assert.match(home, /<section class="hero"><img class="hero-image" src="\/assets\/wicki-stage.jpeg"[^>]*fetchpriority="high"/);
  assert.ok(home.includes('href="/rezepte/snacks/"'));
});
