// scripts/export-xlsx.mjs
// Сборка итогового Excel из businesses.csv, research/*.md и photos.md.
// Фото в таблицу не попадают — только их количество.
// Запуск: node scripts/export-xlsx.mjs
// Важно: файл data/businesses.xlsx должен быть закрыт в Excel, иначе EBUSY.

import fs from 'fs';
import * as XLSX from 'xlsx';

// 1. База: CSV. Первая строка — заголовок столбцов.
const csvPath = 'data/businesses.csv';
if (!fs.existsSync(csvPath)) {
  console.log('Нет файла ' + csvPath + ' — сначала прогони researcher и перевод в CSV.');
  process.exit(1);
}
const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
const header = lines[0].split(',').map(s => s.trim());
const rows = [];
for (const line of lines.slice(1)) {
  const cells = line.split(',');
  const row = {};
  header.forEach((h, i) => { row[h] = (cells[i] || '').trim(); });
  rows.push(row);
}

// 2. Данные по слагам: секции research/<slug>.md -> отдельные колонки,
//    телефон и количество фото из photos.md
const data = rows.map(r => {
  const slug = r.slug;
  const rec = { slug, ...r };

  const rp = 'research/' + slug + '.md';
  if (fs.existsSync(rp)) {
    const md = fs.readFileSync(rp, 'utf8');
    const parts = md.split(/^##\s+/m).slice(1);
    for (const p of parts) {
      const nl = p.indexOf('\n');
      if (nl < 0) continue;
      const title = p.slice(0, nl).trim();
      const body = p.slice(nl + 1).trim();
      rec[title] = body.replace(/\n+/g, ' | ').slice(0, 900);
    }
  } else {
    rec['research'] = 'файл не найден';
  }

  // Телефон: если колонки ещё нет — ищем номер в research-файле.
  // Сначала в строках со словом «телефон», потом первый номер в файле.
  const hasPhone = Object.keys(rec).some(k => /телефон/i.test(k) && rec[k]);
  if (!hasPhone && fs.existsSync(rp)) {
    const txt = fs.readFileSync(rp, 'utf8');
    let num = null;
    for (const line of txt.split(/\r?\n/)) {
      if (/телефон/i.test(line)) {
        const m = line.match(/(?:\+7|8)[\s\-()]{0,3}\d(?:[\s\-()]{0,2}\d){9}/);
        if (m) { num = m[0].trim(); break; }
      }
    }
    if (!num) {
      const m = txt.match(/(?:\+7|8)[\s\-()]{0,3}\d(?:[\s\-()]{0,2}\d){9}/);
      if (m) num = m[0].trim();
    }
    if (num) rec['телефон'] = num;
  }

  rec['фото (шт)'] = 0;
  const pmPath = 'data/photos.md';
  if (fs.existsSync(pmPath)) {
    const m = fs.readFileSync(pmPath, 'utf8')
      .match(new RegExp('## ' + slug + '\\n([\\s\\S]*?)(?=\\n## |$)'));
    if (m) {
      rec['фото (шт)'] = m[1].trim() === 'нет фото'
        ? 0
        : m[1].trim().split('\n').filter(Boolean).length;
    }
  }
  return rec;
});

// 3. Пишем Excel и задаём ширину колонок по содержимому
const ws = XLSX.utils.json_to_sheet(data);

const HEAD_PAD = 4;     // запас на заголовок
const MAX_WIDTH = 60;   // потолок ширины колонки
const MIN_WIDTH = 8;

const colNames = Object.keys(data[0] || {});
ws['!cols'] = colNames.map(name => {
  let max = name.length + HEAD_PAD;
  for (const r of data) {
    const v = String(r[name] ?? '');
    if (v.length > max) max = v.length;
  }
  const w = Math.max(MIN_WIDTH, Math.min(max, MAX_WIDTH));
  return { wch: w };
});

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'База');
fs.mkdirSync('data', { recursive: true });
XLSX.writeFile(wb, 'data/businesses.xlsx');
console.log('Готово: data/businesses.xlsx, строк: ' + data.length);
