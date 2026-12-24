# Документация API

- [Создание студии](#создание-студии)
- [Панели](#панели)
- [Инструменты](#инструменты)
- [Элементы управления](#элементы-управления)
- [Меню](#меню)
- [Раскладка и сохранение](#раскладка-и-сохранение)
- [Методы экземпляра](#методы-экземпляра)
- [Логотипы](#логотипы)

## Создание студии

```js
import { createStudio } from 'uix-preparatorio';
import 'uix-preparatorio/styles.css';

const studio = await createStudio({
  id: 'example',
  mount: '#app',
  title: 'Название проекта',
  anchor: 'workspace',
  panels: [{ id: 'workspace', title: 'Рабочая область' }],
});
```

`mount` — элемент DOM или CSS-селектор. Содержимое контейнера заменяется интерфейсом. `id` задаёт пространство имён сохранённых настроек и должен начинаться с буквы; допускаются буквы, цифры, `_` и `-`. `title` отображается в верхней строке. `anchor` — id опорной панели, которую нельзя скрыть или удалить. Если `anchor` не указан, используется первая панель. Предполагается одна студия на странице.

Параметр `brand: { logo: url }` добавляет изображение перед названием. Изображение декоративное: название остаётся доступным в виде текста. Без `brand.logo` отображается только название.

## Панели

Массив `panels` содержит описания панелей:

| Поле | Назначение |
| --- | --- |
| `id`, `title` | Уникальный идентификатор и подпись вкладки. |
| `iconPath` | SVG path для значка вкладки с `viewBox="0 0 16 16"`. |
| `mode`, `ref` | Первоначальное положение относительно уже объявленной панели. |
| `hint` | Текст во второй строке заголовка. |
| `hideable` | `false` запрещает скрытие панели через API и меню. |
| `collapsible`, `collapsed` | Возможность сворачивания и начальное состояние. |
| `tools` | `true` размещает внутри панели вертикальную полосу инструментов. |
| `controls` | Массив описаний элементов управления. |
| `footer` | Содержимое футер-слота: строка HTML, DOM-узел или `(context) => …`. |
| `render(container, context)` | Функция для собственного содержимого. |

Доступные варианты `mode`: `split-left`, `split-right`, `split-top`, `split-bottom`, `tab-before`, `tab-after`. Значение `ref` — id панели. Если ссылка не задана, используется опорная панель. Не более одной панели может содержать `tools: true`.

### Футер-слот

`footer` создаёт полосу под телом панели — проигрыватель, строку действий,
счётчики. Слот живёт прямым потомком `section.b-area` с классом `panel-footer`:
поэтому он прижат к низу области, тянется во всю её ширину (включая зону полосы
инструментов) и не прокручивается вместе с содержимым. Своих полей и фона у
слота нет — оформление задаёт содержимое; так полоса совпадает по краям с окном
при любом внутреннем отступе тела.

```js
{
  id: 'animations',
  title: 'Анимации',
  render(container) { /* карточки, списки, разделы */ },
  footer: context => {
    const player = document.createElement('div');
    player.className = 'animation-player';
    return player; // можно вернуть и строку с HTML
  },
}
```

Готовый слот доступен как `studio.getFooter(id)`, поэтому его можно наполнять и
после инициализации. Геометрию слота задаёт CSS-класс `.panel-footer` — если
разметку строит приложение мимо `buildPanel` (своя оболочка на `AreaWidget`),
достаточно положить элемент с этим классом прямым потомком `section.b-area`.

`render` вызывается при создании панели до завершения инициализации, поэтому `context.studio` в момент вызова ещё не доступен. В обработчиках событий, вызванных после инициализации, это свойство возвращает экземпляр студии.

## Инструменты

```js
{
  id: 'settings',
  label: 'Настройки',
  iconPath: 'M2 4h12 M2 8h12 M2 12h12',
  controls: [{ type: 'text', text: 'Содержимое раздела' }],
}
```

По умолчанию инструмент появляется в боковой полосе. `iconPath` задаёт SVG-значок; если он не указан, можно передать текстовый `glyph`. `rail: false` создаёт вложенный блок в первом разделе. Для инструментов нужны уникальные id, не совпадающие с id панелей. Поддерживаются `controls` и `render`, как для панелей.

Инструмент можно отделить через меню или перетащить в док. Перемещается существующий DOM-узел: поля и обработчики остаются живыми. Положение вынесенных инструментов восстанавливается, если они объявлены в конфигурации при следующем запуске.

### Обзор разделов в полосе инструментов

Полоса инструментов по умолчанию однозначная: активен ровно один раздел.
Библиотека даёт готовую машину состояний «обзор», в которой повторный клик по
активной кнопке её «отжимает» и показывает все разделы сразу. Разметку и
отрисовку приложение оставляет себе — библиотека владеет только состоянием.

```js
import { createRailOverview, rerenderRail } from 'uix-preparatorio';

const overview = createRailOverview({
  initialId: 'standing',
  onChange: ({ currentId, overview }) => paint(currentId, overview),
});

button.addEventListener('click', event => {
  overview.select(group.id, {
    active: button.classList.contains('active'),
    userAction: overview.isUserAction(event),
  });
});
```

`overview.state` — `{ currentId, overview }`. `select(id, { active, userAction })`
включает обзор при повторном клике по активному разделу (`userAction: true`) и
выключает при клике по любому другому; выбранный раздел при включении обзора
сохраняется, чтобы содержимое можно было вернуть. `isUserAction` отличает
настоящий ввод от синтетического `.click()`, а `beginKeyboardSelection()` перед
таким кликом сообщает, что он пришёл с клавиатуры. `setCurrent(id)` фиксирует
раздел, не меняя режим, — нужно, когда состав разделов изменился сам (например,
скрыли текущую группу). `close()` выходит из обзора, оставляя выбор на месте.

Клавиатуру полосы объявляет `attachRailKeyboardNav(rail, { overview, selector })`:
стрелки, `Home` и `End` переводят выбор, `Enter` и пробел помечают активацию как
пользовательскую. Вызов идемпотентен — полосу объявляют и меню инструментов, и
панель приложения, а два обработчика дали бы двойной шаг стрелки. `selector`
задаёт, какие кнопки считать разделами (по умолчанию `.tab`); меню инструментов
просит `.tab:not([hidden])`. Функция возвращает отписку.

### Рейл из разметки: `attachRailPanel`

Если полоса разделов уже есть в разметке, библиотека берёт на себя всё
типовое поведение, а приложению остаётся содержимое разделов.

```js
import { attachRailPanel } from 'uix-preparatorio';

attachRailPanel({
  rail: document.querySelector('#propertyTabs'),
  scroll: document.querySelector('#propertyScroll'),
  title: document.querySelector('#propertyCurrentTool'),
  empty: document.querySelector('#propertyEmpty'),
  labels: { overview: 'Все настройки' },
  activateDocked: id => shell.isToolDocked(id) && (shell.activateTool(id), true),
});
```

| Опция | Назначение |
| --- | --- |
| `rail`, `scroll` | полоса кнопок и контейнер содержимого. |
| `title`, `empty` | название выбранного раздела в шапке и сообщение пустого списка. |
| `labels.overview` | подпись обзора; в обычном режиме берётся `aria-label` кнопки. |
| `dataKey` | ключ `dataset` с id раздела (по умолчанию `tab`). |
| `contentSelector`, `contentIdPrefix` | как найти панели содержимого, если у кнопки нет `aria-controls`. |
| `isAvailable(button)` | какие кнопки считать разделами (скрытые и отделённые в док не в счёт). |
| `activateDocked(id)` | клик по отделённому инструменту: вернуть `true`, чтобы библиотека не переключала раздел. |
| `overview`, `initialId` | своя машина обзора или стартовый раздел. |
| `includeOverview` | встроенная кнопка обзора; по умолчанию `true`. Для взаимоисключающих режимов используйте `false`. |
| `onChange(state)` | вызывается после каждой синхронизации. |

Возвращает `{ state, overview, sync, detach }`. `sync()` пересчитывает разметку
после внешних изменений, `detach()` снимает наблюдение за полосой.

### Рейл из данных: `renderRail`

Если пункты — данные приложения (группы, категории), кнопки рисует библиотека:
значок (`icon`, `iconPath` или `glyph`), подпись, `aria-selected`, активное
состояние, заголовок и прокрутка содержимого к началу. Решение о выборе
принимает `onSelect(id, { active, userAction })` — обычно его передают в
`createRailOverview`.

```js
renderRail(rail, groups.map(g => ({ id: g.id, label: g.label, icon: g.svg })), {
  dataKey: 'animationGroupTab', currentId, overview, title,
  overviewLabel: 'Все разделы', controls: 'animation-game-tool',
  isUserAction: overview.isUserAction,
  onSelect: (id, info) => { overview.select(id, info); repaint(); },
});
```

Кнопка «Все разделы» добавляется по умолчанию и вызывает `onSelect` как
повторный пользовательский выбор текущего раздела. Потребитель должен передать
этот вызов в `createRailOverview` и показать содержимое всех разделов в обзоре;
для рейлов взаимоисключающих режимов задайте `includeOverview: false`. Подпись
настраивается через `overviewLabel`, а стили — через CSS-переменные
`--prep-rail-overview-*`.

`rerenderRail(rail, dataKey, rebuild)` перерисовывает кнопки без потери фокуса:
позиция клавиатуры запоминается по `dataset[dataKey]` до перестройки и
возвращается после, если фокус был на полосе. С исчезнувшего подраздела фокус
переходит на вкладку его раздела. Без этого навигация стрелками
работает только до первой перерисовки.

#### Подразделы

У пункта могут быть подразделы. Пока пункт выбран, они раскрыты под его вкладкой
в общей рамке; в обзоре и при выборе другого пункта ветка сворачивается.

```js
const items = [
  { id: 'face', label: 'Лицо', iconPath: '…' },
  { id: 'hair', label: 'Волосы', iconPath: '…', subsectionsLabel: 'Подразделы волос', subsections: [
    { id: 'style', label: 'Причёска', iconPath: '…', controls: 'hair-section-style' },
    { id: 'zones', label: 'Зоны роста', iconPath: '…', controls: 'hair-section-zones' },
  ] },
];
let subsection = null;

function drawRail({ toTop = false } = {}) {
  renderRail(rail, items, {
    currentId: overview.state.currentId, overview: overview.state.overview,
    currentSubsectionId: subsection, isUserAction: overview.isUserAction,
    onSelect: (id, info) => overview.select(id, info),
    onSelectSubsection: (id, { itemId }) => { subsection = id; openSubsection(itemId, id); drawRail(); },
    scroll: toTop ? scroll : null,
  });
}
```

| Поле или опция | Назначение |
| --- | --- |
| `item.subsections` | подразделы: `id`, `label`, значок (`icon`, `iconPath` или `glyph`) и `controls` — id панели для `aria-controls`. Пустой список ветку не создаёт. |
| `item.subsectionsLabel` | подпись группы подразделов для вспомогательных технологий; по умолчанию `label` пункта. |
| `currentSubsectionId` | открытый подраздел выбранного пункта; `null` — ни один. |
| `onSelectSubsection(id, { itemId, active, userAction })` | клик по подразделу; `active` — он уже был открыт. |

Открытый подраздел хранит приложение: сменить его можно и карточкой, и кнопкой
«назад». После такой смены или смены состава подразделов вызовите `renderRail`
ещё раз без `scroll` — с ним содержимое прокрутится к началу.

Клавиатуру даёт тот же `attachRailKeyboardNav`: `→` на вкладке входит в ветку, `↑`,
`↓`, `Home` и `End` переключают подразделы, `←` возвращает на вкладку. Между
разделами стрелки ходят как обычно, минуя подразделы.

Вид ветки настраивают переменные `--prep-rail-branch-*` (`width`, `padding`, `gap`,
`border`, `radius`, `bg`, `tab-size`, `tab-padding`) и `--prep-rail-subsection-*`
(`size`, `padding`, `gap`, `color`, `hover-bg`, `hover-color`, `active-bg`,
`active-color`, `focus`). Размер вкладок самого рейла — `--prep-rail-tab-size` и
`--prep-rail-tab-padding`.

## Элементы управления

| `type` | Основные поля | Событие |
| --- | --- | --- |
| `heading` | `label` | — |
| `text` | `text` | — |
| `input` | `label`, `value`, `inputType`, `placeholder` | `onChange(value, context)` |
| `select` | `label`, `value`, `options` | `onChange(value, context)` |
| `custom-select` | `label`, `value`, `options` или `groups`, `disabled`, `id` | `onChange(value, context)` |
| `checkbox` | `label`, `value` | `onChange(checked, context)` |
| `range` | `label`, `min`, `max`, `step`, `value` | `onChange(number, context)` при вводе |
| `button` | `label` | `onClick(event, context)` |
| `node` | `node` — существующий DOM-узел | — |

В `select.options` допустимы строки или объекты `{ label, value }`. Текстовые данные вставляются как текст, а не как HTML. Неизвестный тип элемента вызывает ошибку. Валидация и сохранение пользовательских значений относятся к приложению.

### Список с описаниями

`custom-select` создаёт стилизованное поле со своим всплывающим списком. У каждой опции может быть описание; выбранное описание также показывается под полем. Опции можно объединять в группы:

```js
{
  type: 'custom-select',
  id: 'category',
  label: 'Категория',
  value: 'standard',
  groups: [
    { label: 'Основные', options: [
      { value: 'standard', label: 'Стандартная', description: 'Для большинства задач' },
      { value: 'extended', label: 'Расширенная', description: 'Дополнительные настройки' },
    ] },
    { label: 'Другие', options: [
      { value: 'custom', label: 'Пользовательская', description: 'Свои параметры' },
    ] },
  ],
  onChange: value => console.log(value),
}
```

Вместо `groups` можно указать плоский массив `options` со строками или объектами `{ value, label, description?, disabled? }`. Значения приводятся к строкам и должны быть уникальными. При отсутствии или неверном начальном значении выбирается первая доступная опция. `disabled: true` отключает весь список; опции также можно отключать по отдельности. Для совместимости прежний `type: 'select'` остаётся нативным полем.

Список управляется мышью и клавиатурой: стрелки, Home/End, Enter, Escape и Tab. Попап отображается поверх панелей и подстраивается под границы окна.

Компонент можно использовать отдельно от конфигурации:

```js
import { createCustomSelect } from 'uix-preparatorio';
import 'uix-preparatorio/styles.css';

const select = createCustomSelect({
  label: 'Режим',
  options: [{ value: 'basic', label: 'Базовый', description: 'Основные функции' }],
  onChange: value => console.log(value),
});
document.querySelector('#settings').append(select.element);
select.setValue('basic'); // по умолчанию без вызова onChange
// select.setValue('basic', { notify: true }); — уведомить при изменении
// select.setOptions({ options: [...] }); — заменить варианты
// select.setDisabled(true); select.open(); select.close();
// select.destroy(); — удалить компонент и его обработчики
```

Контроллер также содержит `value`, `selectedOption`, `trigger`, `description` и `menu`. Для созданного через `renderControls` элемента можно получить контроллер через `getCustomSelect(element)`; при переданном `id` элемент отмечен атрибутом `data-control-id`. `destroy()` студии освобождает созданные ею компоненты автоматически.

## Сворачиваемые секции

```js
import { initCollapsibleSections } from 'uix-preparatorio';

const sections = initCollapsibleSections({
  root: panelNode,                       // где искать заголовки
  storage: () => state.sections,         // где помнить свёрнутость
  persist: () => save(),                 // как сохранить после переключения
});
```

Секция — заголовок `.section-heading[data-collapsible]` и всё до следующего
заголовка. Содержимое переносится в `.section-body`, заголовок получает стрелку,
`role="button"`, `tabindex="0"` и `aria-expanded`, работает мышью, Enter и
пробелом. По умолчанию состояние хранится в `state.viewport.sections`; опция
`storage` отдаёт своё место хранения. `sections.scan()` подключает новые
заголовки, `sections.refresh()` повторяет раскладку после перерисовки содержимого.

## Ползунки с закрашенной дорожкой

```js
import { installRangeFillSupport } from 'uix-preparatorio';
installRangeFillSupport();   // один раз на документ
```

Chromium не рисует прогресс дорожки, поэтому доля считается скриптом и
попадает в переменную `--range-fill`; правило в `components.css` превращает её
в градиент. Поддерживаются ввод, программные изменения (`value`, `min`, `max`)
и динамически добавленные ползунки. Ручной пересчёт — `syncRangeFills(root)`.

## Меню

```js
menus: [{
  label: 'Файл',
  items: [
    { label: 'Сохранить', onClick: studio => saveDocument(studio) },
    { separator: true },
    { label: 'Закрыть', onClick: () => closeDocument() },
  ],
}]
```

Меню «Инструменты» создаётся автоматически. Его подпись можно изменить через `toolsMenuLabel`. В нём находятся команды отделения инструментов и видимости областей, объявленных при создании студии.

## Раскладка и сохранение

При первом запуске панели располагаются согласно `mode` и `ref`. Можно передать `layout` для точного начального расположения:

```js
layout: {
  type: 'split-area', orientation: 'horizontal', sizes: [0.7, 0.3],
  children: [
    { type: 'tab-area', widgets: ['workspace'], currentIndex: 0 },
    { type: 'tab-area', widgets: ['properties'], currentIndex: 0 },
  ],
}
```

В `tab-area.widgets` перечисляются id панелей. В `split-area.children` находятся вложенные области, `sizes` задаёт их относительные размеры. Сохранённая раскладка имеет приоритет; отсутствующие в конфигурации области пропускаются, новые добавляются в док. Ключи `localStorage` изолированы по `id`: сохраняются раскладка, видимость, порядок инструментов, состояние сворачивания и высоты панелей. Содержимое полей не сохраняется автоматически.

## Методы экземпляра

- `studio.dock`, `studio.panels`, `studio.root` — док, виджеты и корневой элемент.
- `saveLayout()`, `restoreLayout()`, `resetLayout()` — сохранение, восстановление и сброс расположения.
- `setAreaVisible(id, visible)`, `isAreaVisible(id)` — видимость панели.
- `getFooter(id)` — узел футер-слота панели, объявленной с `footer`.
- `createToolWidget(id)`, `returnTool(id)`, `isToolDocked(id)`, `activateTool(id)` — работа с отделяемыми инструментами. `createToolWidget` создаёт виджет, но не помещает его в док автоматически.
- `addPanel(descriptor)`, `removePanel(id)` — добавить или удалить простую панель во время работы. Чтобы восстановить её после перезагрузки, объявите её в `panels`. Сворачиваемые панели и контейнер инструментов должны быть объявлены при инициализации. Динамически добавленные панели не появляются в меню видимости автоматически.
- `destroy()` — снять основные глобальные обработчики и удалить интерфейс.

Для интеграции с существующей разметкой также доступны `AreaWidget`, `createDetachedWidget`, `serializeConfig`, `resolveConfig`, `initToolMenu`, `installVirtualDockSizing`, `installCompactDockSizing`, `renderControls`, `createCustomSelect`, `getCustomSelect`, `disposeCustomSelects`, `createRailOverview`, `attachRailKeyboardNav`, `rerenderRail`, `attachRailPanel`, `renderRail`, `initCollapsibleSections`, `installRangeFillSupport`, `syncRangeFills` и `rangeFillRatio`.

## Логотипы

В пакете доступны два SVG: `uix-preparatorio/logo.svg` — знак на подложке и `uix-preparatorio/mark.svg` — знак на прозрачном фоне. Например:

```js
import mark from 'uix-preparatorio/mark.svg';

await createStudio({
  id: 'my-editor', mount: '#app', title: 'Мой редактор',
  brand: { logo: mark },
  panels: [{ id: 'workspace', title: 'Рабочая область' }],
});
```

Адрес изображения может указывать и на собственный логотип приложения.

#### Иконки и действия в `createCustomSelect`
`createCustomSelect` принимает обычные options/groups с необязательным `icon` — URL изображения, в том числе прозрачный PNG/data URL. Компонент сам отображает его в текущем значении и в списке; изображение декоративное, доступное имя остаётся у текста. Само изображение остаётся прозрачным; у иконки есть тонкая рамка и лёгкий полупрозрачный фон. Их можно настроить через --prep-select-icon-border и --prep-select-icon-bg. В компактном селекте иконка не увеличивает высоту кнопки. `setOptions` и `setValue` обновляют иконки вместе с текстом.

При необходимости `optionActions(option)` возвращает массив `{label, icon?, text?, dataset?, onSelect}` для кнопок возле конкретного варианта. `renderFooter(container, {close})` добавляет, например, действие импорта после списка. Разметку вариантов, портальный popup, фокус и обработчики выбора по-прежнему создаёт и очищает сам компонент. Изображение не передаётся как HTML, а загружается через `img`.

#### Общая прокрутка и структура
`base.css` задаёт единый стиль нативной прокрутки для областей. Дополнительный класс `prep-scroll` явно отмечает прокручиваемые поверхности и применяет те же токены. Тема настраивается только переменными на `:root`: `--prep-scrollbar-thumb`, `--prep-scrollbar-track`, `--prep-scrollbar-width` (`auto`, `thin` или `none`). Не задавайте отдельный scrollbar для структуры: её контент и другие области используют одинаковые правила. Отдельные узкие панели могут намеренно отключать скроллбар.

`prep-structure`, `prep-structure__workspace`, `prep-structure__content prep-scroll`, `prep-structure__stats`, `prep-structure-search`, `prep-tree-row` и `prep-tree-marker` — общие визуальные примитивы структуры. Их палитра и внутренние отступы наследуются от `--prep-structure-surface`, `--prep-structure-text`, `--prep-structure-muted`, `--prep-structure-hover`, `--prep-structure-padding`, `--prep-structure-stat-margin`, `--prep-structure-marker-border` и `--prep-structure-search-*`. Дерево, данные, раскрытие и выбор остаются ответственностью приложения. Поиск может располагаться в общей шапке с классом `prep-structure-header`.
