import './ui-components.js'
import './console-runtime.js'
import './product-work.js'
import {captureReadingLists,restoreReadingLists} from './reading-list.js'
import {ProductTabs} from './product-tabs.js'
(() => {
  'use strict'

  const $ = selector => document.querySelector(selector)
  const $$ = selector => [...document.querySelectorAll(selector)]
  const escapeHtml = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  const uiIcon = (name, className = '') => window.ProductOsIcons?.iconMarkup(name, className) || ''
  const plural = (number, one, few, many) => {
    const mod10 = number % 10; const mod100 = number % 100
    return mod10 === 1 && mod100 !== 11 ? one : mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14) ? few : many
  }
  const formatTime = value => new Date(value).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

  const pageHeaders = [
    ['reports','Отчёты исследований','<span id="reportsCount" class="count-label"></span>'],
    ['skills','Задачи агентам',''],
  ]
  for (const [id,title,actions] of pageHeaders) {
    const view = document.getElementById('view-'+id)
    view.querySelector('[data-page-header]').remove()
    view.innerHTML = window.OSUI.collectionLayout({header:window.OSUI.pageHeader({title,actions}),content:view.innerHTML})
    view.classList.add('os-work-page')
  }

  $('#launchContextFields').innerHTML=window.OSUI.field({label:'Уточнение к задаче',type:'textarea',attributes:{id:'launchContext',maxlength:10000,placeholder:'Что учесть при выполнении'}})+window.OSUI.button({label:'Скопировать инструкцию',attributes:{id:'launchCopyPrompt'}})
  let snapshot = null
  let activeTab = window.AtlasRouteState?.read().contentTab || 'map'
  let pendingGalaxyFocus = null
  let launchMove = null
  let launchKey = null
  let launchBusy = false
  let confirmAction = null
  const expandedReports = new Set()
  const expandedSkills = new Set()
  const skillDescriptions = {
    'product-interviews': 'Сохранить интервью, проверить источники и полноту ответов, затем сопоставить результаты.',
    'product-status': 'Прочитать текущий контекст и предложить следующий шаг.',
    'product-context': 'Добавить материалы и сведения с источниками.',
    'product-segment-hypotheses': 'Найти сегменты по задачам клиентов и сформулировать гипотезы для проверки.',
    'product-deep-research': 'Исследовать рынок, конкурентов и потребности клиентов с опорой на источники.',
    'product-risk-analysis': 'Найти слабые места идеи или плана и подготовить проверку самого опасного риска.',
    'product-walkthrough': 'Пройти путь клиента: от его задачи до результата и причин отказа.',
    'product-ui-audit': 'Проверить весь интерфейс как одну систему: страницы, данные, источники, графы, адаптивность и взаимодействия.',
    'product-prioritize': 'Сравнить варианты действий с учётом цели продукта и ресурсов команды.',
    'product-channel-concept': 'Определить, зачем читать канал и как читатель придёт к полезному результату в продукте.',
    'product-editorial-voice': 'Настроить голос автора, стиль и правила редакции по образцам или пожеланиям.',
    'product-visual-style': 'Настроить визуальный профиль канала по референсам и проверить на изображениях.',
    'product-visual': 'Создать изображение к материалу по стилю канала, сохранить исходники и проверить читаемость.',
    'product-content': 'Подготовить темы, посты и серии или отредактировать текст с опорой на концепцию и голос.',
    'product-search-opportunities': 'Найти темы и недостающие страницы для поиска и AI-ответов с опорой на задачи клиентов.',
    'product-search-audit': 'Проверить страницу: доступность для поиска, содержание, доверие и наблюдаемую AI-видимость.',
    'product-search-brief': 'Подготовить структуру и ТЗ на страницу: проверенные факты, ссылки и критерии приёмки.',
    'product-search-article': 'Написать статью по теме или ТЗ: фактура, голос автора, метаданные и редакционная проверка.',
    'product-landing': 'Написать структуру и текст лендинга по работам сегмента и поисковым запросам; по поручению собрать страницу в айдентике.',
    'product-landing-review': 'Проверить формулировки лендинга по сегментам и задачам клиентов; предложить обоснованные правки.',
  }

  // Polling should not recreate unchanged controls or reset a selected launch target.
  function setMarkup(root, markup) {
    if (root.innerHTML === markup) return
    const readingState=captureReadingLists(root)
    const active = root.contains(document.activeElement) ? document.activeElement : null
    const identity = active && [...active.attributes].find(attribute => attribute.name.startsWith('data-'))
    const disclosures = new Map([...root.querySelectorAll('details[data-disclosure]')].map(item => [item.dataset.disclosure, item.open]))
    const values = [...root.querySelectorAll('select[data-skill-target]')].map(select => [select.dataset.skillTarget, select.value])
    root.innerHTML = markup
    restoreReadingLists(root,readingState)
    for (const item of root.querySelectorAll('details[data-disclosure]')) if (disclosures.has(item.dataset.disclosure)) item.open = disclosures.get(item.dataset.disclosure)
    for (const [slug, value] of values) {
      const select = root.querySelector(`[data-skill-target="${CSS.escape(slug)}"]`)
      if (select?.options && [...select.options].some(option => option.value === value)) select.value = value
    }
    if (identity) root.querySelector(`[${identity.name}="${CSS.escape(identity.value)}"]`)?.focus({ preventScroll: true })
  }

  async function api(path, options = {}) {
    let response
    const initial=window.__productOsInitialSnapshot
    if(initial){delete window.__productOsInitialSnapshot;if(initial.url!==path)initial.abort.abort()}
    try { response = initial?.url===path&&!options.method&&!options.body ? await initial.response : await fetch(path, {
      method: options.method || 'GET',
      headers: { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(snapshot?.csrfToken ? { 'x-product-os-token': snapshot.csrfToken } : {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
    }) } catch(error) { console.error('Console request failed',error);throw new Error('Консоль не отвечает. Проверьте соединение и повторите действие.') }
    let payload
    try { payload = await response.json() } catch { payload = {} }
    if (!response.ok) {
      const error = new Error(typeof payload.error==='string'&&/[а-яё]/i.test(payload.error)?payload.error:'Не удалось выполнить действие. Обновите данные и повторите попытку.')
      error.code = payload.code
      error.status = response.status
      throw error
    }
    return payload
  }

  let refreshPending,initialError='',lastUpdatedAt=null
  const sectionCache = new Map()
  const refreshInterval = 6000
  let activeScope = ''
  const currentScope = () => window.ProductCommunications?.scope || ''
  const refreshNotice=$('#snapshotRefreshNotice')
  const initialView=document.createElement('section');initialView.id='atlasInitialLoading';initialView.className='atlas-loading-pane';document.getElementById('atlasPageOutlet').prepend(initialView)
  const bootstrap=JSON.parse(document.getElementById('productOsBootstrap')?.textContent||'{}')
  // Router consumes navigation clicks in document capture; refresh the pending view after its history write.
  window.addEventListener('click',()=>{if(!snapshot)requestAnimationFrame(initialLoading)},true)
  function initialLoading(){
    if(snapshot){initialView.hidden=true;initialView.replaceChildren();return}
    const route=window.AtlasRouteState?.read().route||location.hash.slice(1),kind=route.split('/')[0].split('?')[0]
    const title=({overview:'Обзор',product:bootstrap.productName||'Продукт',library:'Библиотека продукта','product-jobs':'Путь пользователя',signals:'Сигналы пользователей',behavior:'Поведение пользователей',jobs:'Карта работ',attribution:'Карта атрибуции','search-optimization':'Поисковая оптимизация',map:'Сегменты',segment:'Сегмент',hangar:'Конкуренты',competitor:'Конкурент',communications:new URLSearchParams(route.split('?')[1]).get('tab')==='feedback'?'Фидбэк-лупы':'Каналы коммуникации',channel:'Канал',material:'Материал',people:'Респонденты',person:'Досье респондента',hypotheses:'Гипотезы',reports:'Отчёты исследований',skills:'Задачи агентам'})[kind]||'Продукт'
    const productLoading=kind==='product'&&bootstrap.productName?ProductTabs.header({displayLabel:bootstrap.productName,summary:bootstrap.description},route.split('?')[0].split('/')[1]||'overview')+ProductTabs.render(route.split('?')[0].split('/')[1]||'overview')+window.OSUI.loadingState({kind:'section',fill:true,label:'Загрузка данных…'}):window.OSUI.loadingState({kind:'page',fill:true,label:`Загрузка данных раздела «${title}»…`})
    initialView.hidden=false
    initialView.innerHTML=initialError?window.OSUI.emptyState({kind:'unavailable',title:'Не удалось загрузить '+title.toLocaleLowerCase(),description:initialError,actions:window.OSUI.button({label:'Повторить загрузку',variant:'primary',attributes:{'data-retry-snapshot':''}})}):productLoading
  }
  initialLoading();window.addEventListener('hashchange',initialLoading)
  document.addEventListener('click',event=>{if(event.target.closest('[data-retry-snapshot]')){initialError='';initialLoading();refresh()}else if(!snapshot)requestAnimationFrame(initialLoading)})
  function refresh({join=false, invalidate=!join}={}) {
    if (invalidate) sectionCache.clear()
    const scope=currentScope(), view=snapshotView()
    if(refreshPending?.scope===scope && refreshPending.view===view){
      if(join)return refreshPending.promise
      // A write or explicit refresh can arrive after this request read the disk.
      return refreshPending.followUp ||= refreshPending.promise.then(()=>refresh({join:true}))
    }
    const task={scope,view}
    refreshPending=task
    task.promise=refreshSnapshot(task).finally(()=>{if(refreshPending===task)refreshPending=null})
    return task.promise
  }
  const snapshotView = () => window.productOsSnapshotView(window.AtlasRouteState?.read().route || location.hash.slice(1))
  window.consoleRouteNeedsData = () => {
    if (!snapshot || activeScope !== currentScope()) return true
    if (!snapshot.snapshotView) return false // Legacy servers and shared snapshots deliver every view.
    const view = snapshotView()
    if (['identity','library','jobs'].includes(view)) return !['identity','library','jobs','product'].includes(snapshot.snapshotView)
    return snapshot.snapshotView !== view
  }
  window.restoreConsoleRouteData = () => {
    if (!window.consoleRouteNeedsData()) return
    const view = snapshotView()
    const entry = sectionCache.get(view)
    if (!entry || entry.scope !== currentScope()) return
    showSnapshot(entry.data, entry.scope, entry.time)
    if (entry.stale || Date.now() - entry.time >= refreshInterval) refresh({join:true})
  }
  function showSnapshot(data, scope, time) {
    snapshot = data
    activeScope = scope
    lastUpdatedAt = time
    refreshNotice.inert = true
    initialError = ''
    initialLoading()
    renderAll()
  }
  window.ensureConsoleRouteData = async () => {
    if (window.consoleRouteNeedsData()) await refresh({join:true})
    if (window.consoleRouteNeedsData()) throw Error('Не удалось загрузить данные раздела')
  }
  async function refreshSnapshot(task) {
    if(!snapshot)$('#app').setAttribute('aria-busy','true')
    try {
      const {scope,view}=task
      const params = new URLSearchParams({...(scope ? {scope} : {}), ...(view ? {view} : {})})
      const next = await api('/api/snapshot' + (params.size ? '?' + params : ''))
      if (next.galaxy?.competitors?.some(item=>!Array.isArray(item.catalog?.audience))) {
        const {restoreCompetitorAudience} = await import('./assets/competitor-audience.js')
        await restoreCompetitorAudience(next, async () => {
          try {
            const response = await fetch('/source?path=sources%2Fcompetitor-observations%2Fcatalog.json')
            return response.ok ? await response.json() : {}
          } catch { return {} }
        })
      }
      if (refreshPending!==task) return
      if (scope!==currentScope() || view!==snapshotView()) {
        if(window.consoleRouteNeedsData()) return refresh({join:true})
        return
      }
      const time = Date.now()
      if (snapshot && (next.workspace !== snapshot.workspace || next.graphStatus?.mtime !== snapshot.graphStatus?.mtime ||
          next.graphStatus?.state !== snapshot.graphStatus?.state || next.researchRevision !== snapshot.researchRevision)) {
        for (const entry of sectionCache.values()) entry.stale = true
      }
      // One entry per view bounds memory, even when navigating between many scopes.
      if (next.snapshotView && next.graphStatus?.state === 'saved') sectionCache.set(view,{data:next,scope,time})
      else sectionCache.delete(view)
      showSnapshot(next,scope,time)
      $('#app').setAttribute('aria-busy', 'false')
    } catch (error) {
      if(refreshPending!==task)return
      console.error('Snapshot refresh failed',error)
      if (!snapshot){initialError='Не удалось связаться с консолью. Проверьте, что сервер запущен, и повторите загрузку.';initialLoading()}
      else {
        const label = `Данные на ${formatTime(lastUpdatedAt)}`
        refreshNotice.textContent = label
        refreshNotice.title = 'Не удалось обновить данные. Нажмите, чтобы попробовать ещё раз.'
        refreshNotice.setAttribute('aria-label', label + '. ' + refreshNotice.title)
        refreshNotice.inert = false
      }
    } finally {
      if(refreshPending===task){$('#app').setAttribute('aria-busy','false');if(snapshot)initialLoading()}
    }
  }

  function renderAll() {
    if (!snapshot) return
    document.title = `Product OS · ${snapshot.productName}`
    $('#productName').textContent = snapshot.productName
    $('#productName').title = snapshot.productName
    const sections = [
      ['Состояние данных', '#graphStatus', renderGraphStatus],
      ['Навигация', null, renderTabs],
      ['Карта продукта', '#mapDesktop', renderMap],
      ['Коммуникации', '#communicationsCenter', () => window.ProductCommunications?.update(snapshot)],
      ['План и запуски', '#todoList', renderAgentTasks],
      ['Отчёты', '#reportsList', renderReports],
      ['Задачи агентам', '#skillsList', renderSkills],
    ]
    for (const [title,selector,render] of sections) {
      if (snapshot.snapshotView && selector && !['#mapDesktop','#graphStatus'].includes(selector)) {
        const owner = {'#communicationsCenter':'communications','#todoList':'skills','#skillsList':'skills','#reportsList':'reports'}[selector]
        if (owner !== snapshot.snapshotView) continue
      }
      try { render() } catch(error) {
        console.error(`Не удалось показать раздел «${title}»`,error)
        const root=selector&&$(selector)
        if(root)root.innerHTML=window.OSUI.emptyState({kind:'unavailable',title:`Не удалось показать раздел «${title}»`,description:'Остальные разделы доступны. Попробуйте обновить данные.',actions:window.OSUI.button({label:'Обновить',attributes:{'data-retry-snapshot':''}})})
      }
    }
  }

  function renderGraphStatus() {
    const element = $('#graphStatus')
    const status = snapshot.graphStatus
    element.className = `sync-status is-${status.state}`
    const label = status.state === 'saved' ? `Данные сохранены · ${formatTime(status.mtime)}` : status.state === 'saving' ? 'Сохраняю…' : 'Не сохранилось — что делать'
    element.querySelector('.sync-copy').textContent = label
    element.setAttribute('aria-label', label)
    element.title = label
  }

  function renderTabs() {
    $$('.tab').forEach(tab => {
      const active = tab.dataset.tab === activeTab
      tab.classList.toggle('is-active', active)
      tab.setAttribute('aria-selected', String(active))
      tab.tabIndex = active ? 0 : -1
      tab.id = `tab-${tab.dataset.tab}`
      tab.setAttribute('aria-controls', `view-${tab.dataset.tab}`)
    })
    $$('.view').forEach(view => {
      const active = view.dataset.view === activeTab
      view.hidden = !active
      view.inert = !active
      view.setAttribute('aria-labelledby', `tab-${view.dataset.view}`)
    })
  }

  function setTab(tab) {
    // The map locks the document scroll. Reset the root before enabling that lock so a long
    // content tab cannot strand the entire map chrome above the viewport.
    if (tab === 'map') window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    activeTab = tab
    renderTabs()
    if (tab !== 'map') window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  function focusNode(id) {
    const node = snapshot?.graph.nodes.find(node => node.id === id)
    if (!node) return
    if (['reports','skills'].includes(snapshot.snapshotView)) {
      const path = {product:'product',segment:'segment/',competitor:'competitor/',job:'job/',value:'product/development/'}[node.type]
      if (path) { location.hash = path + (path.endsWith('/') ? encodeURIComponent(id) : ''); return }
    }
    pendingGalaxyFocus = id
    setTab('map')
    if (window.ProductGalaxy) {
      window.ProductGalaxy.selectEntity(id)
      pendingGalaxyFocus = null
    }
  }

  function renderMap() {
    const empty = snapshot.graph.empty || !snapshot.galaxy?.product
    $('#mapEmpty').hidden = !empty
    $('#mapDesktop').hidden = empty
    if (empty) {
      $('#mapEmpty').innerHTML = '<h3>Карта пуста.</h3><p>Подготовьте первую задачу — по результатам исследования карта наполнится сегментами и связями.</p><button type="button" class="primary-button" data-empty-hq>Подготовить первую задачу</button>'
    }
    window.__productGalaxySnapshot = snapshot
    if (window.ProductGalaxy) {
      window.ProductGalaxy.update(snapshot)
      if (pendingGalaxyFocus) { window.ProductGalaxy.selectEntity(pendingGalaxyFocus); pendingGalaxyFocus = null }
    } else window.dispatchEvent(new CustomEvent('product-galaxy:snapshot', { detail: { snapshot } }))
  }

  function statusCopy(item) {
    if (item.status === 'waiting') return 'Нужен ваш ответ'
    if (item.status === 'running') return `Агент работает · ${item.elapsed || 0} мин`
    if (item.status === 'done') return `Готово ${item.report ? formatTime(item.report.date) : ''}`.trim()
    if (item.status === 'stopped') return 'Остановлено вами'
    if (item.status === 'failed') return 'Ошибка выполнения'
    if (item.status === 'blocked') return 'План требует уточнения'
    if (item.status === 'unknown') return 'Статус уточняется'
    if (item.status === 'incomplete') return 'Результат не записан'
    return 'К запуску'
  }

  let taskPane = 'catalog'
  function showTaskPane() {
    $('#agentTasks').hidden = taskPane !== 'history'
    $('#skillsList').hidden = taskPane !== 'catalog'
    document.querySelectorAll('[data-task-pane]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.taskPane === taskPane)))
  }
  document.querySelector('.task-panes').addEventListener('click', event => {
    const button = event.target.closest('[data-task-pane]')
    if (button) { taskPane = button.dataset.taskPane; showTaskPane() }
  })
  function renderAgentTasks() {
    const list = $('#todoList')
    showTaskPane()
    if (!snapshot.todo.length) { list.textContent = 'Здесь появятся задачи из плана и запуски агентов.'; return }
    const rowMarkup = item => {
      const move = item.move
      const actions = []
      if (item.status === 'blocked' && item.clarifyMove) actions.push(`<button type="button" class="primary-button" data-move="${escapeHtml(item.clarifyMove.id)}">Уточнить план задачи</button>`)
      if (item.status === 'ready') actions.push(`<button type="button" class="primary-button" data-move="${escapeHtml(move.id)}">Запустить агента</button>`)
      if (['running', 'waiting', 'unknown', 'incomplete'].includes(item.status)) {
        if (item.provider !== 'claude' && item.threadId) actions.push(`<button type="button" class="secondary-button" data-open-agent="${escapeHtml(item.threadId)}">Открыть работу агента</button>`)
        if (item.status === 'running' && item.provider !== 'claude') actions.push(`<button type="button" class="danger-button" data-stop-agent="${escapeHtml(item.threadId)}">Остановить</button>`)
      }
      if (item.status === 'done') {
        if (item.report) {
          actions.push(`<a class="secondary-button" href="/report?path=${encodeURIComponent(item.report.path)}">Посмотреть результат</a>`)
          if (!item.report.integrated && item.move.kind !== 'ingest') actions.push(`<button type="button" class="primary-button" data-ingest-report="${escapeHtml(item.report.path)}" data-node-id="${escapeHtml(item.node.id)}">Добавить выводы в карту</button>`)
          else actions.push('<span class="todo-integrated">Выводы сохранены в карте</span>')
        } else if (item.provider !== 'claude' && item.threadId) actions.push(`<button type="button" class="secondary-button" data-open-agent="${escapeHtml(item.threadId)}">Открыть результат</button>`)
      }
      if (['failed','stopped'].includes(item.status)) {
        actions.push(`<button type="button" class="primary-button" data-retry-move="${escapeHtml(move.id)}">Запустить заново</button>`)
        if (item.provider !== 'claude' && item.threadId) actions.push(`<button type="button" class="ghost-button" data-open-agent="${escapeHtml(item.threadId)}">Открыть работу агента</button>`)
      }
      return `<article class="todo-item is-${escapeHtml(item.status)}"><button type="button" class="todo-body" data-focus="${escapeHtml(item.node.id)}"><span class="todo-status">${item.source === 'MOVES.md' && item.status === 'ready' ? 'Записано в плане' : statusCopy(item)}</span><strong class="todo-title">${escapeHtml(move.title)}</strong><span class="todo-reward">На выходе: ${escapeHtml(move.output)}</span>${item.owner ? `<span class="todo-note">Ответственный: ${escapeHtml(item.owner)}</span>` : ''}${item.long ? '<span class="todo-note">Дольше обычного: загляни в работу агента.</span>' : ''}${item.failure ? `<span class="todo-note">${escapeHtml(/[а-яё]/i.test(item.failure)?item.failure:'Не удалось выполнить задачу. Откройте работу агента для подробностей.')}</span>` : ''}</button><div class="todo-actions">${actions.join('')}</div></article>`
    }
    const active = snapshot.todo.filter(item => item.status !== 'done')
    const completed = snapshot.todo.filter(item => item.status === 'done')
    setMarkup(list, active.map(rowMarkup).join('') + (completed.length ? `<details class="todo-completed" data-disclosure="completed-tasks"><summary>Завершённые задачи · ${completed.length}</summary>${completed.map(rowMarkup).join('')}</details>` : ''))
  }

  function linkedText(value, sourceMentions = []) {
    let text = value || ''
    const mentions = [...sourceMentions].sort((a, b) => b.label.length - a.label.length)
    const parts = []
    while (text) {
      let match = null
      for (const mention of mentions) {
        const index = text.toLocaleLowerCase('ru').indexOf(mention.label.toLocaleLowerCase('ru'))
        if (index >= 0 && (!match || index < match.index)) match = { ...mention, index }
      }
      if (!match) { parts.push(escapeHtml(text)); break }
      if (match.index) parts.push(escapeHtml(text.slice(0, match.index)))
      parts.push(`<button type="button" class="inline-node-link" data-focus="${escapeHtml(match.id)}">${escapeHtml(text.slice(match.index, match.index + match.label.length))}</button>`)
      text = text.slice(match.index + match.label.length)
    }
    return parts.join('')
  }

  function renderReports() {
    if (!Array.isArray(snapshot?.reports) || snapshot.snapshotView && snapshot.snapshotView !== 'reports') return
    if(!document.querySelector('link[href="/report-reading.css"]')){const styles=document.createElement('link');styles.rel='stylesheet';styles.href='/report-reading.css';document.head.append(styles)}
    setMarkup($('#savedChecks'), window.ProductWork.savedChecks(snapshot))
    $('#reportsCount').textContent = `${snapshot.reports.length} ${plural(snapshot.reports.length, 'отчёт', 'отчёта', 'отчётов')}`
    if (!snapshot.reports.length) {
      $('#reportsList').innerHTML = window.OSUI.emptyState({kind:'first-use',title:'Отчётов пока нет',actions:window.OSUI.button({label:'Подготовить первую задачу',variant:'primary',attributes:{'data-empty-hq':''}})})
      return
    }
    let filters=$('#reportFilters')
    if(!filters){filters=document.createElement('div');filters.id='reportFilters';$('#reportsList').before(filters)}
    const params=new URLSearchParams(location.hash.startsWith('#reports')?location.hash.split('?')[1]||'':'')
    const query=(params.get('q')||'').trim(),requested=params.get('method')||'',limit=Math.max(20,Math.min(1000,Number(params.get('limit'))||20))
    const kinds=new Map(snapshot.reports.map(report=>[report.skillSlug,report.method]))
    const kindNames=[...new Set(kinds.values())]
    const kind=kinds.get(requested)||requested
    const active=Boolean(query||kind),search=window.OSUI.field({label:'Поиск по отчётам',type:'search',value:query,attributes:{'data-report-search':'',autocomplete:'off',placeholder:'Название, описание или метод'}})
    if(!filters.contains(document.activeElement))filters.innerHTML=`<div class="report-search">${search}</div>`+window.OSUI.filterBar({open:Boolean(filters.querySelector('.os-filter-disclosure')?.open),active,content:window.OSUI.field({label:'Вид исследования',type:'select',attributes:{'data-report-filter':'method'},optionsHtml:(requested&&!kindNames.includes(requested)&&!kinds.has(requested)?`<option value="${escapeHtml(requested)}" selected disabled>Вид исследования по ссылке недоступен</option>`:'')+'<option value="">Все исследования</option>'+kindNames.map(name=>`<option value="${escapeHtml(name)}" ${kind===name?' selected':''}>${escapeHtml(name)}</option>`).join('')})})+window.OSUI.button({label:'Сбросить фильтры',attributes:{'data-report-reset':'',hidden:!active}})
    window.OSUI.setFilterActive(filters,active);const reset=filters.querySelector('[data-report-reset]');if(reset)reset.hidden=!active;const control=filters.querySelector('[data-report-filter]');if(control)control.value=kind
    filters.oninput=event=>{if(!event.target.matches('[data-report-search]'))return;const next=new URLSearchParams(location.hash.split('?')[1]||'');const value=event.target.value.trim();if(value)next.set('q',value);else next.delete('q');next.delete('report');next.delete('limit');window.AtlasRouteState?.write('reports'+(next.size?'?'+next:''),{replace:true,state:history.state||{}});renderReports()}
    const needle=query.toLocaleLowerCase('ru'),reports=snapshot.reports.filter(report=>(!kind||report.method===kind)&&(!needle||[report.title,report.summary,report.method,report.dateLabel].join(' ').toLocaleLowerCase('ru').includes(needle)))
    const selectedPath=params.get('report')||'',selected=selectedPath?snapshot.reports.find(report=>report.path===selectedPath):reports[0]
    if(active)$('#reportsCount').textContent=`Найдено: ${reports.length} из ${snapshot.reports.length}`
    const list=reports.slice(0,limit).map(report=>`<button type="button" class="report-row report-select os-selection-item" id="report-choice-${escapeHtml(report.path)}" data-report-select="${escapeHtml(report.path)}" aria-pressed="${selected?.path===report.path}"><span class="report-select-copy"><span class="report-title">${escapeHtml(report.title)}</span><span class="report-meta os-secondary-text">${escapeHtml(report.dateLabel)}${report.method ? ' · ' + escapeHtml(report.method) : ''}</span></span></button>`).join('')
    const status=selected?(selected.outcome==='partial'?'Частичный результат':selected.outcome==='failed'?'Не завершено':''):''
    const mentions = selected?.mentions || []
    if (selected && !selected.mentions) {
      const summary = (selected.summary || '').toLocaleLowerCase('ru')
      for (const {id,label} of snapshot.graph.nodes) {
        if (label && summary.includes(label.toLocaleLowerCase('ru'))) mentions.push({id,label})
        if (mentions.length === 8) break
      }
    }
    const preview=selected?`${status?`<p class="report-meta os-secondary-text">${escapeHtml(status)}</p>`:''}<div class="report-summary"><p>${linkedText(selected.summary||'Краткое описание не сохранено.',mentions)}</p></div>${mentions.length?`<div class="mention-chips">${mentions.map(mention=>`<button type="button" class="mention-chip" data-focus="${escapeHtml(mention.id)}">Показать на карте: ${escapeHtml(mention.label)}</button>`).join('')}</div>`:''}${window.OSUI.disclosure({title:'Источник материала',content:`<p>${escapeHtml(selected.path)}</p>`})}<div class="report-actions">${window.OSUI.button({label:'Открыть полный отчёт',variant:'primary',href:'/report?'+new URLSearchParams({path:selected.path,return:window.AtlasRouteState?.read().route||'reports'})})}</div>`:window.OSUI.emptyState({kind:'unavailable',title:'Отчёт по ссылке не найден',actions:window.OSUI.button({label:'Сбросить выбор',attributes:{'data-report-clear':''}})})
    const content=reports.length?`<div class="report-browser"><section class="report-results" aria-label="Список отчётов"><div class="report-items os-ruled-selection-list">${list}</div>${reports.length>limit?`<div class="report-more">${window.OSUI.button({label:`Показать ещё ${reports.length-limit}`,attributes:{'data-report-more':limit+20}})}</div>`:''}</section><section aria-label="Выбранный отчёт">${window.OSUI.paperSurface({className:'report-preview os-content-surface',content:`${selected?`<h2>${escapeHtml(selected.title)}</h2>`:''}${preview}`})}</section></div>`:window.OSUI.emptyState({kind:'no-results',title:'Отчётов по этим условиям нет',description:'Измените запрос или вид исследования.'})
    const listRoot=$('#reportsList');setMarkup(listRoot,content)
    listRoot.onclick=event=>{const choice=event.target.closest('[data-report-select]');if(!choice)return;const next=new URLSearchParams(location.hash.split('?')[1]||'');next.set('report',choice.dataset.reportSelect);window.AtlasRouteState?.write('reports'+(next.size?'?'+next:''),{replace:true,state:history.state||{}});renderReports()}
  }

  function filterReports(key,value){const params=new URLSearchParams(location.hash.split('?')[1]||'');if(value)params.set(key,value);else params.delete(key);if(key!=='limit'){params.delete('limit');params.delete('report')}window.AtlasRouteState?.write('reports'+(params.size?'?'+params:''),{replace:true,state:history.state||{}});renderReports()}
  document.addEventListener('input',event=>{if(event.target.id==='launchContext'&&launchMove){try{localStorage.setItem(`product-os-launch:${snapshot.workspace}:${launchMove.id}:context`,event.target.value)}catch{}}})
  document.addEventListener('change',event=>{if(event.target.matches('[data-report-filter="method"]'))filterReports('method',event.target.value)})
  window.addEventListener('hashchange',()=>{if(snapshot&&location.hash.startsWith('#reports'))renderReports()})
  function skillTargets(skill) {
    const allowed = skill.targetTypes || (skill.slug === 'product-deep-research' ? ['product', 'segment', 'competitor']
      : skill.slug === 'product-walkthrough' ? ['segment']
        : skill.slug === 'product-risk-analysis' ? ['product', 'assumption', 'value']
          : ['product', 'segment', 'assumption', 'competitor', 'value'])
    return snapshot.graph.nodes.filter(node => allowed.includes(node.type))
  }

  // Keep the running or waiting state beside the task name.
  function skillLive(skill) {
    const item = snapshot.todo.find(entry => ['running', 'waiting'].includes(entry.status) && entry.move?.skill === skill.slug)
    if (!item) return ''
    return `<span class="skill-live os-secondary-text">${escapeHtml(statusCopy(item))}</span>`
  }

  // the actions live under the head, where a button is allowed
  function skillLiveBar(skill) {
    const item = snapshot.todo.find(entry => ['running', 'waiting'].includes(entry.status) && entry.move?.skill === skill.slug)
    if (!item) return ''
    if (item.provider === 'claude' || !item.threadId) return ''
    return `<div class="skill-live-bar"><button type="button" class="secondary-button" data-open-agent="${escapeHtml(item.threadId)}">Открыть работу агента</button></div>`
  }

  // The object a task runs against carries a visible label, not only an accessible name.
  function skillTargetChoice(skill, targets) {
    if (targets.length === 1) {
      return `<input type="hidden" data-skill-target="${escapeHtml(skill.slug)}" value="${escapeHtml(targets[0].id)}">${window.OSUI.factLine({label:'О чём задача',value:escapeHtml(targets[0].label)})}`
    }
    return window.OSUI.field({
      label:'О чём задача',
      type:'select',
      attributes:{id:'skill-target-'+skill.slug,'data-skill-target':skill.slug},
      optionsHtml:targets.map(node => `<option value="${escapeHtml(node.id)}">${escapeHtml(node.label)} · ${escapeHtml(node.typeLabel)}</option>`).join(''),
    })
  }

  function renderSkills() {
    if (!snapshot.skills.length) $('#skillsList').innerHTML = window.OSUI.emptyState({kind:'unavailable',title:'Задачи агентам не найдены.',description:'',actions:window.OSUI.button({label:'Скопировать команду установки',variant:'primary',attributes:{'data-copy-install':''}})})
    else setMarkup($('#skillsList'), snapshot.skillGroups.map(group => {
      const skills = snapshot.skills.filter(skill => skill.category === group.id)
      if (!skills.length) return ''
      return `<section class="skill-group" aria-labelledby="skill-group-${escapeHtml(group.id)}"><div class="skill-group-heading"><h2 id="skill-group-${escapeHtml(group.id)}">${escapeHtml(group.title)}</h2></div><div class="skills-grid">${skills.map(skill => {
        const open = expandedSkills.has(skill.slug)
        const targets = skillTargets(skill)
        const description = skillDescriptions[skill.slug] || skill.description
        return `<article class="skill-card"><button type="button" class="skill-head" data-skill-toggle="${escapeHtml(skill.slug)}" aria-expanded="${open}"><span class="skill-copy"><strong class="skill-title">${escapeHtml(skill.title)}</strong>${skillLive(skill)}<span class="skill-description">${escapeHtml(description)}</span></span><span class="skill-side"><span class="duration">${escapeHtml(skill.duration)}</span><span class="skill-disclosure">${uiIcon('chevronDown')}</span></span></button>${skillLiveBar(skill)}${open ? `<div class="skill-body"><p class="skill-output"><strong>На выходе:</strong> ${escapeHtml(skill.output)}</p>${targets.length ? `<div class="skill-launch">${skillTargetChoice(skill, targets)}<button type="button" class="primary-button" data-skill-launch="${escapeHtml(skill.slug)}">Подготовить задачу</button></div>` : '<p>Пока нет подходящего объекта для этой задачи.</p>'}<details class="skill-technical"><summary>Технические сведения</summary><p>${escapeHtml(skill.slug)}</p></details></div>` : ''}</article>`
      }).join('')}</div></section>`
    }).join(''))
    $('#skillsList').insertAdjacentHTML('beforeend',window.OSUI.readingSection({title:'Бриф исследования',content:window.OSUI.button({label:'Открыть редактор брифов',href:'#research-brief'})}))
  }

  function allMoves() { return [...Object.values(snapshot.moves).flat(), ...snapshot.todo.flatMap(item => [item.move, item.clarifyMove].filter(Boolean)), ...snapshot.suggestions.map(item => item.move)] }
  function moveById(id) { return allMoves().find(move => move?.id === id) || null }

  async function openLaunch(move) {
    if (!move?.prompt?.trim()) { showToast('Задача больше не найдена или её инструкция пуста. Обновите страницу.'); return }
    if (move.action === 'open') { api('/api/open', { method: 'POST', body: { threadId: move.threadId } }).then(() => refresh()).catch(error => showToast(error.message)); return }
    if(launchBusy){showToast('Предыдущая задача ещё запускается. Статус появится в разделе «Задачи агентам».');return}
    let tasks = snapshot.todo
    if (!tasks) {
      const origin = location.href
      try { tasks = (await api('/api/snapshot?view=skills')).todo }
      catch (error) { showToast(error.message); return }
      if (origin !== location.href || launchBusy) return
    }
    launchMove = move
    const storageKey = `product-os-launch:${snapshot.workspace}:${move.id}`
    launchKey = localStorage.getItem(storageKey) || crypto.randomUUID()
    localStorage.setItem(storageKey, launchKey)
    launchBusy = false
    $('#launchError').hidden = true
    $('#launchTitle').textContent = move.title
    $('#launchOutput').textContent = move.output
    $('#launchMeta').innerHTML = `<div><dt>О чём задача</dt><dd>${escapeHtml(move.node.label)}</dd></div><div><dt>Оценка времени</dt><dd>${escapeHtml(move.duration || 'Зависит от объёма')}</dd></div>`

    $('#launchPrompt').textContent = move.prompt
    $('#launchContext').value=localStorage.getItem(storageKey+':context')||''
    const duplicate = tasks.some(item => ['running', 'waiting'].includes(item.status) && item.node.id === move.node.id)
    $('#duplicateWarning').hidden = !duplicate
    $('#duplicateWarning').textContent = 'По этому объекту уже работает агент: запуск создаст вторую работу.'
    renderLaunchActions()
    openOverlay('launchOverlay')
    $('#launchTitle').focus({preventScroll:true})
  }

  function renderLaunchActions(retry = false) {
    const root = $('#launchPrimaryActions')
    if (snapshot.graphStatus.state === 'error') { root.innerHTML = '<button type="button" class="primary-button" disabled>Задачи недоступны, пока карта исследования не читается</button>'; return }
    if (snapshot.capabilities.bb) root.innerHTML = `<button type="button" class="primary-button" data-launch-provider="bb">${retry ? 'Повторить' : 'Запустить агента'}</button>`
    else root.innerHTML = `<p class="reward-small">bb не найден. Можно запустить ту же работу в Claude Code или скопировать команду.</p>${snapshot.capabilities.claude ? '<button type="button" class="primary-button" data-launch-provider="claude">Запустить в Claude Code</button>' : ''}<button type="button" class="${snapshot.capabilities.claude ? 'ghost-button' : 'primary-button'}" data-copy-command>Скопировать команду</button>`
  }

  async function launch(provider) {
    if (launchBusy || !launchMove) return
    launchBusy = true
    const button = $(`[data-launch-provider="${provider}"]`)
    if (button) { button.disabled = true; button.textContent = 'Запускаю агента…' }
    $('#launchError').hidden = true
    const move=launchMove,key=launchKey,context=$('#launchContext').value.trim(),storageKey=`product-os-launch:${snapshot.workspace}:${move.id}`
    localStorage.setItem(storageKey+':context',context)
    try {
      const result = await api(provider === 'bb' ? '/api/launch' : '/api/launch-claude', { method: 'POST', body: { moveId: move.id, idempotencyKey: key, context } })
      if(result.launch?.launchState==='started'){localStorage.removeItem(storageKey);localStorage.removeItem(storageKey+':context')}
      closeOverlay('launchOverlay')
      await refresh({ silent: true })
      if(window.AtlasNavigation?.navigate)window.AtlasNavigation.navigate('skills');else {location.hash='skills';setTab('skills')}
      showToast(result.launch?.launchState === 'started' ? 'Запуск создан. Статус и результат появятся в разделе «Задачи агентам».' : 'Исход запуска уточняется. Проверьте существующую работу в разделе «Задачи агентам».', null, null, 6000)
    } catch (error) {
      console.error('Agent launch failed',error)
      const message=error.status?error.message:'Не удалось подтвердить запуск: консоль не отвечает. Повтор с теми же параметрами безопасен; статус уточняется.'
      if(!$('#launchOverlay').hidden){$('#launchError').hidden=false;$('#launchError').textContent=message;renderLaunchActions(true);$('#launchError').scrollIntoView({block:'nearest'})}else showToast(message,null,null,10000)
    } finally { launchBusy = false }
  }

  async function copyText(text, button) {
    try {
      await navigator.clipboard.writeText(text)
      if (button) { const before = button.textContent; button.textContent = 'Скопировано'; setTimeout(() => { if (button.isConnected) button.textContent = before }, 1800) }
    } catch { showToast('Не удалось скопировать. Выделите команду в раскрытой инструкции агенту.') }
  }

  function overlayController(id) {
    return window.OSUI.dialog(document.getElementById(id), {
      background: [document.getElementById('app'),document.querySelector('.atlas-navigation')].filter(Boolean),
      onClose() {
        if (id === 'launchOverlay' && !launchBusy) launchMove = null
        if (id === 'confirmOverlay') confirmAction = null
      },
    })
  }
  function openOverlay(id) { overlayController(id).open(document.activeElement) }
  function closeOverlay(id) { overlayController(id).close() }

  function showToast(message, actionLabel, action, duration = 4200) {
    const toast = document.createElement('div')
    toast.className = 'toast'
    toast.innerHTML = `<span>${escapeHtml(message)}</span>${actionLabel ? `<button type="button">${escapeHtml(actionLabel)}</button>` : ''}`
    if (actionLabel) toast.querySelector('button').addEventListener('click', async () => { try { await action?.() } finally { toast.remove() } })
    $('#toastRegion').append(toast); setTimeout(() => toast.remove(), duration)
  }

  function askStop(threadId) {
    confirmAction = async () => {
      try { await api('/api/stop', { method: 'POST', body: { threadId } }); closeOverlay('confirmOverlay'); showToast('Работа агента остановлена.'); await refresh({ silent: true }) }
      catch (error) { showToast(error.message) }
    }
    openOverlay('confirmOverlay'); $('#confirmYes').focus({ preventScroll: true })
  }

  function handleEscape() {
    // Let the topmost native modal handle Escape and restore its own focus.
    if (document.querySelector('dialog:modal')) return false
    if (!$('#confirmOverlay').hidden) { closeOverlay('confirmOverlay'); return true }
    if (!$('#launchOverlay').hidden) { closeOverlay('launchOverlay'); return true }
    return Boolean(window.ProductGalaxy?.escape())
  }

  document.addEventListener('click', async event => {
    if(event.target.closest('[data-report-more]'))return filterReports('limit',event.target.closest('[data-report-more]').dataset.reportMore)
    if(event.target.closest('[data-report-reset]')){window.AtlasRouteState?.write('reports',{replace:true});return renderReports()}
    if(event.target.closest('[data-report-clear]')){const next=new URLSearchParams(location.hash.split('?')[1]||'');next.delete('report');window.AtlasRouteState?.write('reports'+(next.size?'?'+next:''),{replace:true,state:history.state||{}});return renderReports()}
    const tab = event.target.closest('[data-tab]'); if (tab) return setTab(tab.dataset.tab)
    const focus = event.target.closest('[data-focus]'); if (focus) return focusNode(focus.dataset.focus)
    const close = event.target.closest('[data-close]'); if (close) return closeOverlay(`${close.dataset.close}Overlay`)
    const move = event.target.closest('[data-move]'); if (move) return openLaunch(moveById(move.dataset.move))
    const retry = event.target.closest('[data-retry-move]'); if (retry) return openLaunch(moveById(retry.dataset.retryMove))
    const provider = event.target.closest('[data-launch-provider]'); if (provider) return launch(provider.dataset.launchProvider)
    if(event.target.closest('#launchCopyPrompt'))return copyText(launchMove.prompt+($('#launchContext').value.trim()?'\n\nУточнение пользователя:\n'+$('#launchContext').value.trim():''),event.target.closest('#launchCopyPrompt'))
    const copy = event.target.closest('[data-copy-command]'); if (copy) {const quote=value=>"'"+String(value).replaceAll("'","'\"'\"'")+"'",prompt=launchMove.prompt+($('#launchContext').value.trim()?'\n\nУточнение пользователя:\n'+$('#launchContext').value.trim():'');return copyText(`cd -- ${quote(snapshot.workspace)} && claude --bg --name ${quote(launchMove.title)} ${quote(prompt)}`,copy)}
    if (event.target.closest('[data-empty-hq]')) return openLaunch(snapshot.hqMove)
    if (event.target.closest('[data-copy-install]')) return copyText('product-os install', event.target.closest('[data-copy-install]'))
    const openAgent = event.target.closest('[data-open-agent]'); if (openAgent) { try { await api('/api/open', { method: 'POST', body: { threadId: openAgent.dataset.openAgent } }) } catch (error) { showToast(error.message) } return }
    const stop = event.target.closest('[data-stop-agent]'); if (stop) return askStop(stop.dataset.stopAgent)
    const reportToggle = event.target.closest('[data-report-toggle]'); if (reportToggle) { const id = reportToggle.dataset.reportToggle; expandedReports.has(id) ? expandedReports.delete(id) : expandedReports.add(id); renderReports(); return }
    const skillToggle = event.target.closest('[data-skill-toggle]'); if (skillToggle) { const id = skillToggle.dataset.skillToggle; expandedSkills.has(id) ? expandedSkills.delete(id) : expandedSkills.add(id); renderSkills(); return }
    const skillLaunch = event.target.closest('[data-skill-launch]')
    if (skillLaunch) {
      const select = $(`[data-skill-target="${CSS.escape(skillLaunch.dataset.skillLaunch)}"]`)
      try { openLaunch(await api('/api/move', { method: 'POST', body: { skill: skillLaunch.dataset.skillLaunch, nodeId: select.value } })) } catch (error) { showToast(error.message) }
      return
    }
    const ingest = event.target.closest('[data-ingest-report]')
    if (ingest) { try { openLaunch(await api('/api/report-move', { method: 'POST', body: { path: ingest.dataset.ingestReport, nodeId: ingest.dataset.nodeId } })) } catch (error) { showToast(error.message) }; return }
    if (event.target.closest('#graphStatus')) { const status = snapshot.graphStatus; return showToast(status.state === 'saved' ? `Последнее сохранение карты: ${formatTime(status.mtime)}.` : `${status.message || ''} ${status.recovery || ''}`.trim(), null, null, 7000) }
  })

  $('#confirmYes').addEventListener('click', () => confirmAction?.())
  document.addEventListener('keydown', event => {
    const tab = event.target.closest?.('[role="tab"]')
    if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      const tabs = $$('.tab')
      const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
      event.preventDefault()
      setTab(tabs[index].dataset.tab)
      tabs[index].focus({ preventScroll: true })
      return
    }
    if (event.key !== 'Escape') return
    if (handleEscape()) event.preventDefault()
  })
  window.addEventListener('product-galaxy:move', event => openLaunch(event.detail.move))
  window.addEventListener('product-galaxy:refresh', () => refresh({ silent: true }))

  refresh()
  if (!document.documentElement.hasAttribute('data-share-snapshot')) setInterval(() => { if (!refreshPending && !document.hidden) refresh({join:true}) }, refreshInterval)
})()
