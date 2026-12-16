// build.js — сборка статических демо-страниц из template + content.
// Запуск: node build.js
// Результат: dist/index.html, dist/{slug}/index.html, dist/styles.css, dist/themes/*.css

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const TEMPLATE_DIR = path.join(ROOT, 'template');
const CONTENT_DIR = path.join(ROOT, 'content');
const DIST_DIR = path.join(ROOT, 'dist');
const THEMES_DIR = path.join(TEMPLATE_DIR, 'themes');

function e(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readTemplate(name) {
  return fs.readFileSync(path.join(TEMPLATE_DIR, name), 'utf8');
}

const ROBOTS_META = '<meta name="robots" content="noindex, nofollow">';
const BADGE_HTML =
  '<div class="demo-badge" role="note">' +
  '<strong>Демо-концепт</strong>' +
  '<span>Это демонстрационная страница.</span>' +
  '</div>';

function injectBuildBits(html) {
  return html
    .replace('<!-- BUILD:ROBOTS -->', ROBOTS_META)
    .replace('<!-- BUILD:BADGE -->', BADGE_HTML);
}

function renderRating(c) {
  if (!c.rating || !c.rating.value) return '';
  const count = c.rating.count ? ' · ' + e(c.rating.count) : '';
  const firmMatch = String(c.sourceUrl || '').match(/\/firm\/(\d+)/);
  const firmAttr = firmMatch ? ' data-firm-id="' + e(firmMatch[1]) + '"' : '';
  return (
    '\n        <p class="rating"' + firmAttr + '><span class="star">★</span> ' +
    '<strong class="rating-value">' + e(c.rating.value) + '</strong>' +
    '<span class="rating-count">' + count + '</span></p>'
  );
}

function renderActions(c) {
  const out = [];
  if (c.booking && c.booking.url) {
    out.push(
      '<a class="btn btn-primary" href="' + e(c.booking.url) +
      '" target="_blank" rel="noopener">' + e(c.booking.label || 'Записаться онлайн') + '</a>'
    );
  }
  const firstPhone = (c.phones || []).find(p => p && p.href);
  if (firstPhone) {
    const cls = c.booking ? 'btn-secondary' : 'btn-primary';
    out.push(
      '<a class="btn ' + cls + '" href="' + e(firstPhone.href) + '">Позвонить</a>'
    );
  }
  return out.join('\n        ');
}

function renderHeaderCta(c) {
  const firstPhone = (c.phones || []).find(p => p && p.href && p.display);
  if (!firstPhone) return '';
  return (
    '<a class="btn btn-primary" href="' + e(firstPhone.href) + '">' +
    e(firstPhone.display) + '</a>'
  );
}

function renderFooterContacts(c) {
  const parts = [];
  const phones = (c.phones || []).filter(p => p && p.display);
  if (phones.length) {
    const items = phones.map(p => {
      const text = e(p.display);
      return p.href
        ? '<a href="' + e(p.href) + '">' + text + '</a>'
        : text;
    }).join('<br>');
    parts.push('<p>' + items + '</p>');
  }
  if (c.address) parts.push('<p>' + e(c.address) + '</p>');
  if (c.hours) parts.push('<p>' + e(c.hours) + '</p>');
  return parts.join('\n          ');
}

function renderPhotoSection(c) {
  const photos = (c.photos || []).filter(Boolean);
  if (!photos.length) return '';
  const figs = photos.map((url, i) => {
    const alt = c.name + ' — ' + c.niche + ', ' + c.city + ', фото ' + (i + 1);
    const loading = i === 0 ? '' : ' loading="lazy"';
    return (
      '        <figure><img src="' + e(url) + '" alt="' + e(alt) + '"' + loading + '></figure>'
    );
  }).join('\n');
  return (
    '      <section class="block" id="photos">\n' +
    '        <h2>Фото</h2>\n' +
    '        <div class="photo-grid">\n' + figs + '\n        </div>\n' +
    '      </section>'
  );
}

function renderServiceItem(item) {
  const parts = [];
  const options = Array.isArray(item.priceOptions)
    ? item.priceOptions.filter(o => o && o.duration && o.price)
    : [];
  if (item.name) parts.push('            <span class="service-name">' + e(item.name) + '</span>');
  if (item.desc) parts.push('            <span class="service-desc">' + e(item.desc) + '</span>');
  if (options.length) {
    // Несколько цен по длительностям: показываем пары «длительность — цена».
    const pairs = options
      .map(o => e(o.duration) + ' — <span class="service-option-price">' + e(o.price) + '</span>')
      .join(' · ');
    parts.push('            <span class="service-duration">Длительность: ' + pairs + '</span>');
  } else {
    if (item.price) parts.push('            <span class="service-price">' + e(item.price) + '</span>');
    if (item.duration) parts.push('            <span class="service-duration">Длительность: ' + e(item.duration) + '</span>');
  }
  const cls = options.length && !item.price ? ' class="no-price"' : '';
  return '          <li' + cls + '>\n' + parts.join('\n') + '\n          </li>';
}

function renderServicesSection(c) {
  const groups = (c.serviceGroups || []).filter(g => g && (g.items && g.items.length));
  if (!groups.length && !c.servicesNote && !c.payments) return '';
  const html = [];
  groups.forEach(g => {
    const items = g.items.map(renderServiceItem).join('\n');
    const note = g.note ? '\n          <p class="block-note">' + e(g.note) + '</p>' : '';
    html.push(
      '        <div class="service-group">\n' +
      '          <h3>' + e(g.title) + '</h3>' + note + '\n' +
      '          <ul class="service-list">\n' + items + '\n          </ul>\n' +
      '        </div>'
    );
  });
  if (c.servicesNote) {
    html.push('        <p class="block-note">' + e(c.servicesNote) + '</p>');
  }
  if (c.payments) {
    html.push('        <p class="block-note">' + e(c.payments) + '</p>');
  }
  if (c.priceNote) {
    html.push('        <p class="block-note">' + e(c.priceNote) + '</p>');
  }
  return (
    '      <section class="block" id="services">\n' +
    '        <h2>Услуги и цены</h2>\n' +
    html.join('\n') + '\n' +
    '      </section>'
  );
}

function renderReviewCard(r) {
  const isObj = r && typeof r === 'object';
  const text = isObj ? r.text : r;
  const name = isObj && r.name ? r.name : '';
  const date = isObj && r.date ? r.date : '';
  const author = name
    ? '\n          <footer class="review-author"><strong>' + e(name) + '</strong>' +
      (date ? '<span>' + e(date) + '</span>' : '') + '</footer>'
    : '';
  return (
    '        <blockquote class="review-card">\n' +
    '          <p class="review-text">' + e(text) + '</p>' + author + '\n' +
    '        </blockquote>'
  );
}

function renderReviewsSection(c) {
  const reviews = (c.reviews || []).filter(Boolean);
  if (!reviews.length) return '';
  const cards = reviews.map(renderReviewCard).join('\n');
  const note = c.reviewsNote
    ? '\n        <p class="block-note">' + e(c.reviewsNote) + '</p>'
    : '';
  return (
    '      <section class="block" id="reviews">\n' +
    '        <h2>Отзывы клиентов</h2>\n' +
    '        <div class="review-grid">\n' + cards + '\n        </div>' + note + '\n' +
    '      </section>'
  );
}

function renderContactsSection(c) {
  const rows = [];

  if (c.address) {
    const note = c.addressNote
      ? '<br><span class="service-desc">' + e(c.addressNote) + '</span>'
      : '';
    rows.push(
      '          <div class="contact-row">\n' +
      '            <span class="contact-label">Адрес</span>\n' +
      '            <span class="contact-value">' + e(c.address) + note + '</span>\n' +
      '          </div>'
    );
  }

  const phones = (c.phones || []).filter(p => p && p.display);
  if (phones.length) {
    const items = phones.map(p => {
      if (p.href) {
        return '              <li><a href="' + e(p.href) + '">' + e(p.display) + '</a></li>';
      }
      return '              <li>' + e(p.display) + '</li>';
    }).join('\n');
    rows.push(
      '          <div class="contact-row">\n' +
      '            <span class="contact-label">Телефон</span>\n' +
      '            <ul class="contact-list">\n' + items + '\n            </ul>\n' +
      '          </div>'
    );
  }

  if (c.hours) {
    const note = c.hoursNote
      ? '<br><span class="service-desc">' + e(c.hoursNote) + '</span>'
      : '';
    rows.push(
      '          <div class="contact-row">\n' +
      '            <span class="contact-label">Часы работы</span>\n' +
      '            <span class="contact-value">' + e(c.hours) + note + '</span>\n' +
      '          </div>'
    );
  }

  if (c.booking && c.booking.url) {
    rows.push(
      '          <div class="contact-row">\n' +
      '            <span class="contact-label">Онлайн-запись</span>\n' +
      '            <span class="contact-value"><a href="' + e(c.booking.url) +
      '" target="_blank" rel="noopener">' + e(c.booking.label || 'Записаться онлайн') + '</a></span>\n' +
      '          </div>'
    );
  }

  const socials = (c.socials || []).filter(s => s && s.url);
  if (socials.length) {
    const items = socials.map(s =>
      '              <li><a href="' + e(s.url) + '"' +
      (s.url.startsWith('http') ? ' target="_blank" rel="noopener"' : '') +
      '>' + e(s.label) + '</a></li>'
    ).join('\n');
    rows.push(
      '          <div class="contact-row">\n' +
      '            <span class="contact-label">' + (socials.some(s => s.label === 'ВКонтакте' || s.label === 'WhatsApp') ? 'Соцсети и мессенджеры' : 'Контакты') + '</span>\n' +
      '            <ul class="contact-list">\n' + items + '\n            </ul>\n' +
      '          </div>'
    );
  }

  if (c.contactsNote) {
    rows.push('          <p class="block-note">' + e(c.contactsNote) + '</p>');
  }

  return (
    '      <section class="block" id="contacts">\n' +
    '        <h2>Контакты</h2>\n' +
    '        <div class="contacts-card">\n' + rows.join('\n') + '\n        </div>\n' +
    '      </section>'
  );
}

function renderPage(template, c) {
  const title = c.name + ' — ' + c.niche + ', ' + c.city + ' | Демо-концепт';
  const brandMark = (c.name || '•').trim().charAt(0).toUpperCase();
  const values = {
    '{{TITLE}}': e(title),
    '{{CSS_PATH}}': '../styles.css',
    '{{THEME_CSS_PATH}}': '../themes/' + c.slug + '.css',
    '{{SLUG}}': e(c.slug),
    '{{NICHE}}': e(c.niche),
    '{{CITY}}': e(c.city),
    '{{NAME}}': e(c.name),
    '{{BRAND_MARK}}': e(brandMark),
    '{{HEADER_CTA}}': renderHeaderCta(c),
    '{{ORG_TYPE}}': c.orgType ? '\n        <p class="org-type">' + e(c.orgType) + '</p>' : '',
    '{{RATING}}': renderRating(c),
    '{{HERO_TAGLINE}}': e(c.heroTagline || ''),
    '{{HERO_ACTIONS}}': renderActions(c),
    '{{HERO_NOTE}}': '',
    '{{SERVICES_SECTION}}': renderServicesSection(c),
    '{{PHOTOS_SECTION}}': renderPhotoSection(c),
    '{{REVIEWS_SECTION}}': renderReviewsSection(c),
    '{{CONTACTS_SECTION}}': renderContactsSection(c),
    '{{FOOTER_CONTACTS}}': renderFooterContacts(c),
    '{{FOOTER_TAGLINE}}': e(c.heroTagline || ''),
    '{{SOURCE_URL}}': e(c.sourceUrl)
  };
  let html = injectBuildBits(template);
  for (const [token, value] of Object.entries(values)) {
    html = html.split(token).join(value);
  }
  return html;
}

function getSlugsFromCsv() {
  const csvPath = path.join(ROOT, 'data', 'businesses.csv');
  if (!fs.existsSync(csvPath)) return [];
  return fs.readFileSync(csvPath, 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .map(line => line.split(',')[0].trim())
    .filter(Boolean);
}

function renderIndex(template, items) {
  const cards = items.map(c =>
    '          <a class="demo-card" href="' + e(c.slug) + '/index.html">' +
    '<h3>' + e(c.name) + '</h3>' +
    '<span>' + e(c.niche) + ' · ' + e(c.city) + '</span>' +
    '</a>'
  ).join('\n');
  let html = injectBuildBits(template);
  html = html
    .split('{{CSS_PATH}}').join('styles.css')
    .split('{{LIST_ITEMS}}').join(cards);
  return html;
}

function copyThemes() {
  const themesOut = path.join(DIST_DIR, 'themes');
  fs.mkdirSync(themesOut, { recursive: true });
  if (!fs.existsSync(THEMES_DIR)) return;
  for (const file of fs.readdirSync(THEMES_DIR)) {
    if (!file.endsWith('.css')) continue;
    fs.copyFileSync(path.join(THEMES_DIR, file), path.join(themesOut, file));
  }
}

function main() {
  const pageTemplate = readTemplate('page.html');
  const indexTemplate = readTemplate('index.html');
  const styles = readTemplate('styles.css');

  const slugs = getSlugsFromCsv();
  const contents = [];

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.writeFileSync(path.join(DIST_DIR, 'styles.css'), styles);
  const ratingScript = path.join(TEMPLATE_DIR, 'rating.js');
  if (fs.existsSync(ratingScript)) {
    fs.copyFileSync(ratingScript, path.join(DIST_DIR, 'rating.js'));
  }
  copyThemes();

  for (const slug of slugs) {
    const contentPath = path.join(CONTENT_DIR, slug + '.json');
    if (!fs.existsSync(contentPath)) {
      throw new Error('Не найден контент: ' + contentPath);
    }
    const themePath = path.join(THEMES_DIR, slug + '.css');
    if (!fs.existsSync(themePath)) {
      throw new Error('Не найдена тема: ' + themePath);
    }
    const c = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
    if (c.slug !== slug) {
      throw new Error('Слаг в контенте не совпадает с CSV: ' + slug + ' vs ' + c.slug);
    }
    contents.push(c);
    const outDir = path.join(DIST_DIR, slug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      path.join(outDir, 'index.html'),
      renderPage(pageTemplate, c),
      'utf8'
    );
    console.log('Собрано: dist/' + slug + '/index.html');
  }

  fs.writeFileSync(
    path.join(DIST_DIR, 'index.html'),
    renderIndex(indexTemplate, contents),
    'utf8'
  );
  console.log('Собрано: dist/index.html (список демо, ' + contents.length + ')');
}

try {
  main();
} catch (err) {
  console.error('Ошибка сборки:', err.message);
  process.exit(1);
}
