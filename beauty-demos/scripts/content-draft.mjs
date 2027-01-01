// scripts/content-draft.mjs
// Черновой content/{slug}.json из research/{slug}.md и data/photos.md.
// Запуск: node scripts/content-draft.mjs --limit 5

import fs from 'fs';

const argv = process.argv.slice(2);
const li = argv.indexOf('--limit');
const LIMIT = li >= 0 ? Number(argv[li + 1]) || 5 : 9999;

function loadCsvSlugs() {
  return fs.readFileSync('data/businesses.csv', 'utf8')
    .split(/\r?\n/).slice(1).filter(Boolean)
    .map(r => r.split(',')[0].trim()).filter(Boolean);
}
function getSection(txt, name) {
  const re = new RegExp(`## ${name}\\n([\\s\\S]*?)(?=\\n## |$)`);
  const m = txt.match(re);
  return m ? m[1].trim() : '';
}
function firstLine(s) { return (s || '').split(/\n/).map(x=>x.trim()).filter(Boolean)[0] || ''; }
function parseServices(section) {
  const groups = [];
  let current = null;
  for (const line of section.split(/\n/)) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('- ')) {
      if (!current) current = { title: 'Услуги', items: [] };
      const name = t.replace(/^-\s*/, '');
      const priceMatch = name.match(/(\d[\d\s]*(?:[–-]\d[\d\s]*)?\s*₽)/);
      const price = priceMatch ? priceMatch[1].replace(/\s+/g, ' ') : 'уточняйте по телефону';
      const cleanName = name.replace(/\s*—\s*.*/, '').trim() || name;
      current.items.push({ name: cleanName, desc: name, price });
    } else if (t.endsWith(':')) {
      if (current && current.items.length) groups.push(current);
      current = { title: t.replace(/:$/, ''), items: [] };
    }
  }
  if (current && current.items.length) groups.push(current);
  if (!groups.length) groups.push({ title: 'Услуги', items: [{ name: 'Услуги', desc: '', price: 'уточняйте по телефону' }] });
  return groups;
}
function photosForSlug(slug) {
  if (!fs.existsSync('data/photos.md')) return [];
  const txt = fs.readFileSync('data/photos.md', 'utf8');
  const m = txt.match(new RegExp(`## ${slug}\\n([\\s\\S]*?)(?=\\n## |$)`));
  if (!m) return [];
  return [...m[1].matchAll(/https?:\/\/\S+/g)].map(x => x[0]);
}

const slugs = loadCsvSlugs();
let done = 0;
for (const slug of slugs) {
  if (done >= LIMIT) break;
  if (fs.existsSync(`content/${slug}.json`)) { console.log('skip (exists):', slug); continue; }
  if (!fs.existsSync(`research/${slug}.md`)) { console.log('skip (no research):', slug); continue; }
  const txt = fs.readFileSync(`research/${slug}.md`, 'utf8');
  const name = firstLine(getSection(txt, 'Название'));
  const city = firstLine(getSection(txt, 'Город'));
  const address = firstLine(getSection(txt, 'Адрес'));
  const phone = firstLine(getSection(txt, 'Телефон'));
  const hours = firstLine(getSection(txt, 'Часы работы'));
  const ratingLine = firstLine(getSection(txt, 'Рейтинг'));
  const servicesSection = getSection(txt, 'Услуги и цены');
  const serviceGroups = parseServices(servicesSection);
  const photos = photosForSlug(slug);
  const ratingMatch = ratingLine.match(/([\d.,]+)/);
  const content = {
    slug,
    name: name || slug,
    orgType: '',
    niche: 'салон красоты',
    city: city || '',
    address: address || '',
    phones: phone && phone !== 'телефон не указан' ? [{ display: phone, href: 'tel:' + phone.replace(/[^\d+]/g, '') }] : [],
    hours: hours || '',
    rating: { value: ratingMatch ? ratingMatch[1] : '', count: ratingLine || '' },
    liveReviews: false,
    heroTagline: '',
    priceNote: 'Информация о ценах не является публичной офертой.',
    photos,
    serviceGroups
  };
  fs.writeFileSync(`content/${slug}.json`, JSON.stringify(content, null, 2) + '\n');
  console.log('written: content/' + slug + '.json');
  done++;
}
console.log(`\nГотово. Создано черновиков: ${done}.`);
