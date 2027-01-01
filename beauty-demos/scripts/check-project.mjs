// scripts/check-project.mjs
// Структурная проверка проекта: research, photos.md, businesses.csv.

import fs from 'fs';

function loadCsvSlugs() {
  if (!fs.existsSync('data/businesses.csv')) return [];
  return fs.readFileSync('data/businesses.csv', 'utf8')
    .split(/\r?\n/).slice(1).filter(Boolean)
    .map(r => r.split(',')[0].trim()).filter(Boolean);
}

const errors = [];
const warnings = [];

// 1. CSV slugs -> research files
const csvSlugs = loadCsvSlugs();
for (const slug of csvSlugs) {
  if (!fs.existsSync(`research/${slug}.md`)) errors.push(`нет research/${slug}.md`);
}

// 2. Extra research files
const researchFiles = fs.readdirSync('research').filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, ''));
for (const slug of researchFiles) {
  if (!csvSlugs.includes(slug)) errors.push(`лишний файл research/${slug}.md (нет в CSV)`);
}

// 3. photos.md blocks
let photosText = '';
if (fs.existsSync('data/photos.md')) photosText = fs.readFileSync('data/photos.md', 'utf8');
for (const slug of csvSlugs) {
  if (!photosText.includes(`## ${slug}`)) {
    warnings.push(`${slug}: нет блока в data/photos.md`);
    continue;
  }
  const blockMatch = photosText.match(new RegExp(`## ${slug}\\n([\\s\\S]*?)(?=\\n## |$)`));
  const block = blockMatch ? blockMatch[1] : '';
  const links = [...block.matchAll(/https?:\/\/\S+/g)].map(m => m[0]);
  if (links.length === 0) warnings.push(`${slug}: блок фото пустой (нет фото)`);
  if (links.length > 12) errors.push(`${slug}: больше 12 ссылок (${links.length})`);
  for (const l of links) {
    if (!/photo\.2gis\.com/i.test(l)) errors.push(`${slug}: чужая ссылка ${l}`);
    else if (!/\/images\/(?!profile\/)|\/photo-gallery\//.test(l)) errors.push(`${slug}: неверный путь фото ${l}`);
  }
}

// 4. research section check
for (const slug of csvSlugs) {
  const f = `research/${slug}.md`;
  if (!fs.existsSync(f)) continue;
  const txt = fs.readFileSync(f, 'utf8');
  for (const sec of ['## Название', '## Город', '## Адрес', '## Телефон', '## Ниша', '## Услуги и цены', '## Рейтинг', '## Отзывы (цитаты)', '## Часы работы']) {
    if (!txt.includes(sec)) warnings.push(`${slug}: нет секции ${sec}`);
  }
}

console.log('=== Проверка проекта ===');
console.log(`CSV слагов: ${csvSlugs.length}, research файлов: ${researchFiles.length}`);
if (errors.length) {
  console.log('\nОШИБКИ:');
  errors.forEach(e => console.log(' - ' + e));
}
if (warnings.length) {
  console.log('\nПРЕДУПРЕЖДЕНИЯ:');
  warnings.forEach(w => console.log(' - ' + w));
}
if (!errors.length && !warnings.length) console.log('\nрасхождений нет');
else console.log(`\nИтог: ошибок ${errors.length}, предупреждений ${warnings.length}.`);
