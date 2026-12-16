// scripts/debug-photos.mjs — печатает ВСЕ перехваченные URL картинок
// Запуск: node scripts/debug-photos.mjs test "https://2gis.ru/kazan/firm/..."
import { chromium } from 'playwright';

const url = process.argv[3];
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

const urls = new Set();
page.on('response', res => {
  const u = res.url();
  if (/\.(jpe?g|png|webp)(\?|$)/i.test(u)) urls.add(u);
});

await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(5000);

// Что вообще открылось
const title = await page.title().catch(() => '(не удалось прочитать)');
console.log('=== Заголовок страницы ===');
console.log(title);

await page.evaluate(() => window.scrollBy(0, 3000));
await page.waitForTimeout(3000);
await browser.close();

console.log(`\n=== Всего перехвачено URL картинок: ${urls.size} ===`);
[...urls].forEach(u => console.log(u));