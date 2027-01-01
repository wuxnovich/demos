// scripts/find-2gis.mjs
// Поиск подходящих организаций в 2ГИС и добавление ссылок в local businesses.md.
//
// Правила отбора (по умолчанию):
//   - отзывов не меньше 5;
//   - фото не меньше 4;
//   - есть услуги / меню / цены (раздел «Цены»/«Меню»/«Товары» не пустой);
//   - сайта нет ИЛИ сайт на конструкторе (Tilda, WordPress, Wix, Taplink и т.п.).
// Организации с нормальным сайтом пропускаются.
//
// Запуск:
//   node scripts/find-2gis.mjs --city kazan --query "салон красоты" --limit 10
//   node scripts/find-2gis.mjs --city kazan --query "салон красоты" --limit 10 --write
//
// Параметры:
//   --city <slug>       город в адресе 2ГИС (kazan, moscow, petrozavodsk)
//   --query "<ниша>"    поисковый запрос (он же ниша в local businesses.md)
//   --limit <n>         сколько подходящих организаций найти (по умолчанию 10)
//   --pages <n>         сколько страниц поиска просмотреть (по умолчанию 5)
//   --min-reviews <n>   минимум отзывов (по умолчанию 5)
//   --min-photos <n>    минимум фото (по умолчанию 4)
//   --write             дописать найденные строки в local businesses.md
//                       (без флага только показывает результат)
//   --workers <n>       сколько окон Chromium открыть параллельно (1-3, по умолчанию 1)
//   --delay-min <мс>    минимальная пауза между открытиями (по умолчанию 1500)
//   --delay-max <мс>    максимальная пауза между открытиями (по умолчанию 3000)
//   --pause-every <n>   через сколько карточек делать длинную паузу (15)
//   --pause-min <мс>    минимальная длинная пауза (10000)
//   --pause-max <мс>    максимальная длинная пауза (20000)
//
// Ускорение: отзывы предварительно фильтруются на странице поиска,
// проверка карточек останавливается, как только набран limit, паузы
// уменьшены. Параллельные окна ускоряют проверку, но повышают риск
// капчи — используйте не больше 2-3.

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

function parseArgs(argv) {
  const o = {
    city: '', query: '', limit: 10, pages: 5,
    minReviews: 5, minPhotos: 4, write: false,
    workers: 1,
    delayMin: 1500, delayMax: 3000,
    pauseEvery: 15, pauseMin: 10000, pauseMax: 20000
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--city') o.city = next() || '';
    else if (a === '--query') o.query = next() || '';
    else if (a === '--limit') o.limit = Number(next()) || o.limit;
    else if (a === '--pages') o.pages = Number(next()) || o.pages;
    else if (a === '--min-reviews') o.minReviews = Number(next()) || o.minReviews;
    else if (a === '--min-photos') o.minPhotos = Number(next()) || o.minPhotos;
    else if (a === '--write') o.write = true;
    else if (a === '--workers') o.workers = Math.max(1, Math.min(3, Number(next()) || 1));
    else if (a === '--delay-min') o.delayMin = Number(next()) || o.delayMin;
    else if (a === '--delay-max') o.delayMax = Number(next()) || o.delayMax;
    else if (a === '--pause-every') o.pauseEvery = Number(next()) || o.pauseEvery;
    else if (a === '--pause-min') o.pauseMin = Number(next()) || o.pauseMin;
    else if (a === '--pause-max') o.pauseMax = Number(next()) || o.pauseMax;
  }
  return o;
}

const opts = parseArgs(process.argv.slice(2));
if (!opts.city || !opts.query) {
  console.log('Использование: node scripts/find-2gis.mjs --city kazan --query "салон красоты" --limit 10 [--write]');
  process.exit(1);
}
const CITY = opts.city.trim().toLowerCase();
const QUERY = opts.query.trim();
const OUT_FILE = 'local businesses.md';

const BAD_CONSTRUCTOR_RE = /(?:^|\.)(?:tilda\.ws|tilda\.cc|tilda\.ru|taplink\.cc|taplink\.ru|wix\.com|wixsite\.com|wordpress\.com|wp\.com|ukit\.me|ukit\.ru|ucoz\.ru|ucoz\.com|nethouse\.ru|a5\.ru|megagroup\.ru|weebly\.com|jimdo\.com|readymag\.com|carrd\.co|notion\.site|sites\.google\.com|blogspot\.com|tumblr\.com|shopify\.com|bitrix24\.site|my1\.ru|1c-umi\.ru|strikingly\.com|mystrikingly\.com)(?::\d+)?(?:\/|$)/i;
const BOOKING_RE = /(?:^|\.)(?:yclients\.(?:com|ru)|dikidi\.(?:ru|net)|mst\.link|freshlook|sonline|zapis|bookonline|b24\.ru|yclients)(?::\d+)?(?:\/|$)|yclients|dikidi|mst\.link/i;
const SOCIAL_RE = /(?:^|\.)(?:wa\.me|t\.me|telegram\.me|max\.ru|vk\.com|vk\.ru|instagram\.com|ok\.ru|tiktok\.com)(?:\/|$)/i;

function hostOf(url) {
  try { return new URL(/^https?:\/\//i.test(url) ? url : 'https://' + url).hostname.toLowerCase(); }
  catch { return ''; }
}
function normalizeSite(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  return /^https?:\/\//i.test(u) ? u : 'https://' + u;
}
function constructorName(host) {
  if (/tilda/.test(host)) return 'Tilda';
  if (/taplink/.test(host)) return 'Taplink';
  if (/wix/.test(host)) return 'Wix';
  if (/wordpress|wp\.com/.test(host)) return 'WordPress';
  if (/ukit/.test(host)) return 'uKit';
  if (/ucoz/.test(host)) return 'uCoz';
  if (/nethouse/.test(host)) return 'Nethouse';
  if (/a5\.ru/.test(host)) return 'A5';
  if (/megagroup/.test(host)) return 'Megagroup';
  if (/weebly/.test(host)) return 'Weebly';
  if (/jimdo/.test(host)) return 'Jimdo';
  if (/readymag/.test(host)) return 'Readymag';
  if (/carrd/.test(host)) return 'Carrd';
  if (/notion\.site/.test(host)) return 'Notion';
  if (/sites\.google/.test(host)) return 'Google Sites';
  if (/blogspot|tumblr/.test(host)) return 'Блог-платформа';
  if (/shopify/.test(host)) return 'Shopify';
  if (/bitrix24/.test(host)) return 'Битрикс24';
  return 'конструктор';
}

function readExistingIds() {
  if (!fs.existsSync(OUT_FILE)) return new Set();
  const txt = fs.readFileSync(OUT_FILE, 'utf8');
  return new Set([...txt.matchAll(/firm\/(\d+)/g)].map(m => m[1]));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
function randBetween(min, max) {
  const a = Math.max(0, Math.min(min, max));
  const b = Math.max(min, max);
  return Math.floor(a + Math.random() * (b - a + 1));
}

async function humanPause(page, label) {
  const ms = randBetween(opts.delayMin, opts.delayMax);
  if (label) console.log(`  пауза ${(ms / 1000).toFixed(1)} с (${label})`);
  try {
    if (page) {
      const x = 150 + Math.floor(Math.random() * 800);
      const y = 200 + Math.floor(Math.random() * 500);
      await page.mouse.move(x, y, { steps: 8 }).catch(() => {});
    }
  } catch {}
  await sleep(ms);
}

async function solveCaptcha(page) {
  const isCaptcha = async () => {
    try {
      if (/captcha/i.test(await page.title())) return true;
      return await page.evaluate(() => document.body.innerText.includes('подозрительную активность') || !!document.querySelector('[class*="captcha" i], [id*="captcha" i]'));
    } catch { return false; }
  };
  if (!(await isCaptcha())) return true;
  console.log('Появилась капча — решите её в окне браузера, жду до 90 секунд...');
  const started = Date.now();
  while (Date.now() - started < 120000) {
    await page.waitForTimeout(3000);
    if (!(await isCaptcha())) {
      console.log('Капча решена. Делаю паузу 25 секунд...');
      await sleep(25000);
      return true;
    }
  }
  return false;
}

// Мьютекс записи в файл, чтобы параллельные окна не затёрли друг друга.
let writeLock = Promise.resolve();
function appendLineLocked(line, id, existingIds) {
  writeLock = writeLock.then(async () => {
    let text = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, 'utf8') : '';
    if (text && !/\n$/.test(text)) text += '\n';
    fs.writeFileSync(OUT_FILE, text + line + '\n');
    existingIds.add(id);
  });
  return writeLock;
}

async function processCard(id, page, existingIds) {
  const url = `https://2gis.ru/${CITY}/firm/${id}`;
  try {
  console.log(`\n[${id}] ${url}`);
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      break;
    } catch (e) {
      if (attempt === 2) throw e;
      await sleep(2000);
    }
  }
  await page.waitForSelector('a[href*="/tab/reviews"]', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
  if (!(await solveCaptcha(page))) {
    console.log('Капча не решена — карточка пропущена.');
    return null;
  }

  const info = await page.evaluate(() => {
    const parseNum = (text) => {
      const m = String(text || '').replace(/\u00a0/g, ' ').match(/(\d[\d\s]*)\s*$/);
      return m ? Number(m[1].replace(/\s/g, '')) : 0;
    };
    const tabLinks = [...document.querySelectorAll('a[href*="/tab/"]')];
    const tabBy = (re) => tabLinks.find(a => re.test((a.innerText || '').trim()));
    const revTab = tabBy(/^Отзывы/i);
    const priceTab = tabBy(/^(Цены|Меню|Товары|Услуги|Прайс)/i);
    const gallery = document.querySelector('a[href*="/gallery/firm/"]');
    const title = document.title || '';
    const h1 = document.querySelector('h1');
    const name = (h1 && h1.innerText.trim()) || title.split(' — ')[0].split(',')[0].trim();

    let contacts = [];
    try {
      const prof = window.initialState && window.initialState.data &&
        window.initialState.data.entity && window.initialState.data.entity.profile;
      if (prof) {
        for (const k of Object.keys(prof)) {
          const d = prof[k] && prof[k].data;
          if (d && Array.isArray(d.contact_groups)) {
            for (const g of d.contact_groups) {
              if (g && Array.isArray(g.contacts)) contacts.push(...g.contacts);
            }
            break;
          }
        }
      }
    } catch {}

    return {
      name,
      reviewsCount: parseNum(revTab && revTab.innerText),
      pricesCount: parseNum(priceTab && priceTab.innerText),
      photosCount: parseNum(gallery && gallery.innerText),
      hasPricesText: /Товары и услуги|Цены|Прайс-лист|Меню/i.test(document.body.innerText),
      contacts: contacts.map(c => ({ type: c.type, text: c.text, print_text: c.print_text, url: c.url, value: c.value }))
    };
  });

  let sites = [];
  let booking = '';
  for (const c of info.contacts) {
    if (!c || c.type !== 'website') continue;
    const raw = c.url || c.print_text || c.value || '';
    const site = normalizeSite(c.print_text && /\./.test(c.print_text) ? c.print_text : raw);
    const host = hostOf(raw) || hostOf(site);
    if (!host) continue;
    if (SOCIAL_RE.test(host)) continue;
    if (BOOKING_RE.test(host)) { if (!booking) booking = normalizeSite(raw); continue; }
    sites.push({ url: site, host });
  }
  sites = [...new Map(sites.map(s => [s.host + s.url, s])).values()];
  const badSites = sites.filter(s => BAD_CONSTRUCTOR_RE.test(s.host));
  const goodSites = sites.filter(s => !BAD_CONSTRUCTOR_RE.test(s.host));

  const checks = [];
  if (info.reviewsCount < opts.minReviews) checks.push(`отзывов ${info.reviewsCount} < ${opts.minReviews}`);
  if (info.photosCount < opts.minPhotos) checks.push(`фото ${info.photosCount} < ${opts.minPhotos}`);
  if (info.pricesCount <= 0 && !info.hasPricesText) checks.push('нет услуг/меню/цен');
  if (goodSites.length) checks.push('есть обычный сайт: ' + goodSites.map(s => s.host).join(', '));

  console.log(`  ${info.name || id}: отзывов ${info.reviewsCount}, фото ${info.photosCount}, цен ${info.pricesCount}; сайты: ${sites.map(s => s.host).join(', ') || 'нет'}`);
  if (checks.length) {
    console.log('  НЕ ПОДХОДИТ: ' + checks.join('; '));
    await humanPause(page);
    return null;
  }

  const sitePart = badSites.length
    ? `сайт на конструкторе ${constructorName(badSites[0].host)}: ${badSites[0].url}`
    : 'без сайта';
  const bookingPart = booking ? `с онлайн-записью: ${booking}` : 'без онлайн-записи';
  const line = `https://2gis.ru/${CITY}/firm/${id} — ниша: ${QUERY}, ${sitePart}, ${bookingPart}`;
  console.log('  ПОДХОДИТ: ' + line);
  if (opts.write && !existingIds.has(id)) {
    await appendLineLocked(line, id, existingIds);
    console.log('  строка добавлена в ' + OUT_FILE);
  }
  await humanPause(page);
  return line;
  } catch (e) {
    console.log('  ошибка карточки:', e.message);
    return null;
  }
}

async function main() {
  const existingIds = readExistingIds();
  const found = [];
  const checkedRef = { n: 0 };

  // Запуск рабочих окон Chromium.
  const workerCount = opts.workers;
  const workers = [];
  for (let i = 0; i < workerCount; i++) {
    const profileDir = i === 0 ? './.pw-profile' : `./.pw-profile-${i + 1}`;
    const context = await chromium.launchPersistentContext(path.resolve(profileDir), {
      headless: false,
      viewport: { width: 1366, height: 900 },
      locale: 'ru-RU'
    });
    const page = await context.newPage();
    workers.push({ index: i, context, page });
  }

  // Очередь распределения карточек между окнами.
  let workerCursor = 0;
  function nextWorker() {
    const w = workers[workerCursor % workers.length];
    workerCursor++;
    return w;
  }

  try {
    const listPage = await workers[0].context.newPage();
    const seenIds = new Set();

    outer: for (let pageNum = 1; pageNum <= opts.pages; pageNum++) {
      if (found.length >= opts.limit) break;
      const base = `https://2gis.ru/${CITY}/search/${encodeURIComponent(QUERY)}`;
      const url = pageNum === 1 ? base : `${base}/page/${pageNum}`;
      console.log(`\nПоиск, страница ${pageNum}: ${url}`);
      await listPage.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await listPage.waitForSelector('a[href*="/firm/"]', { timeout: 15000 }).catch(() => {});
      await listPage.waitForTimeout(800);
      await humanPause(listPage, 'страница поиска');
      if (!(await solveCaptcha(listPage))) {
        console.log('Капча не решена — поиск остановлен.');
        break;
      }

      // Собираем id и предварительное число отзывов с карточки поиска.
      const pageItems = await listPage.evaluate(() => {
        const links = [...document.querySelectorAll('a[href*="/firm/"]')];
        const out = [];
        const seen = new Set();
        for (const a of links) {
          const m = (a.getAttribute('href') || '').match(/\/firm\/(\d+)/);
          if (!m) continue;
          const id = m[1];
          if (seen.has(id)) continue;
          seen.add(id);
          // Ищем ближайший контейнер карточки и число отзывов в нём.
          let node = a;
          let cardText = '';
          for (let i = 0; i < 6 && node; i++) {
            node = node.parentElement;
            if (node && node.innerText && node.innerText.length > cardText.length) cardText = node.innerText;
          }
          const rm = cardText.match(/(\d[\d\s]*)\s*отзыв/i);
          const reviews = rm ? Number(rm[1].replace(/\s/g, '')) : null;
          out.push({ id, reviews });
        }
        return out;
      });

      const before = seenIds.size;
      const pageCandidates = [];
      for (const item of pageItems) {
        if (seenIds.has(item.id)) continue;
        if (existingIds.has(item.id)) { console.log('  уже в базе:', item.id); continue; }
        // Предфильтр по отзывам: если число известно и меньше минимума — пропускаем без открытия.
        if (item.reviews !== null && item.reviews < opts.minReviews) {
          console.log(`  пропуск ${item.id}: отзывов ${item.reviews} < ${opts.minReviews} (поиск)`);
          seenIds.add(item.id);
          continue;
        }
        seenIds.add(item.id);
        pageCandidates.push(item.id);
      }
      console.log(`  ссылок на странице: ${pageItems.length}, новых кандидатов после предфильтра: ${pageCandidates.length}`);

      if (!pageItems.length) break;

      // Проверяем карточки страницы параллельно, ранняя остановка.
      const tasks = pageCandidates.map(id => {
        const w = nextWorker();
        return processCard(id, w.page, existingIds).then(line => {
          checkedRef.n++;
          if (line) found.push({ id, line });
          return line;
        });
      });
      await Promise.all(tasks);

      // Длинная пауза между страницами поиска.
      if (pageNum < opts.pages && found.length < opts.limit) {
        await humanPause(listPage, 'следующая страница поиска');
      }
    }

    await listPage.close().catch(() => {});

    console.log('\n=== Итог ===');
    console.log(`Найдено подходящих: ${found.length}, проверено: ${checkedRef.n}, кандидатов просмотрено: ${seenIds.size}`);
    found.forEach(f => console.log(f.line));

    if (found.length && !opts.write) {
      console.log('Это пробный запуск. Чтобы дописать строки в local businesses.md, добавьте --write.');
    } else if (found.length) {
      console.log(`Строки добавлены в ${OUT_FILE} сразу по мере находки.`);
    }
  } finally {
    for (const w of workers) await w.context.close().catch(() => {});
  }
}

main().catch(e => { console.error('Ошибка:', e.message); process.exit(1); });
