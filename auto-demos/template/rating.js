// Обновляет рейтинг и число оценок из публичного API отзывов 2ГИС.
// Если запрос не удался, на странице остаются статичные значения из сборки.
(function () {
  var el = document.querySelector('.rating[data-firm-id]');
  if (!el || typeof fetch !== 'function') return;
  var id = el.getAttribute('data-firm-id');
  if (!id) return;
  var valueEl = el.querySelector('.rating-value');
  var countEl = el.querySelector('.rating-count');

  function plural(n) {
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'оценка';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'оценки';
    return 'оценок';
  }

  var url = 'https://public-api.reviews.2gis.com/2.0/branches/' +
    encodeURIComponent(id) + '/reviews?limit=1&is_advertiser=false' +
    '&fields=meta.branch_rating,meta.branch_reviews_count' +
    '&without_my_first_review=false&rated=true&sort_by=date_edited' +
    '&key=6e7e1929-4ea9-4a5d-8c05-d601860389bd';

  fetch(url)
    .then(function (res) { return res.ok ? res.json() : Promise.reject(); })
    .then(function (data) {
      var meta = data && data.meta;
      if (!meta) return;
      if (valueEl && typeof meta.branch_rating === 'number') {
        valueEl.textContent = String(meta.branch_rating);
      }
      if (countEl && typeof meta.branch_reviews_count === 'number') {
        countEl.textContent = ' · ' + meta.branch_reviews_count + ' ' +
          plural(meta.branch_reviews_count);
      }
    })
    .catch(function () {});
})();
