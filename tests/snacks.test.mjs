import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(resolve(root, path), 'utf8');
const data = slug => JSON.parse(read(`content/recipes/${slug}.json`));
const article = data('low-carb-snacks-filmabend');
const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);

const sportCollections = {
  'sportkueche-fuer-jeden-tag/': [
    'ofenpoulet-zitronenkartoffeln', 'dorsch-zitronenreis', 'vollkornpasta-rindshack',
    'kartoffeln-gurken-minz-quark', 'linsen-quinoa-bowl'
  ],
  'kochen-mit-zeit/': [
    'rindsentrecote-suesskartoffelpueree', 'wildlachs-quinoa-mango-randen',
    'mango-kokos-poulet', 'kuerbis-farfalle-tofu', 'rotes-linsen-dal'
  ]
};

test('All 16 recipes appear once in the overview and in each intended category', () => {
  const expected = {
    ...sportCollections,
    'low-carb/': ['mediterrane-rindhack-bowl', 'low-carb-erdbeer-vanille-cheesecake', article.slug],
    'snacks/': ['low-carb-erdbeer-vanille-cheesecake', article.slug],
    'ketogen/': ['keto-lachs-zucchini-spaghetti', 'keto-vanille-protein-cups'],
    'allgemeine-diaetrezepte/': ['maple-protein-pancakes']
  };
  expected[''] = [...new Set(Object.values(expected).flat())];
  assert.equal(expected[''].length, 16);
  for (const [category, slugs] of Object.entries(expected)) {
    const html = read(`rezepte/${category}index.html`);
    const cards = [...html.matchAll(/<article class="recipe-card".*?<\/article>/gs)].map(x => x[0]);
    assert.equal(cards.length, slugs.length, category);
    for (const slug of slugs) assert.equal(cards.filter(x => x.includes(`href="/rezepte/${slug}/"`)).length, 1);
    const nav = html.match(/<nav class="recipe-categories".*?<\/nav>/s)[0];
    const links = [...nav.matchAll(/href="\/rezepte\/([^"]*)"/g)].map(match => match[1]);
    assert.deepEqual(links.sort(), Object.keys(expected).sort(), category);
    assert.ok(!/NaN|undefined/.test(html));
  }
});

test('Sport recipes preserve source quantities, timing, nutrition, photos and tips', () => {
  for (const slug of Object.values(sportCollections).flat()) {
    const r = data(slug);
    const html = read(`rezepte/${slug}/index.html`);
    const recipe = schema(html);
    const n = r.nutritionPerServing;
    assert.equal(recipe['@type'], 'Recipe', slug);
    assert.deepEqual(recipe.recipeIngredient, r.ingredients, slug);
    assert.deepEqual(recipe.recipeInstructions.map(step => step.text), r.steps, slug);
    assert.equal(recipe.prepTime, `PT${r.prepMinutes}M`, slug);
    assert.equal(recipe.cookTime, `PT${r.cookMinutes}M`, slug);
    assert.equal(recipe.totalTime, `PT${r.prepMinutes + r.cookMinutes + r.restMinutes}M`, slug);
    assert.equal(recipe.nutrition.calories, `${n.kcal} kcal`, slug);
    assert.equal(recipe.nutrition.proteinContent, `${n.protein} g`, slug);
    assert.equal(recipe.nutrition.carbohydrateContent, `${n.carbs} g`, slug);
    assert.equal(recipe.nutrition.fatContent, `${n.fat} g`, slug);
    assert.equal(recipe.image, `https://wickisport.ch${r.image}`, slug);
    for (const path of [r.image, r.imageSmall]) {
      assert.ok(existsSync(resolve(root, path.slice(1))) && html.includes(path), path);
    }
    for (const field of ['imageAlt', 'wickiTipp', 'sportHinweis']) {
      assert.ok(r[field] && html.includes(r[field]), `${slug}: ${field}`);
    }
    assert.match(html, /<button[^>]*\bdata-print\b/, slug);
  }
});

test('Filmabend is one Article with six snacks, one bonus and working anchor targets', () => {
  const html = read(`rezepte/${article.slug}/index.html`);
  assert.equal(schema(html)['@type'], 'Article');
  assert.equal('nutrition' in schema(html), false);
  assert.equal(article.sections.filter(x => !x.bonus).length, 6);
  assert.equal(article.sections.filter(x => x.bonus).length, 1);
  for (const section of article.sections) {
    assert.ok(html.includes(`href="#${section.id}"`));
    assert.equal((html.match(new RegExp(`id="${section.id}"`, 'g')) || []).length, 1);
    assert.ok(html.includes(section.nutritionText));
    assert.equal(existsSync(resolve(root, `rezepte/${section.id}/index.html`)), false);
  }
  const overview = read('rezepte/snacks/index.html');
  assert.ok(overview.includes('BEITRAG ANSEHEN'));
  assert.ok(overview.includes('Popcornmais'), 'Article ingredients must remain searchable.');
  assert.ok(html.includes('ohne diesen Überzug'));
  assert.ok(html.includes('nicht als ketogener Snack'));
});

test('New image variants, SEO and Recipe schema are wired into existing templates', () => {
  const recipes = [data('mediterrane-rindhack-bowl'), data('low-carb-erdbeer-vanille-cheesecake')];
  for (const r of [...recipes, article, ...article.sections]) {
    for (const field of ['image', 'imageSmall']) {
      const bytes = readFileSync(resolve(root, r[field].slice(1)));
      assert.ok(bytes.length > 1000, `${r[field]} must not be empty or truncated.`);
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
      assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
    }
    assert.ok(r.imageAlt.length > 10);
    assert.equal(r.imageFit, 'contain');
    assert.ok(r.imageSmallWidth < r.imageWidth);
  }
  for (const r of recipes) {
    const html = read(`rezepte/${r.slug}/index.html`);
    const structured = schema(html);
    assert.equal(structured['@type'], 'Recipe');
    assert.deepEqual(structured.recipeIngredient, r.ingredients);
    assert.equal(structured.recipeInstructions.length, r.steps.length);
    assert.equal(structured.nutrition.calories, `${r.nutritionPerServing.kcal} kcal`);
    assert.ok(html.includes('srcset="'));
    assert.ok(html.includes(r.imageSmall));
    assert.ok(html.includes('class="recipe-contain"'));
    assert.match(read('pages.css'), /img\.recipe-contain\s*\{\s*object-fit:\s*contain/);
  }
  const css = read('pages.css');
  assert.match(css, /\.recipe-card-media\{[^}]*padding-top:75%/);
  assert.match(css, /@media\(max-width:520px\)\{\s*\.recipe-grid\{grid-template-columns:1fr\}/);
});

test('Article validation rejects duplicate anchors and missing responsive image files', () => {
  const temporary = mkdtempSync(resolve(tmpdir(), 'wicki-snacks-'));
  const copy = resolve(temporary, 'site');
  try {
    cpSync(root, copy, { recursive: true, filter: path => !path.split('/').includes('.git') });
    const path = resolve(copy, 'content/recipes/low-carb-snacks-filmabend.json');
    const candidate = structuredClone(article);
    const build = () => spawnSync(process.execPath, ['scripts/build.mjs'], { cwd: copy, encoding: 'utf8' });
    candidate.sections[1].id = candidate.sections[0].id;
    writeFileSync(path, JSON.stringify(candidate));
    assert.notEqual(build().status, 0);
    candidate.sections[1].id = article.sections[1].id;
    candidate.sections[1].imageSmall = '/assets/missing.webp';
    writeFileSync(path, JSON.stringify(candidate));
    assert.notEqual(build().status, 0);
    writeFileSync(path, JSON.stringify(article));
    const result = build();
    assert.equal(result.status, 0, result.stderr);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});
