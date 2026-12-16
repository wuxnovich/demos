# PLAN.md — план cafe-demos (кафе: кофейни, пекарни и т.д.)

## Статус
- [x] Каркас проекта: AGENTS.md, структура папок, шаблон template/,
      build.js, промпты prompts/, скрипты scripts/ перенесены из общей базы
- [ ] База: строки в local businesses.md (сейчас 0; цель 15–20 по нише кафе,
      разные города; человек указывает ссылку 2ГИС, нишу, наличие сайта
      и онлайн-запись, если знает)
- [ ] data/businesses.csv из базы
- [ ] researcher: research/{slug}.md по всем слагам
- [ ] photo-collector: data/photos.md по всем слагам
- [ ] checker: проверка research и photos, правки расхождений
- [ ] Эталон страницы template/reference.md для ниши кафе (создать
      и утвердить с человеком)
- [ ] Контент content/{slug}.json строго из research/*.md, темы
      template/themes/{slug}.css
- [ ] Сборка dist/ (node build.js)
- [ ] Экспорт data/businesses.xlsx (node scripts/export-xlsx.mjs; Excel
      должен быть закрыт)
- [ ] Деплой на GitHub Pages: публикацию согласовать с человеком

## Как отмечать
Ставь [x] только после фактического выполнения шага. Если шаг сорвался — пиши в «Проблемы», не удаляй пункт.

## Проблемы
- Данных пока нет: local businesses.md пуст, data/businesses.csv содержит
  только заголовок, data/photos.md пуст. Страницы не собираются, пока
  нет слагов в CSV.
