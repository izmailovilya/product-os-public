import { signalNavigation } from './signal-navigation.js'
import {
  escapeHTML as e,
  button,
  pageHeader,
  detailLayout,
  emptyState,
  readingSection,
  textLink,
  notice,
  loadingState,
} from '../ui-components.js'
import { isFeedbackChannel } from '../feedback-loops.js'
import { fetchWeek } from '../user-behavior.js'
import { signalModel, related } from './signal-model.js'

const dayLabel = (day) =>
  /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? new Intl.DateTimeFormat('ru', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(day + 'T12:00Z'))
    : day
const runDate = (run) => (run.week ? 'Неделя по ' + dayLabel(run.week) : dayLabel(run.day))
const sourceNames = {
  sessions: 'Переписки',
  answers: 'Ответы на вопросы',
  reviews: 'Отзывы пользователей',
  ratings: 'Оценки после занятий',
}
const stages = { observations: 'Наблюдения', themes: 'Повторяющиеся ситуации', results: 'Гипотезы и решения' }
function route(params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v))
  return '#signals' + (query.size ? '?' + query : '')
}
function sourceLink(path) {
  if (typeof path !== 'string' || !/^(reports|sources)\//.test(path) || path.includes('..')) return ''
  const url = path.endsWith('.json') ? '/asset' : path.startsWith('reports/') ? '/report' : '/source'
  return textLink({
    label: 'Открыть первоисточник ↗',
    href: url + '?path=' + encodeURIComponent(path),
    attributes: { target: '_blank', rel: 'noopener' },
  })
}
async function readCollections() {
  const response = await fetch('/asset?path=reports%2Fuser-signals%2Fcollections.json', {
    cache: 'no-store',
  })
  if (response.status === 404) return []
  if (!response.ok) throw Error('Не удалось прочитать журнал сборов.')
  const data = await response.json()
  if (data.version !== 1 || !Array.isArray(data.runs)) throw Error('Неизвестный формат журнала сборов.')
  if (
    !data.runs.every(
      (run) =>
        run &&
        typeof run.id === 'string' &&
        typeof run.title === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(run.day) &&
        Array.isArray(run.groups) &&
        Array.isArray(run.records),
    )
  )
    throw Error('Повреждена запись журнала сборов.')
  return data.runs
}
function layout(selected, week, content) {
  return detailLayout({
    className: 'signals-page',
    header: pageHeader({ title: 'Сигналы пользователей' }),
    nav: signalNavigation(selected, week),
    content,
  })
}
const lastSelected = new Map()
function runList(week, more) {
  const history = (week.weeks || []).map((end) => ({
    id: 'week-' + end,
    day: end,
    kind: 'sessions',
    title: 'Разбор разговорной практики',
    week: end,
  }))
  return [...history, ...more].sort(
    (a, b) =>
      b.day.localeCompare(a.day) ||
      (b.collectedAt || '').localeCompare(a.collectedAt || '') ||
      a.title.localeCompare(b.title),
  )
}
function records(group, model) {
  return [...model.nodes].filter(([, n]) => n.group === group)
    .sort(([, a], [, b]) => (b.day || '').localeCompare(a.day || ''))
}
function archiveLink(group, record, week) {
  return route({ tab: 'collection', archive: group, record, week })
}

function archive(model, selected, record, week) {
  const groups = [...model.groups].map(([id, group]) => ({ id, title: group.title, rows: records(id, model) }))
    .filter(group => group.rows.length)
  const links = groups.map(g => textLink({
    label: g.title + ' · ' + g.rows.length, href: archiveLink(g.id, '', week),
  })).join('')
  const group = groups.find(g => g.id === selected)
  const items = group?.rows.map(([id, n]) =>
    '<details class="sig-archive-row"' + (id === record ? ' open data-requested' : '') + '><summary>' +
    '<strong>' + e(n.title) + '</strong><small>' + e(n.caption || dayLabel(n.day)) + '</small></summary>' +
    n.detail.map(line => '<p>' + e(line) + '</p>').join('') +
    textLink({label:'Открыть сбор', href: route({tab:'collection',run:n.run,week})}) +
    (model.evidence.has(id) ? textLink({label:'Основание на карте',href:route({node:id,week})}) : '') + '</details>'
  ).join('') || ''
  return readingSection({title:'Сохранённые записи', content:'<nav class="sig-archive-groups" aria-label="Источники">' +
    links + '</nav>' + (group ? '<h3>' + e(group.title) + '</h3>' + items : '')})
}

export function renderCollection(list, run, week, model) {
  if (!run) return '<p>Сохранённых сборов пока нет.</p>'
  const history = list
    .map(
      (r) =>
        '<a class="sig-run' +
        (r.id === run.id ? ' current' : '') +
        '" ' +
        (r.id === run.id ? 'aria-current="true"' : '') +
        ' href="' +
        e(route({ tab: 'collection', run: r.id, week: r.week || week.current?.end })) +
        '"><small>' +
        e(runDate(r)) +
        ' · ' +
        e(sourceNames[r.kind] || r.kind) +
        '</small><strong>' +
        e(r.title) +
        '</strong></a>',
    )
    .join('')
  let detail = ''
  if (run.week) {
    detail = '<p>' + e(week.current?.start || '') + ' — ' + e(run.week) + '</p>'
    for (const [id, review] of Object.entries(week.review || {})) {
      const q = week.questions?.find((q) => q.id === id)
      detail += readingSection({
        title: q?.title || id,
        intro: review.sessionSet?.scope,
        content:
          '<p>' +
          e(review.finding || '') +
          '</p><p>Историй в разборе · ' +
          (review.sessionSet?.items?.length ?? 'нет разметки') +
          '</p>' +
          textLink({
            href: '#behavior/' + encodeURIComponent(id) + '?week=' + run.week,
            label: 'Открыть разбор',
          }),
      })
    }
    detail += sourceLink('reports/user-behavior/' + run.week + '/report.md')
  } else {
    detail =
      '<p>' +
      e(run.scope || '') +
      '</p><p>' +
      e(run.detail || '') +
      '</p>' +
      (run.groups || [])
        .map(
          (g) =>
            '<div class="sig-count"><strong>' +
            e(model.groups.get(g.group)?.title || g.group) +
            '</strong><span>' +
            e(
              [
                Number.isInteger(g.sent) ? 'Доставлено · ' + g.sent : '',
                Number.isInteger(g.received) ? 'Получено · ' + g.received : '',
              ]
                .filter(Boolean)
                .join(' / '),
            ) +
            '</span></div>',
        )
        .join('') +
      sourceLink(run.source)
  }
  const draftKey = 'finding/' + run.id + '/' + run.draftFindingId
  const draft = run.draftFindingId && model.nodes.get(draftKey)
  if (draft) {
    detail += readingSection({
      title: 'Черновик личного сообщения',
      intro: draft.title,
      content: '<p>' + e(draft.detail.join(' ')) + '</p>',
      actions: textLink({
        label: 'Почему пишем этому человеку',
        href: route({ node: draftKey, week: week.current?.end }),
      }),
    })
  }
  const firstEvidence = run.records?.map(r => 'record/' + r.group + '/' + r.id).find(id => model.evidence.has(id))
  const firstFinding = run.findings?.[0]
  const mapNode = firstEvidence || (firstFinding && 'finding/' + run.id + '/' + firstFinding.id)
  return (
    '<div class="sig-journal"><div><h2>История сборов</h2>' +
    history +
    '</div><article class="sig-run-detail"><small>' +
    e(runDate(run)) +
    ' · ' +
    e(sourceNames[run.kind] || run.kind) +
    '</small><h2>' +
    e(run.title) +
    '</h2>' +
    detail +
    '<div class="sig-links">' +
    (mapNode || run.week ? textLink({label:'Посмотреть на карте',href:route({week:run.week || week.current?.end,node:mapNode})}) : '') +
    '</div></article></div>'
  )
}

export function signalBoard(columns = '') {
  return (
    '<div class="sig-board"><div class="sig-canvas" tabindex="0" role="region" aria-label="Карта связей"><div class="sig-plane"><svg aria-hidden="true"></svg><div class="sig-cols">' + columns + '</div></div></div>' +
      '<div class="sig-controls" role="group" aria-label="Управление картой">' +
      [['in', 'Приблизить', '+'], ['out', 'Отдалить', '−'], ['fit', 'Показать всю карту', '⛶']]
        .map(([action, label, icon]) => '<button type="button" data-view="' + action + '" aria-label="' + label + '" title="' + label + '">' + icon + '</button>').join('') +
      '</div></div>'
  )
}

export async function mountSignals(root, query, channelNodes) {
  const tab = query.get('tab') === 'collection' ? 'collection' : 'map'
  const weekParam = query.get('week') || ''
  root.innerHTML = layout(tab, weekParam, loadingState({ label: 'Загружаем сохранённые сигналы…' }))
  const [weekRead, collections] = await Promise.allSettled([fetchWeek(weekParam), readCollections()])
  if (!root.isConnected) return
  const week = weekRead.status === 'fulfilled' ? weekRead.value : {},
    runs = collections.status === 'fulfilled' ? collections.value : []
  const errors = [
    weekRead.status === 'rejected' ? 'Разбор сессий не загрузился.' : week.warning,
    week.state === 'missing' ? 'Выбранная неделя отсутствует в архиве.' : '',
    collections.status === 'rejected' ? 'Журнал опросов и отзывов недоступен.' : '',
  ].filter(Boolean)
  const warn = errors.map((message) => notice({ kind: 'warning', message })).join('')
  const model = signalModel(week, channelNodes.filter(isFeedbackChannel), runs),
    list = runList(week, runs)
  if (tab === 'collection') {
    const requested = query.get('run')
    const run = requested ? list.find((r) => r.id === requested) : list[0]
    if (requested && !run) {
      root.innerHTML = layout(
        tab,
        weekParam,
        warn +
          notice({ kind: 'warning', message: 'Этот сбор отсутствует в журнале.' }) +
          textLink({ label: 'К истории сборов', href: route({ tab: 'collection' }) }),
      )
      return
    }
    const archiveGroup = query.get('archive')
    if (!archiveGroup && run?.week && run.week !== week.current?.end && weekParam !== run.week) {
      const params = new URLSearchParams(query)
      params.set('week', run.week)
      return mountSignals(root, params, channelNodes)
    }
    root.innerHTML = layout(tab, weekParam, warn + archive(model, archiveGroup, query.get('record'), weekParam) + (archiveGroup ? textLink({label:'К истории сборов',href:route({tab:'collection',week:weekParam})}) : renderCollection(list, run, week, model)))
    root.querySelector('[data-requested]')?.scrollIntoView({block:'center'})
    return
  }
  const nodeId = query.get('node') || lastSelected.get(week.current?.end) || ''
  const node = model.nodes.get(nodeId)
  if (query.has('node') && node && model.groups.has(node.group) && !model.evidence.has(nodeId)) {
    location.replace(archiveLink(node.group, nodeId, weekParam))
    return
  }
  if (![...model.nodes.values()].some(node => Object.hasOwn(stages, node.group))) {
    const failed = weekRead.status === 'rejected' || collections.status === 'rejected'
    const hasCollection = list.length > 0 || model.nodes.size > 0
    const action = hasCollection ? button({label:'Открыть сбор информации', href:route({tab:'collection',week:weekParam})}) : ''
    root.innerHTML = layout(tab, weekParam, warn + emptyState({
      kind: failed ? 'unavailable' : 'first-use',
      title: failed ? 'Карта связей недоступна' : hasCollection ? 'Связи пока не сохранены' : 'Сохранённых сигналов пока нет',
      description: hasCollection ? 'История сборов и доступные записи собраны во вкладке «Сбор информации».' : '',
      actions: (failed ? button({label:'Повторить загрузку', attributes:{'data-route-retry':true}}) : '') + action,
    }))
    return
  }
  root.innerHTML = layout(
    tab,
    weekParam,
    warn +
      '<div class="sig-workspace">' + signalBoard() + '<div class="sig-detail" hidden></div></div>',
  )
  const plane = root.querySelector('.sig-plane'),
    columns = root.querySelector('.sig-cols'),
    panel = root.querySelector('.sig-detail')
  let selected = node && (!model.groups.has(node.group) || model.evidence.has(nodeId)) ? nodeId : ''
  let upstream = new Set(), downstream = new Set(), viewport
  const laneOf = (group) => model.groups.has(group) ? 'sources' : group
  const selectedLane = () => selected && laneOf(model.nodes.get(selected).group)
  const onPath = (key) => key === selected || upstream.has(key) || downstream.has(key)
  const filteredLane = (lane) => selected && selectedLane() !== lane
  const visibleRecords = (group) => records(group, model).filter(([id]) =>
    (!model.groups.has(group) || model.evidence.has(id)) && (!filteredLane(laneOf(group)) || onPath(id)))
  const nodeButton = ([key, n]) => {
    const preview =
      n.preview && n.preview !== n.title ? '<span class="sig-preview">' + e(n.preview) + '</span>' : ''
    const meta = n.caption ? '<small>' + e(n.caption) + '</small>' : ''
    return (
      '<button class="sig-node" data-node="' +
      e(key) +
      '" aria-pressed="' +
      (key === selected) +
      '"><strong>' +
      e(n.title) +
      '</strong>' +
      preview +
      meta +
      '</button>'
    )
  }
  const jumps = (keys) =>
    keys
      .map(
        (key) => model.groups.has(model.nodes.get(key).group) && !model.evidence.has(key)
          ? textLink({label:model.nodes.get(key).title, href:archiveLink(model.nodes.get(key).group,key,weekParam)})
          : '<button type="button" class="sig-jump" data-to="' +
          e(key) +
          '">' +
          e(model.nodes.get(key).title) +
          ' →</button>',
      )
      .join('')
  function group(key, title, href = '') {
    const all = visibleRecords(key)
    if (!all.length) return ''
    let cards
    if (laneOf(key) === 'sources') {
      const stacks = []
      for (let i = 0; i < all.length; i += 5) {
        stacks.push('<div class="sig-stack">' + all.slice(i, i + 5).map(nodeButton).join('') + '</div>')
      }
      cards = '<div class="sig-stacks">' + stacks.join('') + '</div>'
    } else {
      cards = all.map(nodeButton).join('')
    }
    const latest = list.find((r) => r.groups?.some((g) => g.group === key))
    return (
      '<div class="sig-group" data-group="' +
      e(key) +
      '"><div class="sig-group-head"><b>' +
      e(title) +
      '</b><span>' +
      all.length +
      '</span></div>' +
      cards +
      '<div class="sig-group-links">' +
      (latest
        ? textLink({
            label: 'Последний сбор',
            href: route({ tab: 'collection', run: latest.id, week: week.current?.end }),
          })
        : '') +
      (href
        ? textLink({ href, label: key === 'sessions' ? 'Открыть поведение' : 'Как собираем' })
        : '') +
      '</div>' +
      '</div>'
    )
  }
  function sourceColumn() {
    const surveys = [...model.groups].filter(([key]) => !['sessions','reviews','ratings'].includes(key))
    const surveyGroups = surveys.map(([key, g]) => group(key, g.title, g.href)).join('')
    const surveyBlock = surveyGroups
      ? '<div class="sig-surveys"><div class="sig-group-head"><b>Ответы на вопросы</b></div>' + surveyGroups + '</div>'
      : ''
    return (
      group('sessions', 'Сессии', '#behavior') + group('ratings','Оценки после занятий') + surveyBlock +
      group('reviews', 'Отзывы пользователей', model.groups.get('reviews')?.href)
    )
  }
  function paint() {
    const lanes = [['sources', 'Сохранённые данные', sourceColumn()]]
    for (const [key, title] of Object.entries(stages)) {
      lanes.push([key, title, group(key, title)])
    }
    const visible = lanes.filter(([, , content]) => content)
    columns.innerHTML = visible.map(([key, title, content]) =>
      '<section data-lane="' + key + '"><h2 tabindex="-1">' + title + '</h2>' + content + '</section>'
    ).join('')
    draw()
  }
  function draw() {
    if (!plane.isConnected) return
    const parts = new Map([...columns.querySelectorAll('[data-node]')].map((b) => [b.dataset.node, b]))
    for (const [id, b] of parts) {
      b.classList.toggle('on-path', onPath(id))
      b.setAttribute('aria-pressed', String(id === selected))
    }
    const base = plane.getBoundingClientRect()
    const scale = base.width / plane.offsetWidth || 1
    const lines = model.edges.flatMap(({ from, to }) => {
      const left = parts.get(from),
        right = parts.get(to)
      const active = (upstream.has(from) && (to === selected || upstream.has(to))) ||
        (downstream.has(to) && (from === selected || downstream.has(from)))
      if (!left || !right || (selected && !active)) return []
      const a = left.getBoundingClientRect(),
        b = right.getBoundingClientRect(),
        x = (a.right - base.left) / scale,
        y = (a.top + a.height / 2 - base.top) / scale,
        X = (b.left - base.left) / scale,
        Y = (b.top + b.height / 2 - base.top) / scale
      const dx = Math.max(8, (X - x) * 0.45)
      return [
        '<path class="' +
          (active ? 'active' : '') +
          '" d="M ' +
          x +
          ' ' +
          y +
          ' C ' +
          (x + dx) +
          ' ' +
          y +
          ' ' +
          (X - dx) +
          ' ' +
          Y +
          ' ' +
          (X - 2) +
          ' ' +
          Y +
          '" marker-end="url(#sig-' +
          (active ? 'active' : 'end') +
          ')"/>',
      ]
    })
    plane.querySelector('svg').innerHTML =
      '<defs>' +
      ['end', 'active']
        .map(
          (k) =>
            '<marker id="sig-' +
            k +
            '" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8z"/></marker>',
        )
        .join('') +
      '</defs>' +
      lines.join('')
  }
  function select(id, focus = true) {
    selected = id
    if (focus) lastSelected.set(week.current?.end, id)
    upstream = id ? related(model, id, true) : new Set()
    downstream = id ? related(model, id, false) : new Set()
    panel.hidden = !id
    paint()
    viewport?.fit({ readable: true })
    if (!id) return
    panel.scrollTop = 0
    const n = model.nodes.get(id),
      incoming = model.edges.filter((edge) => edge.to === id).map((e) => e.from),
      outgoing = model.edges.filter((edge) => edge.from === id).map((e) => e.to)
    const sources = [...related(model, id, true)].filter(
      (k) => model.groups.has(model.nodes.get(k).group) && !incoming.includes(k),
    )
    panel.innerHTML =
      '<button class="sig-close" aria-label="Закрыть подробности">×</button><small>' +
      e(model.groups.get(n.group)?.title || stages[n.group]) +
      '</small><h2 tabindex="-1">' +
      e(n.title) +
      '</h2>' +
      n.detail.map((s) => '<p>' + e(s) + '</p>').join('') +
      [
        ['Основания', incoming],
        ['Исходные записи', sources],
        ['Где использовано', outgoing],
      ]
        .filter(([, ids]) => ids.length)
        .map(([label, ids]) => '<h3>' + label + '</h3>' + jumps(ids))
        .join('') +
      '<div class="sig-links">' +
      (n.href ? textLink({ label: n.action, href: n.href }) : '') +
      textLink({
        label: 'Открыть сбор информации',
        href: route({ tab: 'collection', run: n.run, week: week.current?.end }),
      }) +
      '</div>'
    if (focus) panel.querySelector('h2').focus({ preventScroll: true })
  }
  function close(fitAll = false) {
    const id = selected, lane = selectedLane()
    select('')
    if (fitAll) viewport.fit()
    const target = columns.querySelector('[data-node="' + CSS.escape(id) + '"]') ||
      columns.querySelector('[data-lane="' + CSS.escape(lane) + '"] h2')
    target?.focus({ preventScroll: true })
  }
  root.addEventListener('click', (event) => {
    const b = event.target.closest('button')
    if (!b) return
    if (b.hasAttribute('data-node') || b.hasAttribute('data-to')) select(b.dataset.node || b.dataset.to)
    else if (selected && (b.matches('.sig-close') || b.dataset.view === 'fit')) close(b.dataset.view === 'fit')
  })
  const onEscape = (event) => {
    if (
      event.key === 'Escape' &&
      selected &&
      root.isConnected &&
      !document.querySelector('dialog[open]')
    ) {
      event.preventDefault()
      close()
    }
  }
  document.addEventListener('keydown', onEscape)
  select(selected, false)
  const groupKey = query.get('group')
  viewport = window.JobFlow.mountSignalViewport(
    root.querySelector('.sig-canvas'), plane, root.querySelector('.sig-controls'),
  )
  const targetGroup = groupKey && columns.querySelector('[data-group="' + CSS.escape(groupKey) + '"]')
  if (targetGroup) viewport.reveal(targetGroup.querySelector('.sig-group-head') || targetGroup)
  const observer = new ResizeObserver(draw)
  observer.observe(plane)
  return () => {
    viewport.destroy()
    observer.disconnect()
    document.removeEventListener('keydown', onEscape)
  }
}
