import {button, collectionLayout, emptyState, escapeHTML as esc, evidencePanel, field, filterBar, loadingState, pageHeader, readingSection, sourceList, sourceNote, sourceReferenceHref, textLink} from '../ui-components.js'
import {openHypothesis} from '../hypotheses.js'

const lanes = {todo:'К проверке', running:'Проверяем', result:'Есть результат'}
const option = (value, label, selected=false) => `<option value="${esc(value)}"${selected?' selected':''}>${esc(label)}</option>`
let generation = 0
let lastBoard = null

async function request(path, payload) {
  const response = await fetch(path, payload ? {
    method:'POST', headers:{'content-type':'application/json','x-product-os-token':window.__productGalaxySnapshot.csrfToken},
    body:JSON.stringify(payload)
  } : {})
  if (!response.ok) throw Error((await response.json().catch(()=>({}))).error || 'Данные временно недоступны.')
  return response.json()
}
function sourceLink(source) {
  if (/^\/atlas#behavior\//.test(source)) return source
  if (/^reports\/.+\.md$/.test(source)) return '/report?path='+encodeURIComponent(source)
  return sourceReferenceHref(source)
}
function milestone(row,focus) {
  const href = sourceReferenceHref(row.source)
  const fact = href ? sourceNote({text:row.fact || row.signal,content:sourceList({entries:[{title:row.title, href, meta:row.source}]})}) : esc(row.fact)
  return `<li class="${focus ? 'roadmap-focus' : ''}"><span class="roadmap-status">${esc(row.status)}</span><h3>${esc(row.title)}</h3><p>${esc(row.signal)}</p>${row.fact ? '<p class="roadmap-fact">'+fact+'</p>':''}</li>`
}
export function downloadRoadmap(roadmap,{filename='roadmap.md'}={}) {
  const markdown = ['# '+roadmap.goal,roadmap.asOf,...roadmap.outcomes.map(row =>
    ['## '+row.title,row.signal,row.status,row.fact,row.source].filter(Boolean).join('\n\n'))].filter(Boolean).join('\n\n')
  const url = URL.createObjectURL(new Blob([markdown+'\n'],{type:'text/markdown;charset=utf-8'}))
  const link = document.createElement('a')
  link.href=url; link.download=filename; link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function mapCards(model) {
  const cards = []
  for (const audience of model.audiences) {
    for (const row of [...audience.hypotheses,...audience.methods]) {
      const experiment = row.experiment || row.criterionProtocol
      const result = experiment?.result?.summary
      const state = row.track?.state
      const stage = ['running','waiting','blocked'].includes(state) ? 'running' : result || state==='decided' || ['validated','contradicted'].includes(row.status) ? 'result' : 'todo'
      cards.push({id:row.id, title:row.label, stage, model, segment:audience.segmentId ? audience.label : '',
        result:result || '', period:[model.map.label,model.map.goal?.deadline].filter(Boolean).join(' · '),
        type:row.recordKind==='method'?'Способ проверки':row.level==='foundation'?'Условие':'Гипотеза',
        trackLabel:row.status==='dropped'?'Отложена':({unknown:'Статус уточняется',waiting:'Ждём',blocked:'Есть препятствие',decided:'Решение принято'}[state]||'')})
    }
  }
  return cards
}
async function readMaps() {
  const first = await request('/api/hypotheses')
  const rest = await Promise.all(first.maps.filter(m=>m.id!==first.map?.id).map(m => request('/api/hypotheses?mapId='+encodeURIComponent(m.id))))
  return [first,...rest]
}

function errorBlock(error) {
  return emptyState({kind:'unavailable',title:'Не удалось загрузить данные',description:error.message,actions:button({label:'Повторить',variant:'primary',attributes:{'data-overview-retry':true}})})
}

export function renderRoadmapSection({roadmap,goal,error}) {
  const timeline = roadmap.outcomes.length ? '<ol class="roadmap-path">'+roadmap.outcomes.map(row=>milestone(row,row.id===roadmap.focusOutcome)).join('')+'</ol>' :
    '<p>Этапы пути появятся здесь, когда вы с агентом запишете их в роадмап продукта.</p>'
  return readingSection({title:roadmap.title || 'Путь к цели',intro:goal || 'Цель продукта ещё не задана.',
      actions:roadmap.outcomes.length ? button({label:'Скачать роадмап (.md)',attributes:{'data-download-roadmap':true}}) : '',
      content:error ? errorBlock(error) : (roadmap.asOf?'<p class="os-secondary-text">Состояние на '+esc(/^\d{4}-\d{2}-\d{2}$/.test(roadmap.asOf) ? new Date(roadmap.asOf+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}) : roadmap.asOf)+'</p>':'')+timeline})
}

export async function mountOverview(query, {force=false}={}) {
  const version = ++generation
  const root = document.querySelector('#view-overview')
  const snapshot = window.__productGalaxySnapshot
  const heading = pageHeader({title:'Обзор '+(snapshot.productName||'продукта')})
  if (query.get('view')==='map') {
    lastBoard=null
    root.onclick=null
    const back = new URLSearchParams(query)
    back.delete('view')
    back.set('board','1')
    root.innerHTML = collectionLayout({header:heading,content:textLink({label:'К доске гипотез',href:'#overview?'+back})+'<section id="view-hypotheses"></section>'})
    await window.ProductHypotheses.mount({force:true})
    return
  }
  const routeKey = JSON.stringify([snapshot.workspace, query.toString(), history.state?.overviewFilters])
  const revision = JSON.stringify([snapshot.graphStatus?.mtime,snapshot.researchRevision])
  const retained = lastBoard?.key === routeKey && root.querySelector('.overview-kanban')
  if (retained && !force && lastBoard.revision === revision && Date.now()-lastBoard.time < 6000) return
  if (!retained) {
    lastBoard=null
    root.onclick=null
    root.innerHTML = collectionLayout({header:heading,content:loadingState({label:'Загружаем роадмап и гипотезы…'})})
  }
  const [roadRead,mapRead] = await Promise.allSettled([request('/api/atlas-roadmap'),readMaps()])
  if (version!==generation || window.AtlasRouteState.read().kind!=='overview') return
  const signature = roadRead.status === 'fulfilled' && mapRead.status === 'fulfilled' ? JSON.stringify([roadRead.value,mapRead.value,snapshot.galaxy.product?.businessGoal]) : null
  if (retained && signature && lastBoard?.signature === signature) {
    lastBoard.time=Date.now()
    lastBoard.revision=revision
    return
  }
  lastBoard=signature ? {key:routeKey,revision,signature,time:Date.now()} : null
  const roadmap = roadRead.value || {outcomes:[],cards:[]}
  const goal = roadmap.goal || snapshot.galaxy.product?.businessGoal
  const cards = [...roadmap.cards,...(mapRead.value || []).flatMap(mapCards)]
  const reviews = new Map((roadmap.reviews || []).map(row=>[row.id,row]))
  for (const card of cards) {
    if (card.model && reviews.has(card.id)) Object.assign(card,reviews.get(card.id))
    if (card.outcome===undefined) card.outcome=roadmap.outcomes.find(row=>row.cards?.includes(card.id))?.id
  }
  const outcomeField = roadmap.outcomes.length ? field({name:'outcome',label:'Этап роадмапа',type:'select',
    optionsHtml:option('','Все этапы')+roadmap.outcomes.map(row=>option(row.id,row.title)).join('')}) : ''
  const controls = outcomeField + [
    ['period','Период или цель','Все периоды и цели'],['segment','Сегмент','Все сегменты']
  ].map(([name,label,all]) => field({name,label,type:'select',optionsHtml:option('',all)+
    [...new Set(cards.map(c=>c[name]).filter(Boolean))].map(v=>option(v,v)).join('')})).join('')+
    field({name:'search',type:'search',label:'Найти гипотезу',attributes:{placeholder:'По названию'}})
  root.innerHTML = collectionLayout({header:heading,content:
    renderRoadmapSection({roadmap,goal,error:roadRead.reason})+
    readingSection({id:'overview-board',title:'Гипотезы',actions:roadRead.reason?'':button({label:'Добавить гипотезу',variant:'primary',attributes:{'data-new-hypothesis':true}}),
      content:(mapRead.reason ? errorBlock(mapRead.reason) : '')+(mapRead.value?.some(m=>m.map) ? '<p>'+textLink({label:'Разобрать карту гипотез по цели',href:'#overview?view=map'})+'</p>' : '')+filterBar({label:'Фильтры доски гипотез',content:controls,collapsible:false})+'<div data-board-status class="os-secondary-text" role="status"></div>'+'<div class="overview-kanban"></div>'})})
  const board = root.querySelector('.overview-kanban')
  const filters = root.querySelector('#overview-board .os-filter-bar')
  const status = root.querySelector('[data-board-status]')
  const outcome = filters.querySelector('[name=outcome]')
  const fields = [...filters.querySelectorAll('select,input')]
  for (const field of fields) {
    const saved = history.state?.overviewFilters?.[field.name] ?? query.get(field.name)
    if (typeof saved==='string') field.value=saved
    if (field.tagName==='SELECT' && field.selectedIndex<0) field.selectedIndex=0
  }
  const mapLink=root.querySelector('a[href="#overview?view=map"]')
  function updateMapLink() {
    if (!mapLink) return
    const params=new URLSearchParams({view:'map'})
    for (const field of fields) if (field.value) params.set(field.name,field.value)
    mapLink.hash='overview?'+params
  }
  updateMapLink()
  const editor = (card, trigger) => {
    const item = card || {id:crypto.randomUUID(),outcome:outcome?.value||'',stage:'todo'}
    const form = (item.model ? '<p>'+esc(item.title)+'</p>' : field({label:'Что предполагаем?',name:'title',type:'textarea',value:item.title,required:true,attributes:{maxlength:400}})+
      field({label:'Как проверить?',name:'measure',type:'textarea',value:item.measure,required:true,attributes:{maxlength:3000}}))+
      field({label:'Этап роадмапа',name:'outcome',type:'select',optionsHtml:option('','Без привязки к этапу')+roadmap.outcomes.map(o=>option(o.id,o.title,o.id===item.outcome)).join('')})+
      field({label:'Статус',name:'stage',type:'select',optionsHtml:Object.entries(lanes).map(([id,label])=>option(id,label,item.stage===id)).join('')})+
      field({label:'Что показала проверка?',name:'result',type:'textarea',value:item.result,attributes:{maxlength:5000}})
    const href = sourceLink(item.source)
    const panel = evidencePanel({title:card?'Проверка гипотезы':'Новая гипотеза',trigger,content:
      (item.body?'<p>'+esc(item.body)+'</p>':'')+(href?'<p><a href="'+esc(href)+'">'+esc(item.sourceName || 'Материал проверки')+'</a></p>':'')+
      '<form class="overview-editor">'+form+'<p role="alert"></p>'+button({label:'Сохранить',variant:'primary',type:'submit'})+'</form>'})
    const f = panel.element.querySelector('form')
    const showResult = () => { f.elements.result.required = f.elements.stage.value==='result'; f.elements.result.closest('label').hidden=!f.elements.result.required&&!f.elements.result.value }
    showResult(); f.elements.stage.onchange=showResult
    f.onsubmit = async event => {
      event.preventDefault()
      const submit = f.querySelector('[type=submit]'); submit.disabled=true
      try {
        const updated = await request('/api/atlas-roadmap',{...Object.fromEntries(new FormData(f)),id:item.id,...(item.model?{origin:'graph'}:{}),previous:item.model ? item.revision??null : card ? card.revision||0 : null})
        generation++
        if (lastBoard) { lastBoard.signature=null; lastBoard.time=0 }
        if (card) Object.assign(card,updated)
        else cards.unshift(updated)
        panel.close(); paint(updated.id)
      } catch(error) { f.querySelector('[role=alert]').textContent=error.message }
      finally { submit.disabled=false }
    }
  }
  function paint(savedId) {
    const period=filters.querySelector('[name=period]').value,segment=filters.querySelector('[name=segment]').value
    const search=filters.querySelector('[name=search]').value.trim().toLocaleLowerCase()
    const selected=outcome?.value
    const rows=cards.filter(c=>(!selected||c.outcome===selected)&&
      (!period||c.period===period)&&(!segment||c.segment===segment)&&c.title.toLocaleLowerCase().includes(search))
    const filtered=Boolean(selected||period||segment||search)
    const result=filtered ? (rows.length?'Гипотез в выборке: '+rows.length:'По выбранным условиям гипотез нет.') : ''
    status.textContent=(savedId&&!rows.some(c=>c.id===savedId)?'Гипотеза сохранена. Текущие фильтры её скрывают. ':'')+result
    board.hidden=filtered&&!rows.length
    board.innerHTML=Object.entries(lanes).map(([id,label])=>{
      const lane=rows.filter(c=>c.stage===id)
      return '<section class="overview-lane"><h3>'+esc(label)+' <small>'+lane.length+'</small></h3>'+lane.map(c=>
        '<button class="overview-card" type="button" data-card="'+cards.indexOf(c)+'"><strong>'+esc(c.title)+'</strong><span>'+
        esc([c.trackLabel,c.type,c.period,c.segment].filter(Boolean).join(' · '))+'</span></button>').join('')+(!lane.length?'<p>Пока нет карточек.</p>':'')+'</section>'
    }).join('')
  }
  function focusBoard() {
    const h=root.querySelector('#overview-board-heading');h.tabIndex=-1;h.focus({preventScroll:true});h.scrollIntoView({block:'start'})
  }
  filters.oninput=()=>{
    updateMapLink()
    window.AtlasRouteState.remember({overviewFilters:Object.fromEntries(fields.map(field=>[field.name,field.value]))})
    paint()
  }
  root.onclick=event=>{
    const b=event.target.closest('button');if(!b)return
    if(b.hasAttribute('data-overview-retry'))return mountOverview(query,{force:true})
    if(b.hasAttribute('data-download-roadmap'))return downloadRoadmap(roadmap)
    if(b.hasAttribute('data-new-hypothesis'))return editor(null,b)
    if(b.hasAttribute('data-card')){
      const card=cards[Number(b.dataset.card)]
      if(card.model){
        const panel=openHypothesis(card.id,b,card.model)
        if(panel && !roadRead.reason){
          const footer=document.createElement('div')
          footer.innerHTML=button({label:'Изменить статус на доске',variant:'primary'})
          footer.onclick=async()=>{panel.close({restoreFocus:false});await window.AtlasRouteState.overlays.whenSettled();editor(card,b)}
          panel.element.querySelector('.os-evidence-content').append(footer)
        }
      }
      else editor(card,b)
    }
  }
  paint()
  const linkedIndex = cards.findIndex(card => card.id === query.get('card'))
  const linkedCard = linkedIndex < 0 ? null : root.querySelector('[data-card="'+linkedIndex+'"]')
  if(linkedCard && !retained) linkedCard.click()
  else if(query.get('board'))requestAnimationFrame(()=>requestAnimationFrame(()=>{if(root.isConnected&&!root.hidden)focusBoard()}))
}
