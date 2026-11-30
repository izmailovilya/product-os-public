import {
  button, detailLayout, emptyState, escapeHTML, evidencePanel, loadingState,
  pageHeader, paperSurface, readingSection, sourceList, sourceReferenceHref,
} from './ui-components.js'

const title = 'Поисковая оптимизация'
const stages = [
  ['source', 'Данные', 'Нет источника'],
  ['observation', 'Наблюдение', 'Ещё разбираем данные'],
  ['action', 'Действие', 'Действие ещё не выбрано'],
  ['acceptance', 'Проверка правки', 'Проверки ещё нет'],
  ['decision', 'Замер и решение', 'Решение ещё не записано'],
]
const statuses = {
  'needs-access': 'Нужен доступ',
  working: 'В работе',
  measuring: 'Ждём данных для замера',
  decided: 'Есть решение',
}

function renderStage(item, key, label, missing) {
  const stage = item[key]
  const content = stage ? paperSurface({
    className: 'search-map-card',
    content: button({ label: stage.title, variant: 'link', attributes: {
      'data-search-stage': key, 'aria-haspopup': 'dialog',
    } }) + `<p>${escapeHTML(stage.summary)}</p>`,
  }) : `<p class="search-map-missing">${escapeHTML(missing)}</p>`
  return `<li class="search-map-step"${stage ? ' data-saved' : ''}>
    <span class="search-map-step-label">${escapeHTML(label)}</span>${content}</li>`
}

function renderCase(item) {
  return `<article class="search-map-case" data-search-case="${escapeHTML(item.id)}">
    <header class="search-map-case-heading">
      <h2>${escapeHTML(item.title)}</h2>
      <p class="search-map-status" data-status="${escapeHTML(item.status)}">${escapeHTML(statuses[item.status])}</p>
    </header>
    <ol class="search-map-chain" aria-label="Ход проверки">${stages.map(stage => renderStage(item, ...stage)).join('')}</ol>
  </article>`
}

export function mountSearchMap(root, { goal, cases }) {
  const ordered = new Map(Object.keys(statuses).map(status => [status, []]))
  const byId = new Map(cases.map(item => [item.id, item]))
  for (const item of cases) ordered.get(item.status).push(item)
  root.innerHTML = readingSection({
    attributes: { 'aria-label': 'Карта поисковых решений' },
    content: (goal ? `<p class="search-map-goal">Целевое действие <strong>${escapeHTML(goal)}</strong></p>` : '') +
      `<div class="search-map-board">${[...ordered.values()].flat().map(renderCase).join('')}</div>`,
  })
  const abort = new AbortController()
  let panel
  root.addEventListener('click', event => {
    const trigger = event.target.closest('[data-search-stage]')
    if (!trigger) return
    const row = trigger.closest('[data-search-case]')
    const item = byId.get(row.dataset.searchCase)
    const stage = item[trigger.dataset.searchStage]
    const entries = (stage.references || []).map(ref => ({ ...ref, href: sourceReferenceHref(ref.reference) }))
    row.dataset.selected = ''
    panel = evidencePanel({
      title: stage.title,
      trigger,
      onClose() { delete row.dataset.selected; panel = null },
      content: `<p>${escapeHTML(stage.summary)}</p>` +
        (stage.detail ? `<p class="search-map-detail">${escapeHTML(stage.detail)}</p>` : '') +
        (entries.length ? readingSection({ title: 'Источники', level: 3, content: sourceList({ entries }) }) : ''),
    })
  }, { signal: abort.signal })
  return () => {
    abort.abort()
    panel?.close({ restoreFocus: false })
  }
}

export function mountSearchOptimization(root) {
  const abort = new AbortController()
  let disposeMap
  const render = content => {
    root.innerHTML = detailLayout({ header: pageHeader({ title }), content, className: 'search-optimization-page' })
  }
  async function load() {
    render(loadingState({ label: 'Загружаем карту поиска…' }))
    try {
      const response = await fetch('/api/search-optimization', { signal: abort.signal })
      if (!response.ok) throw new Error('Search optimization unavailable')
      const data = await response.json()
      if (abort.signal.aborted) return
      if (!data.cases?.length) {
        render(emptyState({
          title: 'Разборов поиска пока нет',
          description: 'Откройте «SEO/GEO-аудит страницы» и попросите сохранить первый разбор на карте поиска.',
          actions: button({ label: 'Открыть задачи агентам', href: '#skills' }),
        }))
        return
      }
      render('<div data-search-map></div>')
      disposeMap = mountSearchMap(root.querySelector('[data-search-map]'), data)
    } catch {
      if (abort.signal.aborted) return
      render(emptyState({
        kind: 'unavailable', title: 'Не удалось загрузить карту',
        description: 'Проверьте, доступен ли сохранённый разбор, и повторите загрузку.',
        actions: button({ label: 'Повторить загрузку', attributes: { 'data-search-retry': true } }),
      }))
      root.querySelector('[data-search-retry]').addEventListener('click', load, { once: true, signal: abort.signal })
    }
  }
  void load()
  return () => { abort.abort(); disposeMap?.() }
}
