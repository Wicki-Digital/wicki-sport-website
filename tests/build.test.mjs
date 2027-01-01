import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
test('Customer login can go live and return to the invitation page without gating the planner', t => {
  const root = mkdtempSync(resolve(tmpdir(), 'wicki-kundenlogin-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(project, root, { recursive: true, filter: path => !path.split('/').includes('.git') });
  const read = path => readFileSync(resolve(root, path), 'utf8');
  const build = (...args) => spawnSync(process.execPath, ['scripts/build.mjs', ...args], { cwd: root, encoding: 'utf8' });
  const checkBuild = (url, ...args) => {
    const result = build(...args);
    assert.equal(result.status, 0, result.stderr);
    const pages = JSON.parse(read('scripts/generated-files.json')).filter(path => path.endsWith('.html'));
    assert.ok(pages.includes('kundenlogin/index.html'), 'Bookmarks need a permanent access page.');
    assert.ok(pages.includes('preise/index.html'), 'The banner needs a dedicated price page.');
    for (const path of pages) {
      const html = read(path);
      for (const nav of ['id="main-nav"', 'class="footer-nav"']) {
        const links = html.match(new RegExp('<nav ' + nav + '.*?</nav>', 's'))[0];
        assert.ok(links.includes('href="' + url + '"') && links.includes('Kundenlogin'), path + ' ' + nav);
        assert.match(links, /href="\/preise\/"[^>]*>Preise<\/a>/);
      }
      if (url === '/kundenlogin/') assert.ok(!html.includes('app.wickisport.ch'), path);
    }
    const main = path => read(path + '/index.html').match(/<main\b.*?<\/main>/s)[0];
    assert.ok(main('coaching').includes('href="' + url + '"'));
    if (url.startsWith('https:')) assert.ok(main('datenschutz').includes('href="' + url + 'datenschutz/"'));
    assert.match(main('trainingsplan'), /<form [^>]*id="planner-form"/);
    const access = main('kundenlogin');
    assert.doesNotMatch(access, /<form\b|<input\b/);
    assert.match(access, /href="(?:mailto:matthias@wickisport\.ch|\/coaching\/#kontakt)/);
    assert.match(access, /href="\/trainingsplan\/"/);
    if (url === '/kundenlogin/') {
      assert.match(access, /Einladung/i);
      assert.match(access, /\bbald\b|in Vorbereitung|noch nicht/i);
    } else {
      assert.ok(access.includes('href="' + url + '"'), 'People with a bookmark can open the app.');
      assert.doesNotMatch(access, /\bbald\b|in Vorbereitung|noch nicht/i);
    }
  };
  checkBuild('/kundenlogin/', '--kundenlogin=vorschau');
  checkBuild('https://app.wickisport.ch/', '--kundenlogin=live');
  checkBuild('https://app.wickisport.ch/');
  checkBuild('/kundenlogin/', '--kundenlogin=vorschau');
  assert.notEqual(build('--kundenlogin=https://example.org/').status, 0);
  checkBuild('/kundenlogin/');
});

test('The banner and both home links open the dedicated price page without a fragment', () => {
  const read = path => readFileSync(resolve(project, path), 'utf8');
  const home = read('index.html').match(/<main\b.*?<\/main>/s)[0];
  assert.match(home, /class="new-year-link" href="\/neujahr\/" data-new-year hidden/);
  assert.equal((home.match(/href="\/preise\/"/g) || []).length, 2);
  assert.match(read('sitemap.xml'), /<loc>https:\/\/wickisport.ch\/neujahr\/<\/loc>/);
  assert.match(read('sitemap.xml'), /<loc>https:\/\/wickisport.ch\/preise\/<\/loc>/);
  assert.match(read('coaching/index.html'), /<div class="price-sheet" id="preise">/);
});

for (const route of ['coaching', 'preise']) test(route + ' shows all prices, minimum term and included app login', () => {
  const read = path => readFileSync(resolve(project, path), 'utf8');
  const page = read(route + '/index.html');
  assert.match(page, /id="preise"/);
  assert.match(page, /26\. Dezember 2026 bis und mit 17\. Januar 2027/);
  assert.match(page, /ersten drei Monate/);
  assert.match(page, /ab dem vierten Monat wieder CHF 189\.–/);
  assert.match(page, /id="komplettcoaching">\s*<h2>Komplettcoaching<\/h2>/);
  const rows = [...page.matchAll(/<article class="price-row"[^>]*>([\s\S]+?)<\/article>/g)].map(m => m[1]);
  assert.equal(rows.length, 5);
  assert.match(rows[4], /eigenes Login für die Coaching-App/);
  assert.match(rows[4], /persönlicher Kundenbereich mit App/);
  assert.match(rows[4], /Training und Ernährung/);
  assert.match(rows[4], /Fortschritte/);
  assert.doesNotMatch(rows.slice(0,4).join(''), /Coaching-App/);
  assert.match(rows[3], /Gym/);
  const amounts = rows.map(row => [
    row.match(/<h2>(.*?)<\/h2>/)[1],
    ...Array.from(row.matchAll(/<strong data-regular>CHF (.*?)<\/strong>/g), match => match[1]),
    ...Array.from(row.matchAll(/Aktionspreis <\/span>CHF (.*?)<\/strong>/g), match => match[1])
  ]);
  assert.deepEqual(amounts, [
    ['Trainingsplan', '99.–', '84.–'],
    ['Ernährungsplan', '119.–', '101.–'],
    ['Training &amp; Ernährung', '179.–', '152.–'],
    ['Personal Training', '80.–', '68.–'],
    ['Komplettcoaching', '189.–', '567.–', '160.–', '480.–']
  ]);
});

test('The generated training planner is discoverable and loads its own assets', t => {
  const root = mkdtempSync(resolve(tmpdir(), 'wicki-trainingsplan-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(project, root, { recursive: true, filter: path => !path.split('/').includes('.git') });
  const read = path => readFileSync(resolve(root, path), 'utf8');
  const build = () => spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: root, encoding: 'utf8' });

  const firstBuild = build();
  assert.equal(firstBuild.status, 0, firstBuild.stderr);
  assert.ok(existsSync(resolve(root, 'trainingsplan/index.html')), 'The training planner route was not generated.');
  const subsequentBuild = build();
  assert.equal(subsequentBuild.status, 0, subsequentBuild.stderr);

  const planner = read('trainingsplan/index.html');
  assert.match(planner, /rel="canonical" href="https:\/\/wickisport\.ch\/trainingsplan\/"/);
  assert.match(planner, /rel="stylesheet" href="\/assets\/trainingsplan\/planner\.css(?:\?[^"]+)?"/);
  assert.match(planner, /type="module" src="\/assets\/trainingsplan\/planner\.mjs(?:\?[^"]+)?"/);
  assert.equal(Array.from(planner.matchAll(/<h1\b/g)).length, 1);
  assert.match(planner, /href="\/trainingsplan\/" aria-current="page"/);
  assert.match(read('sitemap.xml'), /<loc>https:\/\/wickisport\.ch\/trainingsplan\/<\/loc>/);

  const home = read('index.html');
  assert.match(home, /id="main-nav"[^>]*>[^\n]*href="\/trainingsplan\/"/);
  assert.match(home, /class="footer-nav"[^>]*>[^\n]*href="\/trainingsplan\/"/);
  assert.doesNotMatch(home, /\/assets\/trainingsplan\//);
  assert.match(read('coaching/index.html'), /<main[\s\S]*href="\/trainingsplan\/"[\s\S]*<\/main>/);
});

test('Recipe lifecycle: draft, publish, multiple categories, safe text, nutrition, unpublish', () => {
  const temporary = mkdtempSync(resolve(tmpdir(), 'wicki-recipes-'));
  const root = resolve(temporary, 'site');
  try {
    cpSync(project, root, { recursive: true, filter: path => !path.split('/').includes('.git') });
    const read = path => readFileSync(resolve(root, path), 'utf8');
    const save = recipe => writeFileSync(resolve(root, 'content/recipes/test-recipe.json'), JSON.stringify(recipe));
    const build = () => spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: root, encoding: 'utf8' });
    const recipe = {
      status: 'draft', slug: 'test-recipe', title: 'Vanille <script>alert(1)</script>',
      description: 'Test mit Hüttenkäse & Vanille', categories: ['low-carb', 'ketogen'],
      datePublished: '2026-01-02', servings: 2, prepMinutes: 10, cookMinutes: 0, restMinutes: 60,
      image: '', imageAlt: '', ingredients: ['100 g Hüttenkäse', '1 TL Vanille'],
      steps: ['Alles mischen.', 'Kühlen.'], notes: '', nutritionPerServing: null
    };
    save(recipe);
    assert.equal(build().status, 0);
    assert.equal(existsSync(resolve(root, 'rezepte/test-recipe/index.html')), false);
    assert.ok(!read('rezepte/index.html').includes('test-recipe'));
    recipe.status = 'published';
    save(recipe);
    let result = build();
    assert.equal(result.status, 0, result.stderr);
    const detail = read('rezepte/test-recipe/index.html');
    assert.ok(detail.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!detail.includes('<script>alert(1)</script>'));
    assert.ok(detail.includes('70 Min.'));
    for (const path of ['rezepte/index.html', 'rezepte/low-carb/index.html', 'rezepte/ketogen/index.html', 'sitemap.xml']) assert.ok(read(path).includes('/rezepte/test-recipe/'));
    assert.ok(!read('rezepte/allgemeine-diaetrezepte/index.html').includes('/rezepte/test-recipe/'));
    const schema = JSON.parse(detail.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(schema.totalTime, 'PT70M');
    assert.equal(schema.recipeInstructions.length, 2);
    assert.equal('nutrition' in schema, false);
    assert.equal('image' in schema, false);
    recipe.nutritionPerServing = { kcal: 100, protein: 10, carbs: 5, fat: 4, note: 'Testberechnung.' };
    save(recipe);
    assert.equal(build().status, 0);
    assert.ok(read('rezepte/test-recipe/index.html').includes('NÄHRWERTE PRO PORTION'));
    recipe.categories = ['unknown'];
    save(recipe);
    assert.notEqual(build().status, 0, 'Unknown category must block output.');
    recipe.categories = ['low-carb'];
    recipe.servings = 0;
    save(recipe);
    assert.notEqual(build().status, 0, 'Zero servings must block output.');
    recipe.servings = 2;
    recipe.status = 'draft';
    save(recipe);
    assert.equal(build().status, 0);
    assert.equal(existsSync(resolve(root, 'rezepte/test-recipe/index.html')), false);
    assert.ok(!read('sitemap.xml').includes('/rezepte/test-recipe/'));
    assert.ok(!read('rezepte/index.html').includes('/rezepte/test-recipe/'));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

test('Pancakes display ingredient groups, total recipe nutrition, and two recipe images', () => {
  const read = path => readFileSync(resolve(project, path), 'utf8');
  const slug = 'maple-protein-pancakes';
  const recipe = JSON.parse(read(`content/recipes/${slug}.json`));
  const html = read(`rezepte/${slug}/index.html`);
  const structured = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);

  assert.match(html, /<h3 class="ingredient-group-title">Für den Teig<\/h3>.*<h3 class="ingredient-group-title">Toppings<\/h3>/s);
  assert.deepEqual(structured.recipeIngredient, recipe.ingredientGroups.flatMap(group => group.ingredients));
  assert.match(html, /<th scope="col">Nur Pancakes<\/th><th scope="col">Mit Toppings<\/th>/);
  assert.match(html, /<th scope="row">Kalorien<\/th><td>850 kcal<\/td><td>1[’']210 kcal<\/td>/);
  assert.match(html, /<th scope="row">Protein<\/th><td>52 g<\/td><td>71 g<\/td>/);
  assert.match(html, /<th scope="row">Kohlenhydrate<\/th><td>105 g<\/td><td>150 g<\/td>/);
  assert.match(html, /<th scope="row">Fett<\/th><td>26 g<\/td><td>37 g<\/td>/);
  assert.equal(structured.nutrition.calories, '605 kcal');
  assert.equal(structured.nutrition.proteinContent, '35.5 g');
  assert.doesNotMatch(html, /speck|bacon/i);
  assert.equal(existsSync(resolve(project, 'rezepte/maple-bacon-protein-pancakes/index.html')), false);
  assert.deepEqual(structured.image, [recipe.image, recipe.detailImage.image].map(image => `https://wickisport.ch${image}`));
  assert.ok(html.includes(recipe.imageSmall));
  assert.ok(html.includes(recipe.detailImage.image));
  assert.match(read('rezepte/allgemeine-diaetrezepte/index.html'), /data-search="[^\"]*50 g Heidelbeeren[^\"]*"/);
  assert.ok(read('sitemap.xml').includes(`/rezepte/${slug}/`));
});

test('The campaign page shows the offer, all prices and the Instagram chat as first contact', () => {
  const read = path => readFileSync(resolve(project, path), 'utf8');
  const page = read('neujahr/index.html');
  assert.match(page, /og-neujahr\.jpg/);
  assert.equal([...page.matchAll(/<article class="price-row"/g)].length, 5);
  assert.match(page, /bis und mit 17\. Januar 2027/);
  assert.match(page, /data-ended hidden/);
  const card = page.match(/<div class="contact-card">.*?<\/div>/s)[0];
  assert.ok(card.indexOf('https://ig.me/m/wickisport') < card.indexOf('mailto:matthias@wickisport.ch'));
  assert.match(read('index.html'), /og-wicki-sport\.jpg/);
});
