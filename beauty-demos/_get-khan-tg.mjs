import { chromium } from '../node_modules/playwright/index.mjs';
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  locale: 'ru-RU',
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  viewport: { width: 1280, height: 900 },
});
const page = await ctx.newPage();
await page.goto('https://2gis.ru/kazan/firm/70000001047688483', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(10000);
const data = await page.evaluate(() => {
  const html = document.documentElement.outerHTML;
  const idx = html.toLowerCase().indexOf('telegram');
  const around = idx >= 0 ? html.slice(Math.max(0, idx - 800), idx + 1200) : '';
  const links = [...document.querySelectorAll('a')].map(a => ({ href: a.href, text: a.innerText.trim().slice(0, 80) }))
    .filter(x => /t\.me|telegram|wa\.me|max\.ru|whatsapp|tg:/i.test(x.href + ' ' + x.text));
  const nodes = [...document.querySelectorAll('*')].filter(el => el.children.length === 0 && /telegram/i.test(el.textContent || '')).map(el => el.outerHTML.slice(0, 400));
  return { around, links, nodes, bodyText: document.body.innerText.slice(0, 3000) };
});
console.log(JSON.stringify(data, null, 2));
await page.screenshot({ path: 'khan-2gis.png', fullPage: false });
await browser.close();
