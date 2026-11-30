import {competitorPreview,competitorCategory,competitorPaymentPreview,audienceCount,audienceUnits} from './competitor-preview.js'
import { escapeHTML as escapeHtml, sourceReferenceHref, field, button, textLink, recordLinks, topicNav, notice } from './ui-components.js'
import { renderPromiseMap, scopePromiseMap } from './competitor-landing.js'
const KIND_ORDER = ['direct', 'indirect', 'diy', 'do_nothing']
const families = { direct:'Прямые конкуренты', indirect:'Косвенные альтернативы', diy:'Своими руками', do_nothing:'Без отдельного решения', unclassified:'Тип не определён' }
const tiers = { free:'Бесплатно', cheap:'Низкая цена', mid:'Средняя цена', premium:'Высокая цена', unknown:'Цена неизвестна' }
const filterLabels = {job:'Задача', family:'Тип конкуренции', tier:'Оценка цены в исследовании'}
const blankFilters = () => ({family:'all', tier:'all', job:'all', platforms:[], search:''})
let options, galaxy, filters = blankFilters()
let toolbarSignature = '', deckSignature = '', mapSignature = ''
let sortKey = 'name', visibleLimit = 20, view = 'list'

function readFilters() {
  if (!location.hash.startsWith('#hangar')) return
  const q = new URLSearchParams(location.hash.split('?')[1])
  filters = blankFilters()
  for (const key of Object.keys(filterLabels)) if (q.get(key)) filters[key] = q.get(key)
  filters.platforms = [...new Set(q.getAll('platform').filter(value=>value && value!=='all'))]
  filters.search = q.get('q') || ''
  sortKey = q.get('sort') || 'name'
  if (sortKey === 'downloads') sortKey = 'Android/Google Play/downloads'
  visibleLimit = Math.max(20, Number.parseInt(q.get('limit'), 10) || 20)
  view = q.get('view') === 'map' ? 'map' : 'list'
}
function writeFilters() {
  if (!location.hash.startsWith('#hangar')) return
  const q = new URLSearchParams()
  for (const key of Object.keys(filterLabels)) if (filters[key] !== 'all') q.set(key, filters[key])
  for (const platform of filters.platforms) q.append('platform',platform)
  if (filters.search) q.set('q', filters.search)
  if (sortKey !== 'name') q.set('sort', sortKey)
  if (visibleLimit > 20) q.set('limit', visibleLimit)
  if (view === 'map') q.set('view',view)
  history.replaceState(history.state,'','#hangar' + (q.size ? '?' + q : ''))
}

function kindOf(competitor) {
  return KIND_ORDER.includes(competitor.kind) ? competitor.kind : 'indirect'
}

function isCategory(competitor) {
  return competitor.isCategory === true || [competitor.entityKind, competitor.entityType].includes('category')
}

function segmentName(segment) {
  return String(segment.shortLabel || segment.displayLabel || segment.label || '') || 'Сегмент без названия'
}

function segmentTitle(segment) {
  return segment.fullLabel || segment.label || segment.displayLabel || ''
}

function segmentsOf(competitor) {
  const ids = new Set(competitor.segmentIds || [])
  return (galaxy?.segments || []).filter(segment => ids.has(segment.id))
}

function roster() {
  return galaxy?.competitors || []
}

const metricKey = row => [row.platform,row.store,row.unit].join('/')
const sortLabels = {
  'Chrome/Chrome Web Store/users':'По пользователям Chrome',
  'Android/Google Play/downloads':'По скачиваниям в Google Play',
  'Firefox/Firefox Add-ons/dailyUsers':'По пользователям Firefox в день',
  'Edge/Microsoft Edge Add-ons/users':'По пользователям Edge',
  'Edge/Microsoft Edge Add-ons/activeInstalls':'По активным установкам Edge'
}
const platformSelected = platform => !filters.platforms.length || filters.platforms.includes(platform)
function visibleAudience(item) {
  return (item.catalog?.audience || []).filter(row => row.scope==='product' ? !filters.platforms.length : platformSelected(row.platform))
}
function metricMarkup(row) {
  const count = audienceCount(row)
  const label = row.scope==='product' ? 'Все платформы' : row.platform
  const source = sourceReferenceHref(row.source)
  const store=source?textLink({href:source,label:row.store||'Источник показателя'}):escapeHtml(row.store)
  const context=[escapeHtml(row.product),store,escapeHtml(row.note)].filter(Boolean).join(' · ')
  return `<div class="catalog-audience-line"><strong>${escapeHtml(label)}</strong> · ${escapeHtml(count)}<small class="os-secondary-text">${context}</small></div>`
}
const jobsOf = item => [...new Set([...(item.catalog?.jobs || []), ...(item.jobCoverage || []).map(row => typeof row.job === 'string' ? row.job : row.label).filter(Boolean)])]
function descriptionOf(item) {
  return item.catalog?.description || competitorPreview(item).summary
}
function matchesFilters(item) {
  if (filters.job !== 'all' && !jobsOf(item).includes(filters.job)) return false
  if (filters.platforms.length && !item.catalog?.availablePlatforms?.some(platformSelected)) return false
  if (filters.tier !== 'all' && (item.priceTier || 'unknown') !== filters.tier) return false
  if (filters.family !== 'all' && (item.scenarios?.length ? !scenarioRows(item).length : (kindGroups[item.kind] || 'unclassified') !== filters.family)) return false
  const query = filters.search.trim().toLocaleLowerCase('ru')
  return !query || [item.label, descriptionOf(item), ...jobsOf(item)].join(' ').toLocaleLowerCase('ru').includes(query)
}
function filtersActive() {
  return Boolean(filters.search || filters.platforms.length || Object.keys(filterLabels).some(key => filters[key] !== 'all'))
}

// ---------------------------------------------------------------- markup

const kindGroups = { direct: 'direct', indirect: 'indirect', diy: 'diy', do_nothing: 'do_nothing', unknown: 'unclassified' }
function scenarioRows(competitor) {
  return (competitor.scenarios || []).filter(s => {
    const contexts = s.contexts || []
    return filters.family === 'all' || (contexts.length ? contexts.some(c => kindGroups[c.kind] === filters.family) : kindGroups[s.kind] === filters.family)
  })
}

function categoryOverviewMarkup(competitor) {
 const segments=segmentsOf(competitor).map(segment=>({label:segmentName(segment),href:'#segment/'+encodeURIComponent(segment.id),attributes:{title:segmentTitle(segment)}}))
 const solutions=(competitor.mentionedSolutions||[]).map(solution=>({label:solution.label,href:'#competitor/'+encodeURIComponent(solution.id)}))
 return window.OSUI.summaryCard({title:competitor.label,href:`#competitor/${encodeURIComponent(competitor.id)}`,level:3,className:'hangar-group-record is-rendered',attributes:{role:'listitem','data-hangar-card':competitor.id,'data-family':kindOf(competitor),'data-entity-kind':'category','aria-label':'Запись исследования: '+competitor.label},meta:'<p>Группа решений</p>',content:
  recordLinks({label:'Упомянутые решения',items:solutions})+recordLinks({label:'Сегменты',items:segments})})
}
function readingCardMarkup(competitor) {
 const c = competitor.catalog || {}
 const href = '#competitor/' + encodeURIComponent(competitor.id)
 const audience = visibleAudience(competitor).map(metricMarkup).join('')
 const payment = c.payment || (!c.facts && competitor.priceDetails?.find(row=>!row.segmentIds?.length && row.summary)?.summary)
 const preview = competitorPreview(competitor)
 const detail = c.description || preview.summary
 const researchNote = c.description ? '' : preview.summaryNote
 const researchNoteText = researchNote.replace(/^В сохранённом описании\s*/,'')
 const researchNoteDisplay = researchNoteText.charAt(0).toLocaleUpperCase('ru')+researchNoteText.slice(1)
 const category = c.description ? '' : competitorCategory(competitor)
 const paymentPreview = competitorPaymentPreview(competitor,payment,detail)
 const proposal=[detail||category,!audience&&c.format?'Формат: '+c.format:''].filter(Boolean)
 const proposalMarkup=(proposal.length?proposal.map(value=>escapeHtml(value)).join('<br>'):'<span class="os-secondary-text">Описание не записано</span>')+(researchNote?'<div class="hangar-research-note"><span>Комментарий исследования</span><p>'+escapeHtml(researchNoteDisplay)+'</p></div>':'')
 const facts=[
  {label:preview.summaryLabel==='Заявление сервиса'?'Сервис о себе':'Описание',value:proposalMarkup},
  {label:'Цена',value:paymentPreview?'<div class="catalog-payment">'+escapeHtml(paymentPreview)+(c.paymentNote?'<p class="os-secondary-text">'+escapeHtml(c.paymentNote)+'</p>':'')+'</div>':'<span class="os-secondary-text">Не указана</span>'},
  {label:'Аудитория',value:audience?'<div class="catalog-metric">'+audience+'</div>':'<span class="os-secondary-text">Не указана</span>'}
 ]
 return window.OSUI.summaryCard({title:competitor.label,href,level:2,className:'hangar-reading-card',attributes:{role:'listitem','data-hangar-card':competitor.id,'data-family':kindOf(competitor)},
   meta:detail&&category?'<p>'+escapeHtml(category)+'</p>':'',
   content:window.OSUI.proseFacts({items:facts,className:'hangar-card-facts'})})
}
function cardMarkup(competitor) {
 return isCategory(competitor) && !competitor.alternative ? categoryOverviewMarkup(competitor) : readingCardMarkup(competitor)
}
// Saved competitor review scope: shown only when stored; never invented.
function reviewScopeMarkup() {
  const snapshot = window.__productGalaxySnapshot
  const node = (snapshot?.communications?.nodes || []).find(candidate => candidate.id === snapshot?.galaxy?.product?.id)
  const review = node?.data?.competitorReview
  if (!review || typeof review !== 'object' || !(review.scope || review.limitations)) return ''
  const source = typeof review.latestScopeSource === 'string' && !review.latestScopeSource.includes('..') && /^(?:sources|reports|research)\/[^\\]+$/.test(review.latestScopeSource) ? `/source?path=${encodeURIComponent(review.latestScopeSource)}` : ''
  const message = ['Границы обзора конкурентов:', review.scope, review.limitations, review.scopeAsOf ? `Граница обновлена ${review.scopeAsOf}.` : review.asOf ? `Исходный обзор от ${review.asOf}.` : ''].filter(Boolean).join(' ')
  return `<div data-competitor-review>${notice({message, actions: source ? ' '+textLink({label: 'Решение о границах →', href: source}) : ''})}</div>`
}

function toolbarMarkup() {
  const choices = filterChoices()
  const option = (value,label,current) => `<option value="${escapeHtml(value)}" ${value===current?'selected':''}>${escapeHtml(label)}</option>`
  const header = window.OSUI.pageHeader({title:'Конкуренты и альтернативы'})
  const nav = topicNav({label:'Вид раздела',className:'hangar-view-nav',active:view,items:[{id:'list',label:'Список',attributes:{'data-hangar-view':'list'}},{id:'map',label:'Карта обещаний',attributes:{'data-hangar-view':'map'}}]})
  const platformChoices = choices.platforms.map(platform=>field({type:'checkbox',label:platform,value:platform,
    attributes:{'data-platform-option':true,checked:filters.platforms.includes(platform)}})).join('')
  const controls = Object.entries(choices).filter(([key])=>key!=='platforms').filter(([key,entries])=>Object.keys(entries).length || filters[key]!=='all').map(([key,entries])=>
    field({label:filterLabels[key],type:'select',attributes:{'data-hangar-filter':key},optionsHtml:option('all','Все',filters[key])+Object.entries(entries).map(([id,label])=>option(id,label,filters[key])).join('')})).join('')
  const filtersMarkup = `<section id="hangarFilterPanel" aria-label="Фильтры и сортировка">
    <div class="catalog-tools">${field({type:'search',label:'Поиск конкурентов',value:filters.search,className:'catalog-search',attributes:{placeholder:'Найти продукт или способ','data-hangar-search':true}})}
    <div class="catalog-filter">${button({label:'Фильтры',attributes:{'data-filter-trigger':true,'aria-expanded':'false','aria-controls':'catalog-filters'}})}
    <div id="catalog-filters" class="catalog-popover" hidden>${controls}${platformChoices?'<fieldset class="catalog-platforms"><legend>Платформа</legend>'+platformChoices+'</fieldset>':''}</div></div>
    ${field({label:'Сортировка',type:'select',className:'catalog-sort',attributes:{'data-hangar-sort':true},optionsHtml:option('name','По названию','name')})}</div>
    <div data-filter-chips></div></section>`
  const content = '<div class="hangar-promise-map" data-hangar-map hidden></div><div class="hangar-deck" data-hangar-deck></div>'
  return window.OSUI.collectionLayout({header,nav,notice:reviewScopeMarkup(),filters:filtersMarkup,content})
}

function filterChoices() {
  const choices = values => Object.fromEntries([...new Set(values)].sort((a,b)=>a.localeCompare(b,'ru')).map(v=>[v,v]))
  const platforms = Object.keys(choices(roster().flatMap(item=>item.catalog?.availablePlatforms || [])))
  const reviewFilters = platforms.length ? {} : {family:families,tier:tiers}
  for (const [key,values] of Object.entries({family:families,tier:tiers})) if (filters[key]!=='all') reviewFilters[key]=values
  return {job:choices(roster().flatMap(jobsOf)),platforms,...reviewFilters}
}
function renderToolbar() {
  const nextSignature = JSON.stringify([filterChoices(), reviewScopeMarkup()])
  if (toolbarSignature === nextSignature && options.root.querySelector('[data-hangar-deck]')) return
  toolbarSignature = nextSignature
  deckSignature = ''
  mapSignature = ''
  options.root.innerHTML = toolbarMarkup()
}

function renderDeck() {
  const deck = options.root.querySelector('[data-hangar-deck]')
  if (!deck) return
  const all = roster()
  // The view switch does not invalidate the rendered deck; it only decides which surface shows.
  syncView()
  // Keep decoded images, focus and scroll position on a round trip or an unchanged
  // snapshot. Include display data, not just ids, in this key.
  const nextSignature = JSON.stringify([all,galaxy?.segments,filters,sortKey,visibleLimit])
  if (deckSignature === nextSignature) {writeFilters();return}
  const comparisons = new Map()
  for (const item of all) for (const row of visibleAudience(item)) {
    if (row.scope === 'product') continue
    const key = metricKey(row)
    if (!comparisons.has(key)) comparisons.set(key,{label:sortLabels[key] || audienceUnits[row.unit].sort+' · '+row.platform+' · '+row.store, values:new Map()})
    comparisons.get(key).values.set(item.id,row.value)
  }
  if (all.length && !comparisons.has(sortKey)) sortKey = 'name'
  updateControls(comparisons)
  writeFilters()
  deckSignature = nextSignature
  if (!all.length) {
    deck.innerHTML = window.OSUI.emptyState({kind:'first-use',title:'Карточки альтернатив пока не связаны',description:'Сохранённый обзор может находиться в отчётах, даже если карточки решений ещё не созданы.',actions:textLink({label:'Посмотреть сохранённые исследования',href:'#reports'})})
    return
  }
  const values = comparisons.get(sortKey)?.values
  const visible = all.filter(matchesFilters).sort((a,b)=>
    (values ? (values.get(b.id) ?? -1) - (values.get(a.id) ?? -1) : 0) || a.label.localeCompare(b.label,'ru'))
  deck.innerHTML = visible.length ? '<div class="hangar-reading-list" role="list">' + visible.slice(0,visibleLimit).map(cardMarkup).join('') + '</div>' +
    (visible.length>visibleLimit ? button({label:'Показать ещё',attributes:{'data-hangar-more':true}}) : '')
    : window.OSUI.emptyState({kind:'no-results',title:'Ничего не найдено',description:'Попробуйте другое название или измените фильтры.',actions:button({label:'Сбросить фильтры',attributes:{'data-hangar-action':'reset-filters'}})})
}

// The deck and the map share the toolbar; only one is visible and the nav says which.
function syncView() {
  const deck = options.root.querySelector('[data-hangar-deck]'), map = options.root.querySelector('[data-hangar-map]')
  if (!deck || !map) return
  for (const item of options.root.querySelectorAll('[data-hangar-view]')) { const on = item.dataset.hangarView === view; item.setAttribute('aria-pressed', String(on)); on ? item.setAttribute('aria-current', 'page') : item.removeAttribute('aria-current') }
  deck.hidden = view === 'map'
  map.hidden = view !== 'map'
  if (view !== 'map') return
  const visibleIds = new Set(roster().filter(matchesFilters).map(item => item.id))
  const sourceMap = galaxy?.promiseMap || { jobs: [], competitors: [], cells: {}, openings: [] }
  const scopedMap = scopePromiseMap(sourceMap, { competitorIds: visibleIds })
  const nextSignature = JSON.stringify(scopedMap)
  if (mapSignature === nextSignature && map.childElementCount) return
  mapSignature = nextSignature
  map.innerHTML = filtersActive() && !scopedMap.competitors.length
    ? window.OSUI.emptyState({kind:'no-results',title:'Нет сайтов по выбранным условиям',description:'Измените фильтры, чтобы сравнить обещания других решений.',actions:button({label:'Сбросить фильтры',attributes:{'data-hangar-action':'reset-filters'}})})
    : renderPromiseMap(scopedMap, { limit: scopedMap.competitors.length, title: 'Что обещают конкуренты' })
}

function updateControls(comparisons) {
  const sort = options.root.querySelector('[data-hangar-sort]')
  const entries = [...comparisons].sort((a,b)=>a[1].label.localeCompare(b[1].label,'ru'))
  sort.replaceChildren(new Option('По названию','name'),...entries.map(([key,comparison])=>new Option(comparison.label,key)))
  sort.value = sortKey
  for (const box of options.root.querySelectorAll('[data-platform-option]')) box.checked=filters.platforms.includes(box.value)
  const chips = options.root.querySelector('[data-filter-chips]')
  chips.innerHTML = Object.keys(filterLabels).filter(key=>filters[key]!=='all').map(key=>{
    const value = (key==='tier'?tiers[filters[key]]:key==='family'?families[filters[key]]:filters[key]) || filters[key]
    return button({label:value+' ×',variant:'link',attributes:{'data-clear-filter':key,'aria-label':'Снять фильтр «'+value+'»'}})
  }).join('') + filters.platforms.map(platform=>button({label:platform+' ×',variant:'link',
    attributes:{'data-clear-platform':platform,'aria-label':'Снять фильтр «'+platform+'»'}})).join('')
}
function setPopover(open,focus=false) {
  const trigger = options.root.querySelector('[data-filter-trigger]')
  if (!trigger) return
  const panel = options.root.querySelector('#catalog-filters')
  panel.hidden = !open
  trigger.setAttribute('aria-expanded',String(open))
  if (focus) (open ? panel.querySelector('select,input') : trigger)?.focus()
}

function onClick(event) {
  if(event.target.closest('[data-filter-trigger]')) { setPopover(options.root.querySelector('#catalog-filters').hidden,true); return }
  const platformChip = event.target.closest('[data-clear-platform]')
  if (platformChip) {
    filters.platforms=filters.platforms.filter(platform=>platform!==platformChip.dataset.clearPlatform)
    visibleLimit=20
    renderDeck()
    setPopover(false,true)
    return
  }
  const chip = event.target.closest('[data-clear-filter]')
  if(chip) {
    filters[chip.dataset.clearFilter]='all'
    options.root.querySelector('[data-hangar-filter="'+chip.dataset.clearFilter+'"]').value='all'
    visibleLimit=20
    renderDeck()
    setPopover(false,true)
    return
  }
  if (event.target.closest('[data-hangar-more]')) {visibleLimit+=20;renderDeck();return}
  const viewButton = event.target.closest('[data-hangar-view]')
  if (viewButton) { view = viewButton.dataset.hangarView === 'map' ? 'map' : 'list'; renderDeck(); return }
  if (event.target.closest('[data-hangar-action="reset-filters"]')) {
    filters = blankFilters();visibleLimit=20
    options.root.querySelector('[data-hangar-search]').value=''
    for (const select of options.root.querySelectorAll('[data-hangar-filter]')) select.value = 'all'
    renderDeck()
  }
}

function onChange(event) {
  if (event.target.matches('[data-platform-option]')) {
    filters.platforms = [...options.root.querySelectorAll('[data-platform-option]:checked')].map(box=>box.value)
    visibleLimit=20
    renderDeck()
    return
  }
  const filter = event.target.closest('[data-hangar-filter]')
  if (filter) { filters[filter.dataset.hangarFilter] = filter.value; visibleLimit=20; renderDeck(); setPopover(false,true); return }
  if (event.target.closest('[data-hangar-sort]')) { sortKey = event.target.value; visibleLimit=20; renderDeck() }
}

export function initHangar(next) {
  options = next
  readFilters()
  const root = options.root
  root.addEventListener('click',onClick)
  root.addEventListener('change',onChange)
  root.addEventListener('input',event=>{
    if(event.target.matches('[data-hangar-search]')) { filters.search=event.target.value;visibleLimit=20;renderDeck() }
  })
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape' && !root.querySelector('#catalog-filters')?.hidden){setPopover(false,true);event.preventDefault()}
  })
  document.addEventListener('pointerdown',event=>{if(!event.target.closest('.catalog-filter'))setPopover(false)})
  root.addEventListener('focusout',event=>{if(event.target.closest('.catalog-filter') && !event.relatedTarget?.closest('.catalog-filter'))setPopover(false)})
  return { renderHangar, setHangarActive }
}
export function renderHangar(nextGalaxy = options?.getGalaxy?.()) {
  if (!options) return
  galaxy = nextGalaxy || null
  renderToolbar()
  renderDeck()
}
export function setHangarActive(next) {
  if (next) {
    readFilters()
    toolbarSignature=''
    if(galaxy) {renderToolbar();renderDeck()}
  }
}
