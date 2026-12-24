import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { attachRailKeyboardNav, createRailOverview } from '../src/app/rail-overview.js';
import { renderRail } from '../src/app/rail.js';

const HAIR = [
  { id: 'style', label: 'Причёска', iconPath: 'M1 1h2', controls: 'hair-section-style' },
  { id: 'zones', label: 'Зоны', glyph: '✳' },
  { id: 'texture', label: 'Текстура', icon: '<svg></svg>' },
];

/** Рейл приложения целиком: машина обзора, перерисовка, клавиатура. */
function mount(t, { hair = HAIR } = {}) {
  const dom = new JSDOM('<nav></nav><button id="outside"></button>');
  const previous = globalThis.document;
  globalThis.document = dom.window.document;
  t.after(() => { globalThis.document = previous; dom.window.close(); });
  const rail = document.querySelector('nav');
  const app = { rail, subsection: null, hair, picks: [] };
  app.draw = () => renderRail(rail, [
    { id: 'face', label: 'Лицо' },
    { id: 'hair', label: 'Волосы', subsections: app.hair, subsectionsLabel: 'Подразделы волос' },
    { id: 'body', label: 'Тело', subsections: [] },
  ], {
    currentId: app.overview.state.currentId,
    overview: app.overview.state.overview,
    currentSubsectionId: app.subsection,
    isUserAction: app.overview.isUserAction,
    onSelect: (id, info) => app.overview.select(id, info),
    onSelectSubsection: (id, info) => { app.picks.push([id, info]); app.subsection = id; app.draw(); },
  });
  app.overview = createRailOverview({ initialId: 'face', onChange: app.draw });
  app.draw();
  attachRailKeyboardNav(rail, { overview: app.overview });
  app.tab = (id) => rail.querySelector(`[data-tab="${id}"]`);
  app.subs = () => [...rail.querySelectorAll('.prep-rail-subsection')];
  app.sub = (id) => rail.querySelector(`[data-rail-subsection="${id}"]`);
  app.key = (key, init = {}) => {
    const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    document.activeElement.dispatchEvent(event);
    return event;
  };
  app.focus = () => document.activeElement.dataset.railSubsection ?? document.activeElement.dataset.tab ?? document.activeElement.tagName;
  return app;
}

test('ветка раскрыта только под выбранным пунктом', (t) => {
  const app = mount(t);
  assert.equal(app.subs().length, 0);
  assert.equal(app.tab('hair').getAttribute('aria-expanded'), 'false');
  assert.equal(app.tab('face').hasAttribute('aria-expanded'), false);

  app.overview.select('hair');
  const branch = app.tab('hair').parentElement;
  assert.equal(branch.className, 'prep-rail-branch');
  assert.equal(app.tab('hair').getAttribute('aria-expanded'), 'true');
  assert.equal(branch.querySelector('[role="group"]').getAttribute('aria-label'), 'Подразделы волос');
  assert.deepEqual(app.subs().map((b) => b.dataset.railSubsection), ['style', 'zones', 'texture']);
  assert.equal(app.sub('style').getAttribute('aria-controls'), 'hair-section-style');
  assert.equal(app.sub('zones').hasAttribute('aria-controls'), false);
  assert.ok(app.sub('style').querySelector('path') && app.sub('zones').querySelector('.tab-glyph') && app.sub('texture').querySelector('svg'));
  assert.deepEqual([...app.rail.querySelectorAll('.tab')].map((b) => b.dataset.tab), ['face', 'hair', 'body']);

  app.overview.select('hair', { active: true });
  assert.equal(app.overview.state.overview, true);
  assert.equal(app.rail.querySelector('.prep-rail-branch'), null);

  app.overview.select('body');
  assert.equal(app.rail.querySelector('.prep-rail-branch'), null, 'пустой список ветку не создаёт');
  assert.equal(app.tab('body').hasAttribute('aria-expanded'), false);
});

test('выбор подраздела отдаётся наружу и не трогает раздел', (t) => {
  const app = mount(t);
  app.overview.select('hair');
  app.sub('zones').click();
  app.sub('zones').click();
  assert.deepEqual(app.picks, [
    ['zones', { itemId: 'hair', active: false, userAction: false }],
    ['zones', { itemId: 'hair', active: true, userAction: false }],
  ]);
  assert.deepEqual(app.subs().map((b) => b.getAttribute('aria-pressed')), ['false', 'true', 'false']);
  assert.deepEqual(app.overview.state, { currentId: 'hair', overview: false });
});

test('стрелки проходят разделы насквозь и не теряют фокус на раскрытой ветке', (t) => {
  const app = mount(t);
  app.tab('face').focus();
  app.key('ArrowDown');
  assert.equal(app.focus(), 'hair');
  app.key('ArrowDown');
  assert.equal(app.focus(), 'body');
  assert.equal(app.overview.state.currentId, 'body');
});

test('стрелка вправо входит в ветку, влево возвращает на вкладку без обзора', (t) => {
  const app = mount(t);
  app.overview.select('hair');
  app.tab('hair').focus();
  app.key('ArrowRight');
  assert.equal(app.focus(), 'style');
  assert.deepEqual(app.picks.at(-1), ['style', { itemId: 'hair', active: false, userAction: true }]);
  app.key('ArrowDown');
  assert.equal(app.subsection, 'zones');
  app.key('End');
  assert.equal(app.focus(), 'texture');
  app.key('ArrowDown');
  assert.equal(app.focus(), 'style');
  app.key('ArrowUp');
  assert.equal(app.focus(), 'texture');

  app.key('ArrowLeft');
  assert.equal(app.focus(), 'hair');
  assert.equal(app.overview.state.overview, false);
  const count = app.picks.length;
  app.key('ArrowRight');
  assert.equal(app.focus(), 'texture', 'возвращает на открытый подраздел');
  assert.equal(app.picks.length, count);

  assert.equal(app.key('ArrowLeft', { altKey: true }).defaultPrevented, false);
  assert.equal(app.focus(), 'texture');
  app.key('ArrowLeft');
  app.key('ArrowUp');
  assert.equal(app.key('ArrowRight').defaultPrevented, false, 'без ветки стрелка вправо свободна');
});

test('фокус переживает перерисовку, а с исчезнувшего подраздела уходит на вкладку', (t) => {
  const app = mount(t);
  app.overview.select('hair');
  app.sub('zones').focus();
  app.draw();
  assert.equal(app.focus(), 'zones');
  app.hair = HAIR.filter((item) => item.id !== 'zones');
  app.draw();
  assert.equal(app.focus(), 'hair');
  app.sub('style').focus();
  app.overview.select('face');
  assert.equal(app.focus(), 'hair');
  document.querySelector('#outside').focus();
  app.overview.select('hair');
  assert.equal(document.activeElement.id, 'outside');
});
