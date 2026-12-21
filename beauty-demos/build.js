// build.js — сборка статических демо-страниц из template + content.
// Запуск: node build.js
// Результат: dist/index.html, dist/{slug}/index.html, dist/styles.css, dist/themes/*.css

const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
let ASSET_V = '';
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

// У каждого сайта своя структура: шапка, герой, порядок секций,
// вид услуг, фото, отзывов, контактов и подвала.
const LAYOUTS = {
  'a-a-studiya-krasoty': { header: 'classic', hero: 'editorial', order: ['services', 'photos', 'reviews', 'contacts'], services: 'table', photos: 'grid', reviews: 'quotes', contacts: 'split', footer: 'columns' },
  'aesthetics': { header: 'centered', hero: 'center', order: ['services', 'photos', 'reviews', 'contacts'], services: 'cards', photos: 'masonry', reviews: 'grid', contacts: 'card', footer: 'centered' },
  'aurora': { header: 'split', hero: 'split', order: ['services', 'reviews', 'photos', 'contacts'], services: 'columns', photos: 'feature', reviews: 'slider', contacts: 'banner', footer: 'band' },
  'barbershop-parikmakherskaya': { header: 'classic', hero: 'banner', order: ['services', 'photos', 'contacts', 'reviews'], services: 'list', photos: 'strip', reviews: 'stack', contacts: 'plain', footer: 'compact' },
  'belle': { header: 'centered', hero: 'editorial', order: ['services', 'reviews', 'photos', 'contacts'], services: 'accordion', photos: 'collage', reviews: 'quotes', contacts: 'card', footer: 'centered' },
  'byuti-studiya': { header: 'split', hero: 'center', order: ['services', 'photos', 'reviews', 'contacts'], services: 'cards', photos: 'grid', reviews: 'masonry', contacts: 'split', footer: 'columns' },
  'fixstyle-lounge': { header: 'minimal', hero: 'split', order: ['services', 'reviews', 'contacts', 'photos'], services: 'table', photos: 'strip', reviews: 'grid', contacts: 'banner', footer: 'band' },
  'gulya-style': { header: 'classic', hero: 'center', order: ['reviews', 'services', 'photos', 'contacts'], services: 'compact', photos: 'masonry', reviews: 'slider', contacts: 'card', footer: 'compact' },
  'ivva-viktoriya': { header: 'centered', hero: 'split', order: ['services', 'photos', 'reviews', 'contacts'], services: 'columns', photos: 'feature', reviews: 'stack', contacts: 'split', footer: 'columns' },
  'khan': { header: 'classic', hero: 'banner', order: ['services', 'photos', 'reviews', 'contacts'], services: 'accordion', photos: 'collage', reviews: 'quotes', contacts: 'card', footer: 'band' },
  'kraski': { header: 'split', hero: 'editorial', order: ['services', 'photos', 'reviews', 'contacts'], services: 'cards', photos: 'grid', reviews: 'masonry', contacts: 'banner', footer: 'centered' },
  'mais-women-space': { header: 'centered', hero: 'editorial', order: ['services', 'photos', 'reviews', 'contacts'], services: 'list', photos: 'feature', reviews: 'quotes', contacts: 'split', footer: 'compact' },
  'parikmakherskaya': { header: 'minimal', hero: 'compact', order: ['services', 'contacts', 'photos', 'reviews'], services: 'compact', photos: 'strip', reviews: 'stack', contacts: 'plain', footer: 'compact' },
  'place-of-nails': { header: 'classic', hero: 'split', order: ['services', 'photos', 'reviews', 'contacts'], services: 'table', photos: 'masonry', reviews: 'grid', contacts: 'card', footer: 'columns' },
  'sa-beauty': { header: 'split', hero: 'center', order: ['services', 'photos', 'reviews', 'contacts'], services: 'accordion', photos: 'collage', reviews: 'slider', contacts: 'split', footer: 'band' },
  'sava-beauty': { header: 'centered', hero: 'banner', order: ['services', 'photos', 'reviews', 'contacts'], services: 'cards', photos: 'feature', reviews: 'quotes', contacts: 'banner', footer: 'centered' },
  'shuga-hus': { header: 'minimal', hero: 'editorial', order: ['reviews', 'services', 'photos', 'contacts'], services: 'columns', photos: 'grid', reviews: 'stack', contacts: 'card', footer: 'compact' },
  'siti-star': { header: 'classic', hero: 'compact', order: ['services', 'photos', 'contacts', 'reviews'], services: 'list', photos: 'strip', reviews: 'masonry', contacts: 'plain', footer: 'columns' },
  'sky-lounge': { header: 'split', hero: 'split', order: ['services', 'reviews', 'photos', 'contacts'], services: 'cards', photos: 'collage', reviews: 'slider', contacts: 'banner', footer: 'band' },
  'strizhka-darom': { header: 'minimal', hero: 'banner', order: ['services', 'photos', 'reviews', 'contacts'], services: 'compact', photos: 'grid', reviews: 'grid', contacts: 'plain', footer: 'compact' },
  'vash-hit': { header: 'classic', hero: 'center', order: ['services', 'reviews', 'photos', 'contacts'], services: 'table', photos: 'masonry', reviews: 'quotes', contacts: 'split', footer: 'columns' }
};

const DEFAULT_LAYOUT = { header: 'classic', hero: 'left', order: ['services', 'photos', 'reviews', 'contacts'], services: 'list', photos: 'grid', reviews: 'grid', contacts: 'card', footer: 'columns' };

function renderRating(c) {
  if (!c.rating || !c.rating.value) return '';
  const count = c.rating.count ? ' · ' + e(c.rating.count) : '';
  const firmMatch = String(c.sourceUrl || '').match(/\/firm\/(\d+)/);
  const firmAttr = firmMatch ? ' data-firm-id="' + e(firmMatch[1]) + '"' : '';
  return (
    '<p class="rating"' + firmAttr + ' data-reveal style="--reveal-delay:140ms"><span class="star">★</span> ' +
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
  return out.join('\n          ');
}

function renderHeaderCta(c) {
  const firstPhone = (c.phones || []).find(p => p && p.href && p.display);
  if (!firstPhone) return '';
  return (
    '<a class="btn btn-primary" href="' + e(firstPhone.href) + '">' +
    e(firstPhone.display) + '</a>'
  );
}

function renderBrandMark(c) {
  if (c.logo) {
    return '<span class="brand-mark brand-mark-logo" aria-hidden="true"><img src="../assets/' + e(c.logo) + '" alt=""></span>';
  }
  return '<span class="brand-mark" aria-hidden="true">' + e((c.name || '•').trim().charAt(0).toUpperCase()) + '</span>';
}

function renderHeader(c, layout) {
  const tabs = [
    ['#about', 'О компании'],
    ['#services', 'Услуги и цены'],
    ['#photos', 'Фото'],
    ['#reviews', 'Отзывы'],
    ['#contacts', 'Контакты']
  ].map(([href, label]) => '        <a class="tab" href="' + href + '">' + label + '</a>').join('\n');
  return (
    '  <header class="site-header" id="top">\n' +
    '    <div class="container header-inner">\n' +
    '      <a class="brand" href="#top" aria-label="' + e(c.name) + ' — наверх">\n' +
    '        ' + renderBrandMark(c) + '\n' +
    '        <span class="brand-text">\n' +
    '          <strong>' + e(c.name) + '</strong>\n' +
    '          <small>' + e(c.niche) + ' · ' + e(c.city) + '</small>\n' +
    '        </span>\n' +
    '      </a>\n' +
    '      <nav class="tabs" aria-label="Разделы страницы">\n' + tabs + '\n      </nav>\n' +
    '      <div class="header-cta">' + renderHeaderCta(c) + '</div>\n' +
    '    </div>\n' +
    '  </header>'
  );
}

function renderHero(c, layout) {
  const eyebrow = '<p class="eyebrow" data-reveal>' + e(c.niche) + ' · ' + e(c.city) + '</p>';
  const title = '<h1 data-reveal style="--reveal-delay:80ms">' + e(c.name) + '</h1>';
  const orgType = c.orgType ? '<p class="org-type" data-reveal style="--reveal-delay:120ms">' + e(c.orgType) + '</p>' : '';
  const rating = renderRating(c);
  const tagline = '<p class="tagline" data-reveal style="--reveal-delay:200ms">' + e(c.heroTagline || '') + '</p>';
  const actions = '<div class="actions" data-reveal style="--reveal-delay:300ms">' + renderActions(c) + '</div>';

  if (layout.hero === 'split') {
    const phone = (c.phones || []).find(p => p && p.display);
    const facts = [];
    if (c.address) facts.push('<li><span>Адрес</span><strong>' + e(c.address) + '</strong></li>');
    if (c.hours) facts.push('<li><span>Часы работы</span><strong>' + e(c.hours) + '</strong></li>');
    if (phone) facts.push('<li><span>Телефон</span><strong>' + e(phone.display) + '</strong></li>');
    return (
      '    <section class="hero hero-split" id="about">\n' +
      '      <div class="container hero-inner">\n' +
      '        <div class="hero-copy">\n          ' + eyebrow + '\n          ' + title + '\n          ' + orgType + '\n          ' + rating + '\n          ' + tagline + '\n          ' + actions + '\n        </div>\n' +
      '        <aside class="hero-card" data-reveal style="--reveal-delay:260ms">\n' +
      '          <div class="hero-card-mark" aria-hidden="true">' + e((c.name || '•').trim().charAt(0).toUpperCase()) + '</div>\n' +
      '          <ul class="hero-facts">\n' + facts.map(f => '            ' + f).join('\n') + '\n          </ul>\n' +
      '        </aside>\n' +
      '      </div>\n' +
      '    </section>'
    );
  }

  if (layout.hero === 'banner') {
    return (
      '    <section class="hero hero-banner" id="about">\n' +
      '      ' + (c.logo
        ? ''
        : '<div class="hero-watermark" aria-hidden="true">' + e((c.name || '•').trim().charAt(0).toUpperCase()) + '</div>') + '\n' +
      '      <div class="container hero-inner">\n' +
      '        ' + eyebrow + '\n        ' + title + '\n        ' + orgType + '\n        <div class="hero-banner-row">\n          ' + rating + '\n          ' + tagline + '\n        </div>\n        ' + actions + '\n      </div>\n' +
      '    </section>'
    );
  }

  if (layout.hero === 'compact') {
    return (
      '    <section class="hero hero-compact" id="about">\n' +
      '      <div class="container hero-inner">\n' +
      '        <div class="hero-compact-top">\n          ' + eyebrow + '\n          ' + title + '\n        </div>\n' +
      '        <div class="hero-compact-bottom">\n          ' + orgType + '\n          ' + rating + '\n          ' + tagline + '\n          ' + actions + '\n        </div>\n' +
      '      </div>\n' +
      '    </section>'
    );
  }

  if (layout.hero === 'editorial') {
    return (
      '    <section class="hero hero-editorial" id="about">\n' +
      '      <div class="container hero-inner">\n' +
      '        <div class="hero-editorial-title">\n          ' + eyebrow + '\n          ' + title + '\n          ' + orgType + '\n        </div>\n' +
      '        <div class="hero-editorial-copy">\n          ' + rating + '\n          ' + tagline + '\n          ' + actions + '\n        </div>\n' +
      '      </div>\n' +
      '    </section>'
    );
  }

  if (layout.hero === 'center') {
    return (
      '    <section class="hero hero-center" id="about">\n' +
      '      <div class="container hero-inner">\n' +
      '        ' + eyebrow + '\n        ' + title + '\n        ' + orgType + '\n        ' + rating + '\n        ' + tagline + '\n        ' + actions + '\n      </div>\n' +
      '    </section>'
    );
  }

  return (
    '    <section class="hero hero-left" id="about">\n' +
    '      <div class="container hero-inner">\n' +
    '        ' + eyebrow + '\n        ' + title + '\n        ' + orgType + '\n        ' + rating + '\n        ' + tagline + '\n        ' + actions + '\n      </div>\n' +
    '    </section>'
  );
}

function renderServiceItem(item) {
  const parts = [];
  const options = Array.isArray(item.priceOptions)
    ? item.priceOptions.filter(o => o && o.duration && o.price)
    : [];
  if (item.name) parts.push('            <span class="service-name">' + e(item.name) + '</span>');
  if (item.desc) {
    parts.push(
      '            <button class="service-more" type="button" data-service-more>Подробнее</button>',
      '            <span class="service-full" hidden>' + e(item.desc) + '</span>'
    );
  }
  if (options.length) {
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

function renderServicesSection(c, layout) {
  const groups = (c.serviceGroups || []).filter(g => g && (g.items && g.items.length));
  if (!groups.length && !c.servicesNote && !c.payments) return '';
  const variant = layout.services;
  const groupHtml = groups.map((g, idx) => {
    const items = g.items.map(renderServiceItem).join('\n');
    const note = g.note ? '\n          <p class="block-note">' + e(g.note) + '</p>' : '';
    const delay = ' style="--reveal-delay:' + (idx % 4) * 70 + 'ms"';
    if (variant === 'accordion') {
      return (
        '        <details class="service-group" open data-reveal' + delay + '>\n' +
        '          <summary><h3>' + e(g.title) + '</h3></summary>' + note + '\n' +
        '          <ul class="service-list">\n' + items + '\n          </ul>\n' +
        '        </details>'
      );
    }
    return (
      '        <div class="service-group" data-reveal' + delay + '>\n' +
      '          <h3>' + e(g.title) + '</h3>' + note + '\n' +
      '          <ul class="service-list">\n' + items + '\n          </ul>\n' +
      '        </div>'
    );
  }).join('\n');
  const notes = [];
  if (c.servicesNote) notes.push('        <p class="block-note" data-reveal>' + e(c.servicesNote) + '</p>');
  if (c.payments) notes.push('        <p class="block-note" data-reveal>' + e(c.payments) + '</p>');
  if (c.priceNote) notes.push('        <p class="block-note" data-reveal>' + e(c.priceNote) + '</p>');
  return (
    '      <section class="block services-' + variant + '" id="services">\n' +
    '        <h2 data-reveal>Услуги и цены</h2>\n' +
    '        <div class="service-groups service-groups-' + variant + '">\n' + groupHtml + '\n        </div>\n' +
    notes.join('\n') + (notes.length ? '\n' : '') +
    '      </section>'
  );
}

function renderPhotoSection(c, layout) {
  const photos = (c.photos || []).filter(Boolean);
  if (!photos.length) return '';
  const variant = layout.photos;
  const altBase = c.name + ' — ' + c.niche + ', ' + c.city;
  const fig = (url, i, cls) => {
    const alt = altBase + ', фото ' + (i + 1);
    const loading = i === 0 ? '' : ' loading="lazy"';
    return '        <figure' + (cls ? ' class="' + cls + '"' : '') + ' data-reveal style="--reveal-delay:' + ((i % 4) * 80) + 'ms"><img src="' + e(url) + '" alt="' + e(alt) + '"' + loading + '></figure>';
  };
  let inner;
  if (variant === 'strip') {
    inner = '        <div class="photo-strip">\n' + photos.map((u, i) => fig(u, i)).join('\n') + '\n        </div>';
  } else if (variant === 'feature') {
    const rest = photos.slice(1);
    inner = '        <div class="photo-feature">\n' + fig(photos[0], 0, 'photo-feature-main') + '\n' +
      (rest.length ? '          <div class="photo-thumbs">\n' + rest.map((u, i) => fig(u, i + 1)).join('\n') + '\n          </div>\n' : '') +
      '        </div>';
  } else if (variant === 'collage') {
    inner = '        <div class="photo-collage">\n' + photos.map((u, i) => fig(u, i, i === 0 ? 'photo-collage-main' : '')).join('\n') + '\n        </div>';
  } else if (variant === 'masonry') {
    inner = '        <div class="photo-grid photo-masonry">\n' + photos.map((u, i) => fig(u, i)).join('\n') + '\n        </div>';
  } else {
    inner = '        <div class="photo-grid">\n' + photos.map((u, i) => fig(u, i)).join('\n') + '\n        </div>';
  }
  return (
    '      <section class="block photos-' + variant + '" id="photos">\n' +
    '        <h2 data-reveal>Фото</h2>\n' + inner + '\n' +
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
    '        <blockquote class="review-card" data-reveal>\n' +
    '          <p class="review-text">' + e(text) + '</p>' + author + '\n' +
    '        </blockquote>'
  );
}

function renderReviewsSection(c, layout) {
  const reviews = (c.reviews || []).filter(Boolean);
  if (!reviews.length) return '';
  const variant = layout.reviews;
  const cards = reviews.map(renderReviewCard).join('\n');
  const note = c.reviewsNote
    ? '\n        <p class="block-note">' + e(c.reviewsNote) + '</p>'
    : '';
  const wrapClass = variant === 'slider' ? 'review-slider' : variant === 'stack' ? 'review-stack' : variant === 'masonry' ? 'review-grid review-masonry' : variant === 'quotes' ? 'review-grid review-quotes' : 'review-grid';
  const live = c.liveReviews ? ' data-live-reviews' : '';
  return (
    '      <section class="block reviews-' + variant + '" id="reviews">\n' +
    '        <h2 data-reveal>Отзывы клиентов</h2>\n' +
    '        <div class="' + wrapClass + '"' + live + '>\n' + cards + '\n        </div>' + note + '\n' +
    '      </section>'
  );
}

function renderContactsSection(c, layout) {
  const rows = [];
  if (c.address) {
    const note = c.addressNote ? '<br><span class="service-desc">' + e(c.addressNote) + '</span>' : '';
    rows.push(
      '          <div class="contact-row" data-reveal>\n' +
      '            <span class="contact-label">Адрес</span>\n' +
      '            <span class="contact-value">' + e(c.address) + note + '</span>\n' +
      '          </div>'
    );
  }
  const phones = (c.phones || []).filter(p => p && p.display);
  if (phones.length) {
    const items = phones.map(p => {
      if (p.href) return '              <li><a href="' + e(p.href) + '">' + e(p.display) + '</a></li>';
      return '              <li>' + e(p.display) + '</li>';
    }).join('\n');
    rows.push(
      '          <div class="contact-row" data-reveal>\n' +
      '            <span class="contact-label">Телефон</span>\n' +
      '            <ul class="contact-list">\n' + items + '\n            </ul>\n' +
      '          </div>'
    );
  }
  if (c.hours) {
    const note = c.hoursNote ? '<br><span class="service-desc">' + e(c.hoursNote) + '</span>' : '';
    rows.push(
      '          <div class="contact-row" data-reveal>\n' +
      '            <span class="contact-label">Часы работы</span>\n' +
      '            <span class="contact-value">' + e(c.hours) + note + '</span>\n' +
      '          </div>'
    );
  }
  if (c.booking && c.booking.url) {
    rows.push(
      '          <div class="contact-row" data-reveal>\n' +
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
      '          <div class="contact-row" data-reveal>\n' +
      '            <span class="contact-label">' + (socials.some(s => s.label === 'ВКонтакте' || s.label === 'WhatsApp') ? 'Соцсети и мессенджеры' : 'Контакты') + '</span>\n' +
      '            <ul class="contact-list">\n' + items + '\n            </ul>\n' +
      '          </div>'
    );
  }
  if (c.contactsNote) rows.push('          <p class="block-note" data-reveal>' + e(c.contactsNote) + '</p>');
  if (c.map && c.map.embedUrl) {
    const m = c.map;
    rows.push(
      '          <div class="contact-map" data-reveal>\n' +
      (m.title ? '            <p class="contact-map-title">' + e(m.title) + '</p>\n' : '') +
      '            <div class="contact-map-frame">\n' +
      '              <iframe src="' + e(m.embedUrl) + '" title="' + e(m.title || 'Карта проезда') + '" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>\n' +
      '            </div>\n' +
      (m.routeUrl ? '            <a class="btn btn-primary contact-map-route" href="' + e(m.routeUrl) + '" target="_blank" rel="noopener">' + e(m.routeLabel || 'Построить маршрут') + '</a>\n' : '') +
      '          </div>'
    );
  }
  const variant = layout.contacts;
  const body = rows.join('\n');
  if (variant === 'split') {
    const phone = phones[0];
    return (
      '      <section class="block contacts-split" id="contacts">\n' +
      '        <h2 data-reveal>Контакты</h2>\n' +
      '        <div class="contacts-split-grid">\n' +
      '          <div class="contacts-card">\n' + body + '\n          </div>\n' +
      '          <aside class="contacts-aside" data-reveal style="--reveal-delay:120ms">\n' +
      '            <p class="contacts-aside-title">' + e(c.name) + '</p>\n' +
      '            <p>' + e(c.address || '') + '</p>\n' +
      '            <p>' + e(c.hours || '') + '</p>\n' +
      (phone ? '            <a class="btn btn-primary" href="' + e(phone.href || '#') + '">Позвонить</a>\n' : '') +
      '          </aside>\n' +
      '        </div>\n' +
      '      </section>'
    );
  }
  if (variant === 'plain') {
    return (
      '      <section class="block contacts-plain" id="contacts">\n' +
      '        <h2 data-reveal>Контакты</h2>\n' +
      '        <div class="contacts-plain-list">\n' + body + '\n        </div>\n' +
      '      </section>'
    );
  }
  if (variant === 'banner') {
    return (
      '      <section class="block contacts-banner" id="contacts">\n' +
      '        <div class="contacts-banner-inner">\n' +
      '          <h2 data-reveal>Контакты</h2>\n' +
      '          <div class="contacts-banner-grid">\n' + body + '\n          </div>\n' +
      '        </div>\n' +
      '      </section>'
    );
  }
  return (
    '      <section class="block contacts-card-section" id="contacts">\n' +
    '        <h2 data-reveal>Контакты</h2>\n' +
    '        <div class="contacts-card">\n' + body + '\n        </div>\n' +
    '      </section>'
  );
}

function renderFooterContacts(c) {
  const parts = [];
  const phones = (c.phones || []).filter(p => p && p.display);
  if (phones.length) {
    const items = phones.map(p => {
      const text = e(p.display);
      return p.href ? '<a href="' + e(p.href) + '">' + text + '</a>' : text;
    }).join('<br>');
    parts.push('<p>' + items + '</p>');
  }
  if (c.address) parts.push('<p>' + e(c.address) + '</p>');
  if (c.hours) parts.push('<p>' + e(c.hours) + '</p>');
  return parts.join('\n          ');
}

function renderFooter(c, layout) {
  const nav = [
    ['#about', 'О компании'],
    ['#services', 'Услуги и цены'],
    ['#photos', 'Фото'],
    ['#reviews', 'Отзывы'],
    ['#contacts', 'Контакты']
  ].map(([href, label]) => '            <a href="' + href + '">' + label + '</a>').join('\n');
  return (
    '  <footer class="site-footer footer-' + layout.footer + '">\n' +
    '    <div class="container">\n' +
    '      <div class="footer-grid">\n' +
    '        <div class="footer-col footer-brand">\n' +
    '          <strong>' + e(c.name) + '</strong>\n' +
    '          <p>' + e(c.niche) + ' · ' + e(c.city) + '</p>\n' +
    '          <p>' + e(c.heroTagline || '') + '</p>\n' +
    '        </div>\n' +
    '        <div class="footer-col">\n' +
    '          <h4>Разделы</h4>\n' +
    '          <nav class="footer-nav" aria-label="Разделы страницы">\n' + nav + '\n          </nav>\n' +
    '        </div>\n' +
    '        <div class="footer-col footer-contact">\n' +
    '          <h4>Контакты</h4>\n' +
    '          ' + renderFooterContacts(c) + '\n' +
    '        </div>\n' +
    '      </div>\n' +
    '      <div class="footer-bottom">\n' +
    '        <p><strong>Демо-концепт.</strong> Это демонстрационная страница, а не официальный сайт организации.</p>\n' +
    '        <p><a href="' + e(c.sourceUrl) + '" target="_blank" rel="noopener">Карточка организации в 2ГИС</a></p>\n' +
    '      </div>\n' +
    '    </div>\n' +
    '  </footer>'
  );
}

function renderModal() {
  return (
    '  <dialog class="service-modal" id="service-modal" aria-labelledby="service-modal-title">\n' +
    '    <div class="service-modal-body">\n' +
    '      <button class="service-modal-close" type="button" aria-label="Закрыть">×</button>\n' +
    '      <h3 class="service-modal-title" id="service-modal-title"></h3>\n' +
    '      <p class="service-modal-meta" hidden></p>\n' +
    '      <p class="service-modal-text"></p>\n' +
    '    </div>\n' +
    '  </dialog>'
  );
}

function renderPage(template, c) {
  const layout = LAYOUTS[c.slug] || DEFAULT_LAYOUT;
  const title = c.name + ' — ' + c.niche + ', ' + c.city + ' | Демо-концепт';
  const sections = {
    services: renderServicesSection(c, layout),
    photos: renderPhotoSection(c, layout),
    reviews: renderReviewsSection(c, layout),
    contacts: renderContactsSection(c, layout)
  };
  const ordered = layout.order.map(key => sections[key]).filter(Boolean).join('\n\n');
  const values = {
    '{{TITLE}}': e(title),
    '{{CSS_PATH}}': '../styles.css?v=' + ASSET_V,
    '{{THEME_CSS_PATH}}': '../themes/' + c.slug + '.css?v=' + ASSET_V,
    '{{RATING_JS}}': '../rating.js?v=' + ASSET_V,
    '{{MODAL_JS}}': '../modal.js?v=' + ASSET_V,
    '{{SLUG}}': e(c.slug),
    '{{HEADER}}': renderHeader(c, layout),
    '{{HERO}}': renderHero(c, layout),
    '{{SECTIONS}}': ordered,
    '{{FOOTER}}': renderFooter(c, layout),
    '{{MODAL}}': renderModal(),
    '{{BODY_CLASSES}}': 'theme-' + e(c.slug) + ' layout-' + e(c.slug) +
      ' header-' + layout.header + ' hero-' + layout.hero +
      ' footer-' + layout.footer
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
    '          <a class="demo-card" data-reveal href="' + e(c.slug) + '/index.html">' +
    '<h3>' + e(c.name) + '</h3>' +
    '<span>' + e(c.niche) + ' · ' + e(c.city) + '</span>' +
    '</a>'
  ).join('\n');
  let html = injectBuildBits(template);
  html = html
    .split('{{CSS_PATH}}').join('styles.css?v=' + ASSET_V)
    .split('{{LIST_ITEMS}}').join(cards);
  return html;
}

function copyAssets() {
  const assetsSrc = path.join(ROOT, 'assets');
  if (!fs.existsSync(assetsSrc)) return;
  const assetsOut = path.join(DIST_DIR, 'assets');
  fs.mkdirSync(assetsOut, { recursive: true });
  for (const file of fs.readdirSync(assetsSrc)) {
    const src = path.join(assetsSrc, file);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(assetsOut, file));
  }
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
  ASSET_V = Date.now().toString(36);
  const pageTemplate = readTemplate('page.html');
  const indexTemplate = readTemplate('index.html');
  const styles = readTemplate('styles.css');

  const slugs = getSlugsFromCsv();
  const contents = [];

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.writeFileSync(path.join(DIST_DIR, 'styles.css'), styles);
  for (const script of ['rating.js', 'modal.js']) {
    const src = path.join(TEMPLATE_DIR, script);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DIST_DIR, script));
  }
  copyThemes();
  copyAssets();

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
