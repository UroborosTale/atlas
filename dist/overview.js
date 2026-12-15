'use strict';

// Short introductions for the index. The section pages keep the full catalog wording.
const introductions = {
  overview: ['Сквозные процессы', 'Три обзорные схемы о данных турнира, выплатах и восстановлении после сбоя.'],
  collection: ['Сбор данных', 'Как парсер следит за турнирами, фиксирует входы игроков и результаты.'],
  analytics: ['Рейтинг и рынки', 'Как рейтинг игроков влияет на расчёт вероятностей и котировки.'],
  exchange: ['Биржа и турниры', 'От открытия рынка и приёма заявок до расчёта и выплаты выигрыша.'],
  simulation: ['Слежение и симуляции', 'Проверка стратегий маркет-мейкера и устойчивости системы к нагрузке.'],
  poly: ['Интеграция с Poly', 'Планы по обмену данными, проведению торгов и сверке результатов.']
};

function sectionCard(item) {
  const [title, description] = introductions[item.id] || [item.title, item.summary];
  const [tint, color] = AtlasMap.color(item.id);
  const card = anchor('section', item.id, '', {className: 'chapter'});
  card.style.setProperty('--color', color);
  card.style.setProperty('--tint', tint);
  const glyph = element('span', 'chapter-icon');
  glyph.append(AtlasMap.icon(item.id));
  const stats = element('span', 'chapter-stats');
  const count = item.processIds.length;
  if (count) stats.append(portal.icon('layers'), numberLabel(count, 'процесс', 'процесса', 'процессов'), element('i'));
  stats.append(portal.icon('diagram'), schemeCount(item.modelIds.length));
  const heading = element('h3', '', title);
  if (item.scope === 'poly') heading.append(element('span', 'planned', 'В планах'));
  card.append(glyph, heading, element('p', '', description), stats, portal.icon('right'));
  return card;
}

function renderOverview() {
  const hero = element('section', 'hero');
  const intro = element('div', 'hero-copy');
  const picture = element('img', 'hero-art');
  picture.alt = '';
  picture.width = 600;
  picture.height = 340;
  picture.fetchPriority = 'high';
  picture.src = 'table.svg';
  const actions = element('div', 'hero-actions');
  const start = anchor('scenario', 'payout', 'Начать знакомство', {className: 'button primary'});
  start.append(portal.icon('right'));
  const explore = anchor('atlas', null, 'Карта процессов', {className: 'button secondary'});
  explore.prepend(portal.icon('map'));
  actions.append(start, explore);
  intro.append(element('h1', '', 'Атлас процессов'),
    element('p', '', 'Как устроена платформа покерных турниров — от сбора данных и расчёта рейтинга до торгов и выплат.'), actions);
  hero.append(intro, picture);

  const chapters = element('section','overview-block');
  const top = element('div', 'overview-bar');
  const heading = element('h2', '', 'Разделы атласа');
  const choices = element('div', 'views');
  choices.setAttribute('role', 'group');
  choices.setAttribute('aria-label', 'Отображение разделов');
  const grid = element('div', 'chapters');
  function layout(value) {
    grid.dataset.layout = value;
    for (const b of choices.children) b.setAttribute('aria-pressed', String(b.dataset.layout === value));
    state.layout = value;
  }
  for (const [mode, label] of [['cards', 'Сетка'], ['list', 'Список']]) {
    const button = control('', () => { layout(mode); persist(); }, 'view-switch');
    button.dataset.layout = mode;
    button.title = label;
    button.setAttribute('aria-label', label);
    button.append(portal.icon(mode));
    choices.append(button);
  }
  layout(state.layout || 'cards');
  const total = element('div', 'overview-total');
  total.append(numberLabel(processes.length, 'процесс', 'процесса', 'процессов'), element('i'), schemeCount(models.length));
  top.append(heading, total, choices);
  grid.append(...sections.map(sectionCard));
  chapters.append(top, grid);

  const stories = element('section', 'overview-block');
  const bar = element('div', 'overview-bar');
  const more = anchor('scenarios', null, 'Все сценарии');
  more.append(portal.icon('right'));
  bar.append(element('h2', '', 'Сквозные сценарии'), more);
  const list = element('div', 'stories');
  for (const route of routes) {
    const row = anchor('scenario', route.id, '');
    row.append(portal.icon('route'), element('strong', '', route.title), element('span', '', route.goal), portal.icon('next'));
    list.append(row);
  }
  stories.append(bar, list);

  const recent = element('section', 'overview-block last-read');
  if (!$('recent').hidden) {
    recent.append(element('h2', '', 'Недавние схемы'));
    for (const link of $('recent').querySelectorAll('a')) {
      const row = anchor('model',link.querySelector('b').textContent, link.title);
      row.prepend(portal.icon('clock'));
      recent.append(row);
    }
  }
  const footer = element('footer', 'overview-footer');
  footer.append(element('span','','Атлас процессов'), element('span','', 'Версия ' + version.id));
  screen.replaceChildren(hero, chapters, stories, recent, footer);
}
