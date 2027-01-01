// scripts/research-batch.mjs
// Автоматический сбор черновиков research/{slug}.md из карточек 2ГИС.
// Запуск: node scripts/research-batch.mjs --limit 5
// Продолжает с места остановки: пропускает id, уже есть в data/slug-map.json.

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const argv = process.argv.slice(2);
const limitArg = argv.indexOf('--limit');
const LIMIT = limitArg >= 0 ? Number(argv[limitArg + 1]) || 5 : 5;

const TRANSLIT = {
  а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'
};
function slugify(name, id) {
  let s = String(name || '').toLowerCase().split('').map(c => TRANSLIT[c] ?? c).join('');
  s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!s) s = 'salon';
  return s;
}

function readLocalLines() {
  return fs.readFileSync('local businesses.md', 'utf8').split(/\r?\n/).filter(Boolean);
}
function readExistingIds() {
  return readLocalLines().map(l => (l.match(/firm\/(\d+)/) || [])[1]).filter(Boolean);
}
function cityForId(id) {
  const line = readLocalLines().find(l => l.includes(`/firm/${id}`));
  const m = line && line.match(/2gis\.ru\/([^/]+)\/firm/);
  return m ? m[1] : 'moscow';
}
function loadSlugMap() {
  const f = 'data/slug-map.json';
  if (!fs.existsSync(f)) return {};
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; }
}
function saveSlugMap(m) {
  fs.writeFileSync('data/slug-map.json', JSON.stringify(m, null, 2) + '\n');
}
function usedSlugs() {
  const set = new Set(fs.readdirSync('research').filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, '')));
  const m = loadSlugMap();
  Object.values(m).forEach(s => set.add(s));
  return set;
}

function formatSchedule(sch) {
  if (!sch) return 'часы не указаны';
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const ru = {Mon:'Пн',Tue:'Вт',Wed:'Ср',Thu:'Чт',Fri:'Пт',Sat:'Сб',Sun:'Вс'};
  const groups = {};
  for (const d of days) {
    const wh = sch[d] && sch[d].working_hours && sch[d].working_hours[0];
    let key = 'выходной';
    if (wh) {
      if (wh.from === '00:00' && (wh.to === '24:00' || wh.to === '00:00')) key = 'круглосуточно';
      else key = `${wh.from}–${wh.to}`;
    }
    groups[key] = groups[key] || [];
    groups[key].push(ru[d]);
  }
  const parts = Object.entries(groups).map(([k, ds]) => `${ds.join(', ')}: ${k}`);
  let out = parts.join('; ');
  if (sch.comment) out += ` (${sch.comment})`;
  return out || 'часы не указаны';
}

function csvHasId(id) {
  if (!fs.existsSync('data/businesses.csv')) return false;
  return fs.readFileSync('data/businesses.csv', 'utf8').includes(`/firm/${id}`);
}
function appendCsv(row) {
  const file = 'data/businesses.csv';
  let text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : 'slug,name,url_2gis,category,phone,hours,booking\n';
  if (text && !/\n$/.test(text)) text += '\n';
  fs.writeFileSync(file, text + row + '\n');
}

async function extractCard(page, id) {
  const city = cityForId(id);
  const url = `https://2gis.ru/${city}/firm/${id}`;
  // city from local? We'll pass moscow; for other cities this script needs adjustment.
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  const data = await page.evaluate(() => {
    const prof = window.initialState && window.initialState.data && window.initialState.data.entity && window.initialState.data.entity.profile;
    let d = null;
    if (prof) for (const k of Object.keys(prof)) { if (prof[k] && prof[k].data) { d = prof[k].data; break; } }
    const h1 = document.querySelector('h1');
    const title = document.title || '';
    const name = (h1 && h1.innerText.trim()) || title.split(' — ')[0].split(',')[0].trim();
    let city = '';
    let address = '';
    let phone = '';
    let schedule = null;
    let attrs = [];
    let rating = '';
    let reviewCount = '';
    let contacts = [];
    if (d) {
      city = (d.adm_div || []).find(x => x.type === 'city')?.name || '';
      address = d.address_name || '';
      const cgs = d.contact_groups || [];
      for (const g of cgs) for (const c of (g.contacts || [])) contacts.push(c);
      const phones = contacts.filter(c => c.type === 'phone').map(c => c.text || c.value || '').filter(Boolean);
      phone = phones.join(', ') || 'телефон не указан';
      schedule = d.schedule || null;
      attrs = d.attribute_groups || [];
      rating = d.reviews?.general_rating || d.reviews?.org_rating || '';
      reviewCount = d.reviews?.general_review_count || d.reviews?.org_review_count || '';
    }
    // reviews tab text
    return { name, city, address, phone, schedule, attrs, rating, reviewCount, contacts };
  });

  // click reviews tab and capture raw text
  let reviewsRaw = '';
  try {
    const tab = await page.$('a:has-text("Отзывы")');
    if (tab) { await tab.click(); await page.waitForTimeout(2500); }
    reviewsRaw = await page.evaluate(() => document.body.innerText);
  } catch {}

  // click prices tab
  let pricesRaw = '';
  try {
    const tab = await page.$('a:has-text("Цены")');
    if (tab) { await tab.click(); await page.waitForTimeout(2000); }
    pricesRaw = await page.evaluate(() => document.body.innerText);
  } catch {}

  // booking/socials
  const booking = data.contacts.filter(c => c.type === 'website' && /yclients|dikidi|mst\.link|freshlook/i.test((c.url||'')+(c.print_text||''))).map(c => c.url || c.print_text).filter(Boolean);
  const socials = data.contacts.filter(c => c.type === 'website' && /vk\.com|t\.me|instagram|wa\.me|max\.ru/i.test((c.url||'')+(c.print_text||''))).map(c => c.url || c.print_text).filter(Boolean);
  const sites = data.contacts.filter(c => c.type === 'website' && !/vk\.com|t\.me|instagram|wa\.me|max\.ru|yclients|dikidi|mst\.link/i.test((c.url||'')+(c.print_text||''))).map(c => c.url || c.print_text).filter(Boolean);

  return { ...data, scheduleText: formatSchedule(data.schedule), booking, socials, sites, reviewsRaw, pricesRaw };
}

const ids = readExistingIds();
const slugMap = loadSlugMap();
const used = usedSlugs();

const ctx = await chromium.launchPersistentContext(path.resolve('./.pw-profile'), { headless: false, viewport: { width: 1366, height: 900 }, locale: 'ru-RU' });
const page = await ctx.newPage();

let done = 0;
for (const id of ids) {
  if (done >= LIMIT) break;
  if (slugMap[id]) { console.log('skip (already):', id, slugMap[id]); continue; }
  if (csvHasId(id)) { console.log('skip (already in csv):', id); continue; }

  console.log(`\n[${id}] extracting...`);
  let data;
  try {
    data = await extractCard(page, id);
  } catch (e) {
    console.log('  error:', e.message);
    continue;
  }

  let slug = slugify(data.name, id);
  if (used.has(slug)) slug = `${slug}-${id.slice(-6)}`;
  used.add(slug);
  slugMap[id] = slug;
  saveSlugMap(slugMap);

  // services text from attributes
  const serviceLines = [];
  for (const g of (data.attrs || [])) {
    const title = g.name || 'Услуги';
    const items = (g.attributes || []).map(a => a.name).filter(Boolean);
    if (items.length) {
      serviceLines.push(`${title}:`);
      for (const it of items) serviceLines.push(`- ${it}`);
    }
  }
  const servicesBlock = serviceLines.length ? serviceLines.join('\n') : 'нет данных';

  // extract a few review snippets from raw reviews text (best-effort)
  const reviewsBlock = 'Сырые отзывы из карточки (отобрать 2–4 цитаты вручную):\n' + (data.reviewsRaw || '').replace(/\s{3,}/g, '\n').slice(0, 1800);

  const md = `# ${slug}

## Название

${data.name || 'нет данных'}

## Город

${data.city || 'нет данных'}

## Адрес

${data.address || 'нет данных'}

## Телефон

${data.phone}

## Ниша

салон красоты

## Услуги и цены

${servicesBlock}

## Рейтинг

${data.rating || 'нет данных'} (${data.reviewCount || 'нет'} оценок)

## Отзывы (цитаты)

${reviewsBlock}

## Часы работы

${data.scheduleText}

## Онлайн-запись и соцсети

- Онлайн-запись: ${data.booking.length ? data.booking.join(', ') : 'онлайн-записи нет'}
- Соцсети: ${data.socials.length ? data.socials.join(', ') : 'нет данных'}
- Сайты: ${data.sites.length ? data.sites.join(', ') : 'нет'}

## Что не удалось найти

- Автоматический черновик: услуги взяты из атрибутов карточки; цитаты отзывов и точные цены требуют ручной проверки.
`;
  fs.writeFileSync(path.join('research', `${slug}.md`), md);
  console.log('  written: research/' + slug + '.md');

  if (!csvHasId(id)) {
    const city = cityForId(id);
    const url = `https://2gis.ru/${city}/firm/${id}`;
    const bookingStr = data.booking.length ? data.booking[0] : '';
    const row = `${slug},${data.name || ''},${url},салон красоты,${data.phone},${data.scheduleText},${bookingStr}`;
    appendCsv(row);
    console.log('  csv updated');
  }

  done++;
}

await ctx.close();
console.log(`\nГотово. Обработано: ${done}. Всего в slug-map: ${Object.keys(slugMap).length}.`);
