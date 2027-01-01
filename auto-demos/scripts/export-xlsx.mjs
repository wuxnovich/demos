// scripts/export-xlsx.mjs
// Сборка читаемой базы data/businesses.xlsx из data/businesses.csv
// и content/*.json (структурированные данные страниц).
//
// Листы:
//   База    — одна строка на бизнес: название, город, адрес, телефон,
//             часы, рейтинг, онлайн-запись, соцсети, фото (шт), ссылка 2ГИС
//   Услуги  — одна строка на услугу: группа, услуга, цена, описание
//   Отзывы  — одна строка на отзыв: автор, дата, текст
//   Фото    — одна строка на фото: ссылка
//
// Запуск: node scripts/export-xlsx.mjs
// Файл data/businesses.xlsx должен быть закрыт в Excel, иначе EBUSY.

import fs from 'fs';
import * as XLSX from 'xlsx';

const csvPath = 'data/businesses.csv';
if (!fs.existsSync(csvPath)) {
  console.log('Нет файла ' + csvPath + ' — сначала прогони researcher и перевод в CSV.');
  process.exit(1);
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (q && line[i + 1] === '"') { cur += '"'; i++; }
      else q = !q;
    } else if (ch === ',' && !q) {
      out.push(cur); cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
const header = splitCsvLine(lines[0]).map(s => s.trim());
const csvRows = lines.slice(1).map(line => {
  const cells = splitCsvLine(line);
  const row = {};
  header.forEach((h, i) => { row[h] = (cells[i] || '').trim(); });
  return row;
});

const base = [];
const services = [];
const reviews = [];
const photos = [];

for (const r of csvRows) {
  const slug = r.slug;
  const cp = 'content/' + slug + '.json';
  let c = {};
  if (fs.existsSync(cp)) {
    try { c = JSON.parse(fs.readFileSync(cp, 'utf8')); } catch { c = {}; }
  }

  const phones = (c.phones || []).map(p => p.display).filter(Boolean).join('; ');
  const socials = (c.socials || []).map(s => s.label + ': ' + s.url).filter(Boolean).join('\n');
  const rating = c.rating
    ? [c.rating.value, c.rating.count].filter(Boolean).join(' · ')
    : '';
  const booking = c.booking && c.booking.url ? c.booking.url : '';
  const photoList = (c.photos || []).filter(Boolean);

  base.push({
    'Слаг': slug,
    'Название': c.name || r.name || '',
    'Город': c.city || '',
    'Ниша': c.niche || r.category || '',
    'Адрес': c.address || '',
    'Телефон': phones || r.phone || '',
    'Часы работы': c.hours || r.hours || '',
    'Рейтинг': rating,
    'Онлайн-запись': booking,
    'Соцсети': socials,
    'Фото (шт)': photoList.length,
    'Ссылка 2ГИС': c.sourceUrl || r.url_2gis || '',
    'Демо-страница': slug + '/index.html'
  });

  for (const g of c.serviceGroups || []) {
    for (const it of g.items || []) {
      const variants = Array.isArray(it.priceOptions)
        ? it.priceOptions.filter(o => o && o.duration && o.price)
          .map(o => o.duration + ' — ' + o.price).join('; ')
        : '';
      const price = it.price || '';
      const dur = variants || it.duration || '';
      services.push({
        'Слаг': slug,
        'Название': c.name || r.name || '',
        'Группа': g.title || '',
        'Услуга': it.name || '',
        'Цена': price,
        'Длительность / варианты': dur,
        'Описание': (it.desc || '').replace(/\n{2,}/g, '\n')
      });
    }
  }

  for (const rv of c.reviews || []) {
    reviews.push({
      'Слаг': slug,
      'Название': c.name || r.name || '',
      'Автор': rv.name || '',
      'Дата': rv.date || '',
      'Текст': rv.text || ''
    });
  }

  photoList.forEach((u, i) => {
    photos.push({
      'Слаг': slug,
      'Название': c.name || r.name || '',
      '№': i + 1,
      'Ссылка': u
    });
  });
}

function widths(rows, opts = {}) {
  const min = opts.min || 8;
  const max = opts.max || 60;
  const names = Object.keys(rows[0] || {});
  return names.map(name => {
    let w = name.length + 4;
    for (const row of rows) {
      const v = String(row[name] ?? '');
      const longest = v.split('\n').reduce((m, s) => Math.max(m, s.length), 0);
      if (longest > w) w = longest;
    }
    return { wch: Math.max(min, Math.min(w, max)) };
  });
}

const wb = XLSX.utils.book_new();

const wsBase = XLSX.utils.json_to_sheet(base);
wsBase['!cols'] = widths(base, { max: 45 });
wsBase['!autofilter'] = { ref: wsBase['!ref'] };
XLSX.utils.book_append_sheet(wb, wsBase, 'База');

const wsServices = XLSX.utils.json_to_sheet(services);
wsServices['!cols'] = widths(services, { max: 60 });
wsServices['!autofilter'] = { ref: wsServices['!ref'] };
XLSX.utils.book_append_sheet(wb, wsServices, 'Услуги');

const wsReviews = XLSX.utils.json_to_sheet(reviews);
wsReviews['!cols'] = widths(reviews, { max: 60 });
wsReviews['!autofilter'] = { ref: wsReviews['!ref'] };
XLSX.utils.book_append_sheet(wb, wsReviews, 'Отзывы');

const wsPhotos = XLSX.utils.json_to_sheet(photos);
wsPhotos['!cols'] = widths(photos, { max: 90 });
XLSX.utils.book_append_sheet(wb, wsPhotos, 'Фото');

fs.mkdirSync('data', { recursive: true });
XLSX.writeFile(wb, 'data/businesses.xlsx');
console.log('Готово: data/businesses.xlsx — ' + base.length + ' бизнесов, ' +
  services.length + ' услуг, ' + reviews.length + ' отзывов, ' + photos.length + ' фото');
