import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { resolve, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// No dependencies or server required. Commit the generated HTML with the sources.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const site = 'https://wickisport.ch';
const read = path => readFileSync(resolve(root, path), 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
const loginConfig = 'content/kundenlogin.json';
const loginPage = '/kundenlogin/';
const loginOption = process.argv[2];
required(process.argv.length === 2 || (process.argv.length === 3 && /^--kundenlogin=(vorschau|live)$/.test(loginOption)),
  'Aufruf: node scripts/build.mjs [--kundenlogin=vorschau|--kundenlogin=live]');
const loginStatus = loginOption ? loginOption.split('=')[1] : JSON.parse(read(loginConfig)).status;
required(['vorschau', 'live'].includes(loginStatus), 'Ungültiger Kundenlogin-Status.');
const loginLive = loginStatus === 'live';
const loginUrl = loginLive ? 'https://app.wickisport.ch/' : loginPage;
const offers = JSON.parse(read('content/angebote.json'));
const loginIcon = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="12" rx="2"></rect><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"></path></svg>';
const categories = [
  { slug: 'low-carb', name: 'Low Carb', kicker: 'WENIGER KOHLENHYDRATE', text: 'Ideen für Mahlzeiten mit reduziertem Kohlenhydratanteil.' },
  { slug: 'ketogen', name: 'Ketogene Rezepte', kicker: 'BEWUSST ZUSAMMENSTELLEN', text: 'Rezepte mit sehr wenig Kohlenhydraten für eine ketogene Ernährung.' },
  { slug: 'allgemeine-diaetrezepte', name: 'Allgemeine Diätrezepte', kicker: 'ABWECHSLUNG IM ALLTAG', text: 'Vielseitige Rezeptideen für eine bewusste, planbare Ernährung.' },
  { slug: 'snacks', name: 'Snacks', kicker: 'KLEINE GENUSSMOMENTE', text: 'Süsse und salzige Snack-Ideen, Desserts und Inspiration für deinen Filmabend.' },
  { slug: 'sportkueche-fuer-jeden-tag', name: 'Sportküche für jeden Tag', kicker: 'EINFACH VORBEREITET', text: 'Vom Ofenpoulet bis zur Linsen-Quinoa-Bowl findest du hier einfache Gerichte mit wenigen Zutaten und meinen Tipps zum Vorkochen.' },
  { slug: 'kochen-mit-zeit', name: 'Kochen mit Zeit – Sportlicher Genuss', kicker: 'AUS MEINER KÜCHE', text: 'Wenn du dir gerne Zeit zum Kochen nimmst, probiere Wildlachs mit Mango und Randen oder Kürbis-Farfalle mit knusprigem Tofu. Ich zeige dir, wie du sie anrichtest.' }
];
const navigation = [
  ['start', '/', 'Startseite'], ['philosophie', '/philosophie/', 'Philosophie'],
  ['ueber-mich', '/ueber-mich/', 'Über mich'], ['coaching', '/coaching/', 'Coaching'],
  ['preise', '/preise/', 'Preise'],
  ['trainingsplan', '/trainingsplan/', 'Trainingsplan'], ['wissen', '/wissen/', 'Wissen'],
  ['rezepte', '/rezepte/', 'Rezepte'], ['kundenlogin', loginUrl, 'Kundenlogin']
];
const pages = [
  { key: 'start', path: '/', title: 'Wicki Sport | Training, Ernährung & Lifestyle Schweiz', description: 'Persönliches Coaching mit Matthias Wicki: Training, Ernährung und Gewohnheiten, die in deinen Alltag passen. Entdecke Wicki Sport.' },
  { key: 'philosophie', path: '/philosophie/', title: 'Meine Philosophie | Wicki Sport', heading: 'LANGFRISTIG DENKEN.<br><em>KONSEQUENT HANDELN.</em>', intro: 'Training, Ernährung und Lifestyle gehören zusammen. Ein guter Plan berücksichtigt alle drei.', description: 'Die Philosophie von Wicki Sport: individuelles Training, alltagstaugliche Ernährung und Routinen für langfristige Entwicklung.' },
  { key: 'ueber-mich', path: '/ueber-mich/', title: 'Über Matthias Wicki | Wicki Sport', heading: 'TRAINING GEHÖRT<br><em>ZU MEINEM LEBEN.</em>', intro: 'Lerne den Menschen hinter Wicki Sport und meinen Blick auf Training und Alltag kennen.', description: 'Matthias Wicki stellt sich vor: 16 Jahre Trainingserfahrung, Alltag im Schichtdienst und der persönliche Ansatz hinter Wicki Sport.' },
  { key: 'coaching', path: '/coaching/', title: 'Coaching – Angebote & Preise | Wicki Sport', heading: 'PERSÖNLICHES <em>COACHING</em>', intro: 'Wir besprechen zuerst dein Ziel und deine Woche. Dann entscheiden wir, ob dir ein einzelner Plan hilft oder du dir regelmässige Begleitung wünschst.', description: 'Alle Preise für Trainingsplan, Ernährungsplan, Personal Training und Komplettcoaching mit Matthias Wicki. Vereinbare dein kostenloses Erstgespräch.' },
  { key: 'preise', path: '/preise/', title: 'Preisliste für Training und Ernährung | Wicki Sport', description: 'Alle fünf Angebote im Überblick, vom einzelnen Plan bis zum monatlichen Komplettcoaching mit persönlichem Kundenbereich und Coaching-App.' },
  {
    key: 'kundenlogin', path: loginPage, title: 'Kundenlogin fürs Coaching | Wicki Sport',
    heading: 'DEIN COACHING.<br><em>DEIN ZUGANG.</em>',
    intro: loginLive
      ? 'Du hast deine Einladung von mir erhalten? Hier geht es zu deinem persönlichen Coaching.'
      : 'Der Kundenbereich ist noch in Vorbereitung. Du bist schon bei mir im Coaching? Zum Start erhältst du deine persönliche Einladung direkt von mir.',
    description: 'Informationen zum Kundenlogin und zur persönlichen Einladung ins Coaching von Matthias Wicki.'
  },
  {
    key: 'trainingsplan', path: '/trainingsplan/', title: 'Trainingsplan erstellen | Wicki Sport',
    description: 'Erstelle einen Krafttrainingsplan passend zu deinem Ziel, deinem Trainingsstand, deiner verfügbaren Zeit und deinem Equipment.',
    stylesheet: '/assets/trainingsplan/planner.css?v=20261223-1', module: '/assets/trainingsplan/planner.mjs?v=20261223-1'
  },
  { key: 'wissen', path: '/wissen/', title: 'Wissen zu Training, Ernährung & Regeneration | Wicki Sport', heading: 'VERSTEHEN,<br><em>WAS DU TUST.</em>', intro: 'Entdecke meine Themen und die weiterführenden Beiträge auf Instagram.', description: 'Themen rund um Muskelaufbau, Ernährung und Regeneration. Entdecke die Wissensbeiträge von Matthias Wicki auf Instagram.' },
  { key: 'neujahr', path: '/neujahr/', title: 'Neujahrsaktion: 15 % auf dein Coaching | Wicki Sport', description: 'Starte 2027 mit Plan: Bis und mit 17. Januar 2027 erhältst du 15 % Rabatt auf Trainingsplan, Ernährungsplan, Personal Training und Komplettcoaching.', image: '/assets/og-neujahr.jpg', imageAlt: 'Matthias Wicki im Trainingsraum mit dem Text: Neujahrsaktion, 15 % Rabatt bis 17. Januar' },
  { key: 'impressum', path: '/impressum/', title: 'Impressum | Wicki Sport', heading: 'IMPRESSUM', description: 'Anbieterangaben und Kontakt zu Matthias Wicki, Wicki Sport, Bodenacker 24, 5619 Uezwil, Schweiz.' },
  { key: 'datenschutz', path: '/datenschutz/', title: 'Datenschutz | Wicki Sport', heading: 'DATENSCHUTZ', description: 'Informationen zur Bearbeitung von Personendaten auf wickisport.ch und Kontakt zum Verantwortlichen Matthias Wicki.' }
];
const template = read('templates/layout.html');
const output = new Map();
const urls = [];
function heading(label, title, intro = '', parent = null) {
  return `<section class="page-intro"><nav class="breadcrumbs" aria-label="Brotkrumennavigation"><a href="/">Startseite</a><span aria-hidden="true">/</span>${parent ? `<a href="${parent.path}">${escape(parent.name)}</a><span aria-hidden="true">/</span>` : ''}<span aria-current="page">${escape(label)}</span></nav><p class="eyebrow">WICKI SPORT / ${escape((parent?.name || label).toUpperCase())}</p><h1>${title}</h1>${intro ? `<p class="page-intro-text">${escape(intro)}</p>` : ''}</section>`;
}
function categoryCards() {
  return `<div class="category-grid">${categories.map((c, i) => `<a class="category-card category-${c.slug}" href="/rezepte/${c.slug}/"><span class="category-index" aria-hidden="true">0${i + 1}</span><div><p class="eyebrow">${c.kicker}</p><h3>${c.name}</h3><p>${c.text}</p><span class="text-link">KATEGORIE ENTDECKEN ↗</span></div></a>`).join('')}</div>`;
}
function newYearOffer(page) {
  const dates = '<time datetime="2026-12-26">26.12.2026</time> – <time datetime="2027-01-17">17.01.2027</time>';
  const label = '<span data-upcoming>Neujahrsaktion</span><span data-active hidden>Jetzt buchen</span>';
  if (page === 'start') {
    return `<a class="new-year-link" href="/neujahr/" data-new-year hidden>
      <strong>${label}</strong><span>15 % Rabatt auf alle fünf Angebote</span>
      <span class="offer-dates">${dates} <span>Zur Aktion ↗</span></span>
    </a>`;
  }
  return `<aside class="new-year-banner" data-new-year hidden aria-label="Neujahrsaktion">
    <div><p class="eyebrow">${label} <span class="offer-dates">${dates}</span></p>
      <h2>Mit 15 % Rabatt ins neue Jahr</h2>
      <p>Buche vom 26. Dezember 2026 bis und mit 17. Januar 2027 und spare 15 % auf alle fünf Angebote. Die Aktionspreise sind auf ganze Franken abgerundet. Beim Komplettcoaching gilt der Rabatt für die ersten drei Monate.</p>
    </div>
${page === 'coaching' ? '    <a href="/preise/" class="text-link">ZUR PREISÜBERSICHT <span aria-hidden="true">↗</span></a>' : ''}
  </aside>`;
}
// Aktionspreise: 15 % Rabatt, auf ganze Franken abgerundet.
const salePrice = francs => Math.floor(francs * 0.85);
const formatPrice = cents => 'CHF ' + (cents % 100 ? (cents / 100).toFixed(2) : (cents / 100) + '.–');
function offerPrice(francs, months = 1) {
  const regular = formatPrice(francs * months * 100);
  const discounted = formatPrice(salePrice(francs) * months * 100);
  return `<span class="price-amount"><strong data-regular>${regular}</strong><span data-active hidden><s><span class="visually-hidden">Regulär </span>${regular}</s> <strong><span class="visually-hidden">Aktionspreis </span>${discounted}</strong></span></span>`;
}
function priceSheet(compact) {
  const rows = offers.map(offer => {
    const { name, price, unit, summary, description, minimumMonths, app } = offer;
    required(Number.isInteger(price) && price > 0 && [name, unit, description, summary].every(nonempty), 'Ungültiges Angebot.');
    const access = app ? `
      <div class="app-benefit">
        <h3>${loginIcon} Dein persönlicher Kundenbereich mit App</h3>
        <p>${escape(app)}</p>
      </div>` : '';
    const term = minimumMonths ? `
      <div class="price-total">Gesamtpreis für die Mindestlaufzeit von ${minimumMonths}&nbsp;Monaten ${offerPrice(price, minimumMonths)}</div>
      <p class="renewal" data-active hidden>Wenn du weitermachst, zahlst du ab dem vierten Monat wieder ${formatPrice(price * 100)} pro Monat.</p>` : '';
    return `<article class="price-row"${offer.id ? ` id="${escape(offer.id)}"` : ''}>
      <h2>${escape(name)}</h2>
      <p>${escape(compact ? summary : description)}</p>
      <div class="price">${offerPrice(price)} ${escape(unit)}</div>${access}${term}
    </article>`;
  });
  return `<div class="price-sheet" id="preise">
    <div class="price-columns" aria-hidden="true"><span>Angebot</span><span data-regular>Preis</span><span data-active hidden>Aktionspreis</span></div>
    ${rows.join('\n    ')}
  </div>`;
}
const instagramChat = 'https://ig.me/m/wickisport';
function contactCard() {
  return `<div class="contact-card"><p class="eyebrow">DIREKTER KONTAKT</p><a class="button" href="${instagramChat}" target="_blank" rel="noopener">AUF INSTAGRAM SCHREIBEN ↗</a><p class="muted contact-note">Der Chat mit @wickisport öffnet sich. Für den Erstkontakt reichen dein Ziel und ein Zeitfenster.</p><span class="contact-divider">ODER PER E-MAIL</span><a class="contact-email" href="mailto:matthias@wickisport.ch">matthias@wickisport.ch</a><p class="contact-privacy">Bitte sende per Instagram oder E-Mail keine Formbilder oder Gesundheitsdaten. <a href="/datenschutz/#kontakt">Datenschutz beim Kontakt</a></p></div>`;
}
function render(page, main, schema = null) {
  const links = navigation.map(([key, path, label]) => {
    const current = page.key === key && path.startsWith('/') ? ` aria-current="${page.path === path ? 'page' : 'true'}"` : '';
    const login = key === 'kundenlogin';
    return `<a href="${path}"${current}${login ? ' class="login-link"' : ''}>${login ? loginIcon : ''}${label}</a>`;
  });
  const values = {
    TITLE: escape(page.title), DESCRIPTION: escape(page.description), URL: site + page.path,
    OG_TYPE: page.recipe ? 'article' : 'website',
    IMAGE_URL: site + (page.image || '/assets/og-wicki-sport.jpg'),
    IMAGE_ALT: escape(page.imageAlt || 'Matthias Wicki lächelnd im Trainingsraum, daneben der Schriftzug Wicki Sport'),
    FRAME_SOURCE: page.key === 'trainingsplan' ? 'https://www.youtube-nocookie.com' : "'none'",
    PAGE_KEY: page.key, NAVIGATION: links.join(''), FOOTER_NAVIGATION: links.join(''),
    MAIN: main.replace('{{CATEGORY_CARDS}}', categoryCards())
      .replace('{{NEW_YEAR}}', newYearOffer(page.key))
      .replaceAll('{{CONTACT_CARD}}', contactCard())
      .replaceAll('{{INSTAGRAM_CHAT}}', instagramChat)
      .replace('{{PRICE_SHEET}}', () => priceSheet(['preise', 'neujahr'].includes(page.key)))
      .replace('{{APP_PRIVACY_LINK}}', loginLive ? '<a href="#kundenbereich">Coaching-App</a>' : '')
      .replace('{{APP_PRIVACY}}', loginLive ? `<h2 id="kundenbereich">Coaching-App</h2><p>Dein Kundenbereich ist von dieser Website getrennt. Die App verwendet technisch notwendige Cookies für den Zugang und den Schutz der Formulare. Wie die App mit deinem Konto, Trainingsdaten, freiwilligen Formbildern und Sicherungskopien umgeht, erklärt die <a href="${loginUrl}datenschutz/">Datenschutzerklärung der Coaching-App</a>.</p>` : '')
      .replace('{{KUNDENLOGIN_URL}}', loginUrl)
      .replace('{{KUNDENLOGIN_ACTION}}', loginLive ? `<a class="button" href="${loginUrl}">ZUM KUNDENLOGIN <span aria-hidden="true">↗</span></a>` : ''),
    PAGE_ASSETS: (page.stylesheet ? `\n  <link rel="stylesheet" href="${escape(page.stylesheet)}">` : '')
      + (page.module ? `\n  <script type="module" src="${escape(page.module)}"></script>` : ''),
    STRUCTURED_DATA: schema ? `\n  <script type="application/ld+json">${json(schema)}</script>` : ''
  };
  const result = template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Unbekannter Platzhalter: ${key}`);
    return values[key];
  });
  output.set(page.path.slice(1) + 'index.html', result);
  urls.push(site + page.path);
}
for (const page of pages) {
  const label = navigation.find(([key]) => key === page.key)?.[2] || (page.key === 'impressum' ? 'Impressum' : 'Datenschutz');
  render(page, (page.heading ? heading(label, page.heading, page.intro) : '') + read(`content/pages/${page.key}.html`));
}

const reserved = new Set(categories.map(c => c.slug));
function required(condition, message) { if (!condition) throw new Error(message); }
function nonempty(value) { return typeof value === 'string' && value.trim().length > 0; }
function validateImage(item, check) {
  if (!item.image) return;
  check(/^\/assets\/[a-zA-Z0-9_./-]+\.(?:webp|jpe?g|png)$/i.test(item.image) && !item.image.includes('..'), 'Bild muss eine lokale Datei unter /assets/ sein.');
  check(existsSync(resolve(root, item.image.slice(1))), 'Bilddatei fehlt.');
  check(nonempty(item.imageAlt), 'Alternativtext für das Bild fehlt.');
  check(Number.isInteger(item.imageWidth) && item.imageWidth > 0 && Number.isInteger(item.imageHeight) && item.imageHeight > 0, 'Bildabmessungen ergänzen.');
  if (item.imageFit !== undefined) check(['cover', 'contain'].includes(item.imageFit), 'imageFit muss cover oder contain sein.');
  if (item.imageSmall !== undefined) {
    check(/^\/assets\/[a-zA-Z0-9_-]+\.(?:webp|jpe?g)$/.test(item.imageSmall) && existsSync(resolve(root, item.imageSmall.slice(1))), 'Kleine Bilddatei fehlt oder hat einen ungültigen Pfad.');
    check(Number.isInteger(item.imageSmallWidth) && item.imageSmallWidth > 0 && item.imageSmallWidth < item.imageWidth, 'Breite der kleinen Bildvariante prüfen.');
  }
}
function validateRecipe(recipe, filename) {
  const check = (condition, message) => required(condition, `${filename}: ${message}`);
  check(['draft', 'published'].includes(recipe.status), 'status muss draft oder published sein.');
  check(typeof recipe.slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(recipe.slug) && !reserved.has(recipe.slug), 'Einen eindeutigen, gültigen slug verwenden.');
  if (recipe.status === 'draft') return;
  for (const key of ['seoTitle', 'seoDescription', 'servingsLabel', 'totalTimeLabel', 'restTimeLabel', 'wickiTipp', 'sportHinweis', 'imageCaption']) if (recipe[key] !== undefined) check(nonempty(recipe[key]), `${key} muss nicht leerer Text sein.`);
  if (recipe.imageFit !== undefined) check(['cover', 'contain'].includes(recipe.imageFit), 'imageFit muss cover oder contain sein.');
  for (const key of ['title', 'description']) check(nonempty(recipe[key]), `${key} fehlt.`);
  check(Array.isArray(recipe.categories) && recipe.categories.length > 0 && recipe.categories.every(x => reserved.has(x)), 'Mindestens eine bekannte Kategorie wählen.');
  check(new Set(recipe.categories).size === recipe.categories.length, 'Kategorien nicht doppelt vergeben.');
  check(/^\d{4}-\d{2}-\d{2}$/.test(recipe.datePublished) && !Number.isNaN(Date.parse(recipe.datePublished)) && new Date(recipe.datePublished).toISOString().slice(0, 10) === recipe.datePublished, 'Gültiges Veröffentlichungsdatum als JJJJ-MM-TT ergänzen.');
  check(recipe.datePublished <= new Date().toISOString().slice(0, 10), 'Das Veröffentlichungsdatum liegt in der Zukunft.');
  check(recipe.type === undefined || ['recipe', 'article'].includes(recipe.type), 'Unbekannter Inhaltstyp.');
  validateImage(recipe, check);
  if (recipe.type === 'article') {
    check(nonempty(recipe.cardMeta), 'Kurzangabe für die Beitragskarte fehlt.');
    for (const key of ['notes', 'nutritionNote', 'image']) check(nonempty(recipe[key]), `Beitrag: ${key} fehlt.`);
    check(Array.isArray(recipe.sections) && recipe.sections.length > 0, 'Beitrag braucht Abschnitte.');
    const ids = new Set();
    for (const section of recipe.sections) {
      check(typeof section.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(section.id) && !ids.has(section.id), 'Abschnitt-ID fehlt oder ist doppelt.');
      ids.add(section.id);
      for (const key of ['title', 'description', 'nutritionText']) check(nonempty(section[key]), `Abschnitt: ${key} fehlt.`);
      for (const key of ['ingredients', 'steps']) check(Array.isArray(section[key]) && section[key].length > 0 && section[key].every(nonempty), `Abschnitt: ${key} fehlt.`);
      check(nonempty(section.image), 'Abschnittsbild fehlt.');
      validateImage(section, check);
    }
    return;
  }
  check(Number.isInteger(recipe.servings) && recipe.servings > 0, 'Portionen als positive ganze Zahl angeben.');
  for (const key of ['prepMinutes', 'cookMinutes', 'restMinutes']) check(Number.isInteger(recipe[key]) && recipe[key] >= 0, `${key} muss eine nicht negative ganze Zahl sein.`);
  check(recipe.prepMinutes + recipe.cookMinutes + recipe.restMinutes > 0, 'Gesamtzeit muss grösser als null sein.');
  const textList = list => Array.isArray(list) && list.length > 0 && list.every(nonempty);
  if (recipe.ingredientGroups !== undefined) {
    check(recipe.ingredients === undefined, 'ingredients oder ingredientGroups angeben.');
    check(Array.isArray(recipe.ingredientGroups) && recipe.ingredientGroups.length > 0, 'Zutatengruppen als nicht leere Liste angeben.');
    for (const group of recipe.ingredientGroups) {
      check(group && nonempty(group.title) && textList(group.ingredients), 'Zutatengruppe braucht einen Titel und Zutaten.');
    }
  } else check(textList(recipe.ingredients), 'ingredients als nicht leere Textliste angeben.');
  check(textList(recipe.steps), 'steps als nicht leere Textliste angeben.');
  if (recipe.stepsIntro !== undefined) check(nonempty(recipe.stepsIntro), 'stepsIntro muss Text enthalten.');
  if (recipe.notes !== undefined) check(typeof recipe.notes === 'string', 'notes muss Text sein.');
  if (recipe.detailImage !== undefined) {
    check(recipe.detailImage && nonempty(recipe.detailImage.image), 'Detailbild fehlt.');
    validateImage(recipe.detailImage, check);
  }
  const validateNutrition = n => {
    for (const key of ['kcal', 'protein', 'carbs', 'fat']) check(n && typeof n[key] === 'number' && Number.isFinite(n[key]) && n[key] >= 0, `Nährwert ${key} fehlt oder ist ungültig.`);
  };
  if (recipe.nutritionPerServing != null) {
    const n = recipe.nutritionPerServing;
    validateNutrition(n);
    check(nonempty(n.note), 'Berechnungsgrundlage der Nährwerte unter nutritionPerServing.note erklären.');
  }
  if (recipe.nutritionComparison !== undefined) {
    const comparison = recipe.nutritionComparison;
    check(comparison && Array.isArray(comparison.variants) && comparison.variants.length === 2, 'Nährwertvergleich braucht zwei Varianten.');
    for (const variant of comparison.variants) {
      check(variant && nonempty(variant.label), 'Nährwertvariante braucht eine Bezeichnung.');
      validateNutrition(variant);
    }
    check(nonempty(comparison.note), 'Berechnungsgrundlage des Nährwertvergleichs erklären.');
  }
}
const allRecipes = readdirSync(resolve(root, 'content/recipes')).filter(x => x.endsWith('.json')).sort().map(filename => {
  const recipe = JSON.parse(read(`content/recipes/${filename}`));
  validateRecipe(recipe, filename);
  return recipe;
});
required(new Set(allRecipes.map(r => r.slug)).size === allRecipes.length, 'Rezept-Slugs müssen eindeutig sein.');
const recipes = allRecipes.filter(r => r.status === 'published').sort((a, b) => b.datePublished.localeCompare(a.datePublished) || a.title.localeCompare(b.title, 'de-CH'));
const totalMinutes = r => r.prepMinutes + r.cookMinutes + r.restMinutes;
const categoryName = slug => categories.find(c => c.slug === slug).name;
const formatNumber = number => new Intl.NumberFormat('de-CH', { maximumFractionDigits: 1 }).format(number);
function recipeImage(r, hero = false, detail = false) {
  const responsive = r.imageSmall ? ` srcset="${escape(r.imageSmall)} ${r.imageSmallWidth}w, ${escape(r.image)} ${r.imageWidth}w" sizes="${hero || detail ? '(max-width: 760px) 88vw, 46vw' : '(max-width: 520px) 88vw, (max-width: 1100px) 43vw, 28vw'}"` : '';
  return r.image ? `<img src="${escape(r.image)}"${responsive} width="${r.imageWidth}" height="${r.imageHeight}" alt="${escape(r.imageAlt)}"${r.imageFit === 'contain' ? ' class="recipe-contain"' : ''} ${hero ? 'fetchpriority="high"' : 'loading="lazy"'}>` : `<div class="recipe-without-photo" aria-hidden="true"><span>W.</span><small>WICKI SPORT / REZEPTE</small></div>`;
}
function recipeIngredients(r) {
  return r.ingredientGroups ? r.ingredientGroups.flatMap(group => group.ingredients) : r.ingredients;
}
function recipeIngredientList(r) {
  const list = ingredients => `<ul class="ingredient-list">${ingredients.map(i => `<li>${escape(i)}</li>`).join('')}</ul>`;
  return r.ingredientGroups ? r.ingredientGroups.map(group => `<h3 class="ingredient-group-title">${escape(group.title)}</h3>${list(group.ingredients)}`).join('') : list(r.ingredients);
}
function recipeCard(r) {
  const terms = [r.title, r.description, ...(r.tags || []), ...(recipeIngredients(r) || r.sections.flatMap(s => [s.title, ...s.ingredients])), ...r.categories.map(categoryName)];
  if (terms.some(term => /zucchini|zucchetti/i.test(term))) terms.push('Zucchetti', 'Zucchini');
  const search = terms.join(' ');
  const meta = r.type === 'article' ? escape(r.cardMeta) : `${escape(r.totalTimeLabel || `${totalMinutes(r)} Min.`)} gesamt <span aria-hidden="true">·</span> ${escape(r.servingsLabel || `${r.servings} ${r.servings === 1 ? 'Portion' : 'Portionen'}`)}`;
  return `<article class="recipe-card" data-recipe-card data-search="${escape(search)}"><a href="/rezepte/${r.slug}/" class="recipe-card-link"><div class="recipe-card-media">${recipeImage(r)}</div><div class="recipe-card-body"><p class="recipe-category">${r.categories.map(categoryName).map(escape).join(' · ')}</p><h3>${escape(r.title)}</h3><p>${escape(r.description)}</p><p class="recipe-meta">${meta}</p><span class="text-link">${r.type === 'article' ? 'BEITRAG' : 'REZEPT'} ANSEHEN ↗</span></div></a></article>`;
}
function categoryNavigation(selected) {
  const links = [{ slug: '', name: 'Alle Rezepte' }, ...categories];
  return `<nav class="recipe-categories" aria-label="Rezeptkategorien">${links.map(c => `<a href="/rezepte/${c.slug ? c.slug + '/' : ''}"${c.slug === selected ? ' aria-current="page"' : ''}>${escape(c.name)}</a>`).join('')}</nav>`;
}
function recipeIndex(category = null) {
  const list = category ? recipes.filter(r => r.categories.includes(category.slug)) : recipes;
  const title = category ? category.name : 'Rezepte';
  const intro = category ? category.text : 'Entdecke meine Sportküche für jeden Tag, Gerichte zum Geniessen, Low Carb, ketogene Rezepte und Snacks. Suche nach Zutaten oder wähle eine Kategorie.';
  const main = heading(title, category ? escape(category.name.toUpperCase()) : 'DEINE KÜCHE.<br><em>DEINE REZEPTE.</em>', intro, category ? { path: '/rezepte/', name: 'Rezepte' } : null)
    + `<section class="section recipe-collection" aria-labelledby="collection-title">${categoryNavigation(category?.slug || '')}<div class="collection-heading"><h2 id="collection-title">${category ? 'REZEPTE IN DIESER KATEGORIE' : 'DIE REZEPTSAMMLUNG'}</h2><p class="recipe-count" data-recipe-count role="status" aria-live="polite">${list.length} ${list.length === 1 ? 'Rezept' : 'Rezepte'}</p></div>`
    + (list.length ? `<form class="recipe-search" role="search" data-recipe-search hidden><label for="recipe-query">Rezepte oder Zutaten suchen${category ? ' – in dieser Kategorie' : ''}</label><div><input id="recipe-query" name="q" type="search" autocomplete="off" placeholder="${category ? 'Rezept oder Zutat' : 'Zum Beispiel Skyr, Tofu oder Zucchetti'}" aria-controls="recipe-grid"><button type="reset" class="button button-outline">Zurücksetzen</button></div></form><div class="recipe-grid" id="recipe-grid">${list.map(recipeCard).join('')}</div><p class="search-empty" data-search-empty hidden>Kein passendes Rezept gefunden. Versuche einen anderen Suchbegriff${category ? ' oder wähle «Alle Rezepte»' : ''}.</p>`
      : `<div class="collection-empty"><span class="empty-mark" aria-hidden="true">W.</span><div><p class="eyebrow">SCHRITT FÜR SCHRITT</p><h3>${category ? 'DAS ERSTE REZEPT FOLGT.' : 'HIER ENTSTEHT ETWAS GUTES.'}</h3><p>${category ? `Die Sammlung für ${escape(category.name)} wächst nach und nach. Sobald ein Rezept veröffentlicht ist, findest du es hier mit Zutaten und Zubereitung.` : 'Diese Sammlung wächst mit neuen Rezepten aus meiner Küche. Du findest hier künftig Zutaten, Zubereitung und praktische Hinweise für deinen Alltag.'}</p><a class="text-link" href="${category ? '/rezepte/' : '/coaching/#kontakt'}">${category ? 'ALLE KATEGORIEN ANSEHEN' : 'FRAGEN ZUR ERNÄHRUNG? SCHREIB MIR'} ↗</a></div></div>`)
    + `</section>${category ? '' : `<section class="section category-overview" aria-labelledby="category-title"><p class="eyebrow">DEIN EINSTIEG</p><h2 id="category-title">DEINE KATEGORIEN.<br><em>DEINE AUSWAHL.</em></h2>${categoryCards()}</section>`}`;
  const schema = list.length ? {
    '@context': 'https://schema.org', '@type': 'ItemList', name: title,
    itemListElement: list.map((r, index) => ({ '@type': 'ListItem', position: index + 1, url: `${site}/rezepte/${r.slug}/` }))
  } : null;
  const cover = list.find(r => r.image);
  render({ key: 'rezepte', path: `/rezepte/${category ? category.slug + '/' : ''}`, title: `${title} | Wicki Sport`, description: intro, image: cover?.image, imageAlt: cover?.imageAlt }, main, schema);
}
recipeIndex();
categories.forEach(recipeIndex);

function renderArticle(r) {
  const sections = r.sections.map((s, i) => `<section class="recipe-notes" id="${s.id}" aria-labelledby="${s.id}-title"><p class="eyebrow">${s.bonus ? 'ZUSÄTZLICHE KOMBINATION' : `SNACK ${i + 1}`}</p><h2 id="${s.id}-title">${escape(s.title)}</h2><div class="recipe-detail-top"><div class="recipe-cover">${recipeImage(s, false, true)}${s.imageCaption ? `<p class="nutrition-note">${escape(s.imageCaption)}</p>` : ''}</div><div><p>${escape(s.description)}</p>${s.portion ? `<p><strong>Portionen:</strong> ${escape(s.portion)}</p>` : ''}${s.time ? `<p><strong>Zubereitungszeit:</strong> ${escape(s.time)}</p>` : ''}<h3>ZUTATEN</h3><ul class="ingredient-list">${s.ingredients.map(x => `<li>${escape(x)}</li>`).join('')}</ul></div></div><h3>ZUBEREITUNG</h3><ol class="recipe-steps">${s.steps.map(x => `<li>${escape(x)}</li>`).join('')}</ol><p><strong>Ungefähre Nährwerte pro angegebener Menge:</strong> ${escape(s.nutritionText)}</p>${s.note ? `<p class="nutrition-note">${escape(s.note)}</p>` : ''}</section>`).join('');
  const main = `<article class="recipe-detail">${heading(r.title, escape(r.title.toUpperCase()), r.description, { path: '/rezepte/snacks/', name: 'Snacks' })}<div class="section recipe-body"><div class="recipe-detail-top"><div class="recipe-cover">${recipeImage(r, true)}</div><div class="recipe-facts"><p class="eyebrow">AUS DER WICKI-SPORT-KÜCHE</p><div class="recipe-categories">${r.categories.map(c => `<a href="/rezepte/${c}/">${categoryName(c)}</a>`).join('')}</div><p>${escape(r.notes)}</p><nav aria-label="Snack-Ideen in diesem Beitrag"><ul class="ingredient-list">${r.sections.map(s => `<li><a href="#${s.id}">${escape(s.title)}</a></li>`).join('')}</ul></nav><button class="button button-outline" type="button" data-print hidden>BEITRAG DRUCKEN</button></div></div>${sections}<aside class="recipe-notes"><h2>HINWEIS ZU DEN NÄHRWERTEN</h2><p>${escape(r.nutritionNote)}</p></aside><a class="text-link" href="/rezepte/snacks/">← ZURÜCK ZU DEN SNACKS</a></div></article>`;
  // A collection is an editorial Article, not one recipe with a fictitious total yield.
  const schema = { '@context': 'https://schema.org', '@type': 'Article', headline: r.title, description: r.description, datePublished: r.datePublished, author: { '@type': 'Person', name: 'Matthias Wicki' }, url: `${site}/rezepte/${r.slug}/`, image: site + r.image, keywords: (r.tags || []).join(', ') };
  render({ key: 'rezepte', path: `/rezepte/${r.slug}/`, title: r.seoTitle || `${r.title} | Wicki Sport`, description: r.seoDescription || r.description, image: r.image, imageAlt: r.imageAlt, recipe: true }, main, schema);
}

function renderNutritionComparison(comparison) {
  if (!comparison) return '';
  const fields = [['Kalorien', 'kcal', 'kcal'], ['Protein', 'protein', 'g'], ['Kohlenhydrate', 'carbs', 'g'], ['Fett', 'fat', 'g']];
  const columns = comparison.variants.map(variant => `<th scope="col">${escape(variant.label)}</th>`).join('');
  const rows = fields.map(([label, key, unit]) => `<tr><th scope="row">${label}</th>${comparison.variants.map(variant => `<td>${formatNumber(variant[key])} ${unit}</td>`).join('')}</tr>`).join('');
  return `<aside class="recipe-nutrition" aria-labelledby="nutrition-comparison-title"><h2 id="nutrition-comparison-title">NÄHRWERTE PRO REZEPT</h2><p>${escape(comparison.note)}</p><table class="nutrition-comparison"><thead><tr><th scope="col">Nährwerte</th>${columns}</tr></thead><tbody>${rows}</tbody></table></aside>`;
}

for (const r of recipes) {
  if (r.type === 'article') { renderArticle(r); continue; }
  const n = r.nutritionPerServing;
  const nutrition = n ? `<aside class="recipe-nutrition" aria-labelledby="nutrition-title"><h2 id="nutrition-title">NÄHRWERTE PRO PORTION</h2><p>Berechnete Näherungswerte für ${r.servings} ${r.servings === 1 ? 'Portion' : 'Portionen'} pro Rezept. Produkte und Portionsgrössen können die Werte verändern.</p><dl>${[['Energie', n.kcal, 'kcal'], ['Protein', n.protein, 'g'], ['Kohlenhydrate', n.carbs, 'g'], ['Fett', n.fat, 'g']].map(([label, value, unit]) => `<div><dt>${label}</dt><dd>${formatNumber(value)} ${unit}</dd></div>`).join('')}</dl><p class="nutrition-note">${escape(n.note)}</p></aside>` : '';
  const notes = [
    r.notes ? `<p>${escape(r.notes)}</p>` : '',
    r.wickiTipp ? `<h3>Wicki Sport Tipp</h3><p>${escape(r.wickiTipp)}</p>` : '',
    r.sportHinweis ? `<h3>Für deinen Sportalltag</h3><p>${escape(r.sportHinweis)}</p>` : ''
  ].join('');
  const caption = r.imageCaption ? `<p class="nutrition-note">${escape(r.imageCaption)}</p>` : '';
  const stepsIntro = r.stepsIntro ? `<p>${escape(r.stepsIntro)}</p>` : '';
  const main = `<article class="recipe-detail">${heading(r.title, escape(r.title.toUpperCase()), r.description, { path: '/rezepte/', name: 'Rezepte' })}<div class="section recipe-body"><div class="recipe-detail-top"><div class="recipe-cover">${recipeImage(r, true)}${caption}</div><div class="recipe-facts"><p class="eyebrow">AUS DER WICKI-SPORT-KÜCHE</p><div class="recipe-categories">${r.categories.map(c => `<a href="/rezepte/${c}/">${categoryName(c)}</a>`).join('')}</div><dl><div><dt>Portionen</dt><dd>${escape(r.servingsLabel || r.servings)}</dd></div><div><dt>Vorbereitung</dt><dd>${r.prepMinutes} Min.</dd></div><div><dt>Koch-/Backzeit</dt><dd>${r.cookMinutes} Min.</dd></div>${r.restMinutes ? `<div><dt>Ruhe-/Kühlzeit</dt><dd>${escape(r.restTimeLabel || `${r.restMinutes} Min.`)}</dd></div>` : ''}<div><dt>Gesamtzeit</dt><dd>${escape(r.totalTimeLabel || `${totalMinutes(r)} Min.`)}</dd></div></dl><p>Von Matthias Wicki · <time datetime="${r.datePublished}">${new Intl.DateTimeFormat('de-CH', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(r.datePublished))}</time></p><button class="button button-outline" type="button" data-print hidden>REZEPT DRUCKEN</button></div></div><div class="recipe-instructions"><section aria-labelledby="ingredients-title"><p class="eyebrow">DAS BRAUCHST DU</p><h2 id="ingredients-title">ZUTATEN</h2>${recipeIngredientList(r)}</section><section aria-labelledby="steps-title"><p class="eyebrow">SCHRITT FÜR SCHRITT</p><h2 id="steps-title">ZUBEREITUNG</h2>${stepsIntro}<ol class="recipe-steps">${r.steps.map(s => `<li>${escape(s)}</li>`).join('')}</ol>${r.detailImage ? `<div class="recipe-cover recipe-detail-image">${recipeImage(r.detailImage, false, true)}</div>` : ''}</section></div>${notes ? `<aside class="recipe-notes"><h2>GUT ZU WISSEN</h2>${notes}</aside>` : ''}${renderNutritionComparison(r.nutritionComparison)}${nutrition}<a class="text-link" href="/rezepte/">← ZURÜCK ZU DEN REZEPTEN</a></div></article>`;
  // Use only supplied recipe facts. No ratings, medical claims or invented nutrition.
  const schema = {
    '@context': 'https://schema.org', '@type': 'Recipe', name: r.title, description: r.description,
    author: { '@type': 'Person', name: 'Matthias Wicki' }, datePublished: r.datePublished,
    url: `${site}/rezepte/${r.slug}/`, recipeYield: r.servingsLabel || `${r.servings} Portion${r.servings === 1 ? '' : 'en'}`,
    prepTime: `PT${r.prepMinutes}M`, cookTime: `PT${r.cookMinutes}M`, totalTime: `PT${totalMinutes(r)}M`,
    recipeCategory: r.categories.map(categoryName),
    recipeIngredient: recipeIngredients(r), recipeInstructions: r.steps.map(text => ({ '@type': 'HowToStep', text })),
    keywords: [...r.categories.map(categoryName), ...(r.tags || [])].join(', ')
  };
  const images = [r.image, r.detailImage?.image].filter(Boolean).map(image => site + image);
  if (images.length) schema.image = images.length === 1 ? images[0] : images;
  if (n) schema.nutrition = { '@type': 'NutritionInformation', servingSize: '1 Portion', calories: `${n.kcal} kcal`, proteinContent: `${n.protein} g`, carbohydrateContent: `${n.carbs} g`, fatContent: `${n.fat} g` };
  render({ key: 'rezepte', path: `/rezepte/${r.slug}/`, title: r.seoTitle || `${r.title} | Wicki Sport`, description: r.seoDescription || r.description, image: r.image, imageAlt: r.imageAlt, recipe: true }, main, schema);
}

output.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url => `  <url><loc>${escape(url)}</loc></url>`).join('\n')}\n</urlset>\n`);
const generatedManifest = resolve(root, 'scripts/generated-files.json');
const previous = existsSync(generatedManifest) ? JSON.parse(readFileSync(generatedManifest, 'utf8')) : [];
for (const path of previous) {
  // Only remove tracked generator output, never source files or arbitrary paths.
  required(typeof path === 'string' && !path.includes('..') && !path.startsWith('/') && (path === 'index.html' || path === 'sitemap.xml' || path === 'trainingsplan/index.html' || path === 'kundenlogin/index.html' || /^(?:philosophie|ueber-mich|coaching|preise|neujahr|wissen|rezepte|impressum|datenschutz)\/(?:[a-z0-9-]+\/)?index\.html$/.test(path)), 'Ungültiger Pfad im Ausgabeverzeichnis.');
  if (!output.has(path) && existsSync(resolve(root, path))) unlinkSync(resolve(root, path));
}
for (const [path, text] of output) {
  const target = resolve(root, path);
  required(!relative(root, target).startsWith('..' + sep), 'Ausgabe ausserhalb des Projekts.');
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text.endsWith('\n') ? text : text + '\n');
}
writeFileSync(generatedManifest, JSON.stringify([...output.keys()].sort(), null, 2) + '\n');
if (loginOption) writeFileSync(resolve(root, loginConfig), JSON.stringify({ status: loginStatus }, null, 2) + '\n');
console.log(`${urls.length} Seiten erstellt; ${recipes.length} veröffentlichte Rezepte, ${allRecipes.length - recipes.length} Entwürfe.`);
