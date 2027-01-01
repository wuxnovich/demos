// scripts/fetch-photos.mjs
// Сбор фото из галереи карточки 2ГИС.
// Запуск: node scripts/fetch-photos.mjs <slug> "<ссылка на карточку>"
// Открывает видимое окно браузера с постоянным профилем ./.pw-profile.
// Если в окне появилась капча — решает её человек, скрипт ждёт до 90 секунд.

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const slug = process.argv[2];
const rawUrl = process.argv[3];

if (!slug || !rawUrl) {
  console.log('Использование: node scripts/fetch-photos.mjs <slug> "<ссылка на карточку>"');
  process.exit(1);
}

// Нормализация ссылки: оставляем только город и ID фирмы.
function normalizeGisUrl(raw) {
  const m = raw.match(/2gis\.ru\/([a-z_]+)\/firm\/(\d+)/i);
  if (!m) return null;
  return `https://2gis.ru/${m[1]}/firm/${m[2]}`;
}

const url = normalizeGisUrl(rawUrl);
if (!url) {
  console.log('Не распознал ссылку 2ГИС: ' + rawUrl);
  process.exit(1);
}
const firmId = url.match(/firm\/(\d+)/)[1];
console.log('Карточка: ' + url + ' (ID ' + firmId + ')');

const MAX_PHOTOS = 12;
const PHOTOS_FILE = path.join('data', 'photos.md');

// У карточек 2ГИС два формата адресов фото галереи:
//   i*.photo.2gis.com/images/branch/...   (новые карточки)
//   i*.photo.2gis.com/photo-gallery/...   (старые карточки)
// Пути /images/profile/ (аватарки, фото из профилей) не фото галереи.
const PHOTO_RE = /photo\.2gis\.com\/(?:images\/(?!profile\/)|photo-gallery\/)/i;

// Два источника фото:
// 1) apiPhotos — из ответа API галереи ЭТОЙ карточки (проверяем ID в URL
//    ответа). Доверенный источник: только он попадает в блок.
// 2) photos — картинки, пойманные в DOM и сети на странице. На странице
//    карточки есть фото похожих организаций и чужих виджетов, поэтому им
//    верим ТОЛЬКО если API не ответил.
const apiPhotos = new Map();
const photos = new Map();
const rawCaught = new Set();

function keyOf(clean) {
  return clean.replace(/_\d+x\d+\.(jpe?g|png|webp)$/i, '.$1');
}

function addPhoto(map, clean) {
  const key = keyOf(clean);
  const dims = clean.match(/_(\d+)x(\d+)\.\w+$/i);
  const size = dims ? Number(dims[1]) * Number(dims[2]) : 0;
  const prev = map.get(key);
  if (!prev || prev.size < size) map.set(key, { url: clean, size });
}

function noteImageUrl(src) {
  if (!src) return;
  const clean = src.split('?')[0].split('#')[0];
  if (PHOTO_RE.test(clean)) {
    addPhoto(photos, clean);
    return;
  }
  if (/2gis/i.test(clean) && /\.(jpe?g|png|webp)(\?|$)/i.test(clean) && !/api\.photo\.2gis\.com/.test(clean)) {
    rawCaught.add(clean);
  }
}

// Из ответов API фото выдираем адреса картинок, но ТОЛЬКО если ответ
// относится к нашей карточке (ID фирмы в URL ответа). Ответы чужих
// объектов (похожие организации, виджеты) игнорируем.
async function harvestApi(res) {
  const u = res.url();
  if (!/api\.photo\.2gis\.com/.test(u)) return;
  if (!u.includes('/objects/' + firmId + '/')) return;
  try {
    const body = await res.text();
    const re = /https:\/\/i\d+\.photo\.2gis\.com\/(?:images\/(?!profile\/)|photo-gallery\/)[^\s"'\\]+?\.(?:jpe?g|png|webp)/gi;
    for (const m of body.matchAll(re)) {
      addPhoto(apiPhotos, m[0].split('?')[0].split('#')[0]);
    }
  } catch { /* тело могло уже уйти — не страшно */ }
}

async function main() {
  const context = await chromium.launchPersistentContext(path.resolve('./.pw-profile'), {
    headless: false,
    viewport: { width: 1366, height: 900 },
  });

  try {
    const page = await context.newPage();

    // Перехват сети: картинки и API-ответы, даже если их ещё нет в DOM
    page.on('response', res => {
      noteImageUrl(res.url());
      harvestApi(res).catch(() => {});
    });

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

    // Капча: ищем только ВИДИМУЮ капчу (элемент заметного размера
    // с классом/iframe по слову captcha или явный текст Яндекса),
    // а не любое упоминание слова в исходнике страницы.
    const captchaSeen = async () => {
      return page.evaluate(() => {
        const els = [...document.querySelectorAll(
          '[class*="captcha" i], [id*="captcha" i], iframe[src*="captcha" i]'
        )];
        const visible = els.some(el => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return r.width > 60 && r.height > 60 &&
                 s.visibility !== 'hidden' && s.display !== 'none';
        });
        return visible ||
          document.body.innerText.includes('Подтвердите, что запросы отправляли вы');
      });
    };
    const started = Date.now();
    let warned = false;
    while (await captchaSeen() && Date.now() - started < 90000) {
      if (!warned) {
        console.log('В окне реально видимая капча — реши её, скрипт ждёт (до 90 секунд)...');
        warned = true;
      }
      await page.waitForTimeout(3000);
    }
    if (await captchaSeen()) {
      console.log('Капча не решена за 90 секунд. Блок слага не тронут.');
      return;
    }

    // Клик по вкладке «Фото» засчитываем только при УСПЕШНОМ клике
    const tryClick = async loc => {
      try {
        if (!(await loc.count())) return false;
        const first = loc.first();
        if (!(await first.isVisible().catch(() => false))) return false;
        await first.click({ timeout: 4000 });
        return true;
      } catch {
        return false;
      }
    };

    let opened = false;
    opened = await tryClick(page.getByRole('tab', { name: /фото/i }));
    if (!opened) opened = await tryClick(page.getByRole('button', { name: /фото/i }));
    if (!opened) {
      const cand = page.locator('button, [role="tab"], a, span, div')
        .filter({ hasText: /^Фото(\s*\d+)?$/ })
        .filter({ hasNot: page.locator('button, [role="tab"], a, span, div') });
      const n = Math.min(await cand.count().catch(() => 0), 8);
      for (let i = 0; i < n && !opened; i++) {
        opened = await tryClick(cand.nth(i));
      }
    }
    console.log('Вкладка «Фото»: ' + (opened ? 'клик прошёл' : 'не нашёл — собираю по перехвату сети'));

    if (opened) {
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    }

    // Прокрутка: подгружаем ленивые превью и ловим API галереи
    const grabVisible = async () => {
      const srcs = await page.$$eval('img', els => els.map(e => e.getAttribute('src') || ''));
      srcs.forEach(noteImageUrl);
      const sets = await page.$$eval('img', els => els.map(e => e.getAttribute('srcset') || ''));
      sets.forEach(s => s.split(',').forEach(part => noteImageUrl(part.trim().split(/\s+/)[0])));
      const hrefs = await page.$$eval('a[href*="photo.2gis.com"]', els => els.map(e => e.href));
      hrefs.forEach(noteImageUrl);
    };

    for (let round = 0; round < 40; round++) {
      await grabVisible();
      if (apiPhotos.size >= MAX_PHOTOS) break;
      const before = await page.evaluate(() => document.body.scrollHeight);
      await page.mouse.wheel(0, 2500);
      await page.waitForTimeout(700);
      const after = await page.evaluate(() => document.body.scrollHeight);
      if (before === after && round > 3) {
        await page.evaluate(() => {
          const boxes = document.querySelectorAll('[class*="scroll"], [class*="gallery"], [class*="Carousel"]');
          boxes.forEach(b => { b.scrollTop = b.scrollHeight; b.scrollLeft = b.scrollWidth; });
        });
        await page.waitForTimeout(500);
        const beforeCount = apiPhotos.size;
        await grabVisible();
        if (apiPhotos.size === beforeCount && apiPhotos.size > 0) break;
      }
    }

    // Выбор источника: доверенный API этой карточки, иначе — DOM/сеть
    let source, map;
    if (apiPhotos.size > 0) {
      source = 'API этой карточки (доверенный)';
      map = apiPhotos;
    } else {
      source = 'DOM/сеть (НЕ доверенный — на странице есть фото чужих карточек, проверь глазами)';
      map = photos;
    }
    const links = [...map.values()].map(p => p.url)
      .map(u => u.replace(/_656x340(\.(?:jpe?g|png|webp))$/i, '_1200x800$1'))
      .slice(0, MAX_PHOTOS);

    // Пишем блок слага в data/photos.md: блок заменяется целиком
    fs.mkdirSync('data', { recursive: true });
    let text = fs.existsSync(PHOTOS_FILE) ? fs.readFileSync(PHOTOS_FILE, 'utf8') : '';
    text = text.replace(new RegExp('^#\\s*' + slug + '\\s*$', 'gm'), '');
    const block = links.length
      ? '## ' + slug + '\n' + links.join('\n') + '\n'
      : '## ' + slug + '\nнет фото\n';
    const re = new RegExp('(^|\\n)##\\s*' + slug + '\\s*\\n[\\s\\S]*?(?=\\n## |$)');
    text = re.test(text)
      ? text.replace(re, (m, p1) => p1 + block)
      : (text ? text.replace(/\s*$/, '\n\n') + block : block);
    fs.writeFileSync(PHOTOS_FILE, text);

    console.log('Источник: ' + source);
    console.log('Собрано фото: ' + links.length + ' (лимит ' + MAX_PHOTOS + '). Блок "' + slug + '" в ' + PHOTOS_FILE + ' обновлён.');
    if (links.length < 3) {
      console.log('Мало фото — прочие картинки 2gis из сети (диагностика):');
      [...rawCaught].forEach(u => console.log('  ' + u));
      if (!rawCaught.size) console.log('  (пусто — ни одной картинки с доменом 2gis не поймано)');
    }
  } finally {
    await context.close().catch(() => {});
  }
}

main().catch(e => { console.error('Ошибка:', e.message); process.exit(1); });