import { signalNavigation } from './assets/signal-navigation.js'
import {badge, button, disclosure, emptyState, escapeHTML as e, field, filterLink,
  collectionLayout, detailLayout, notice, pageHeader, paperSurface, readingSection,
  summaryCard, textLink} from './ui-components.js'

const root = '#behavior'
const dayFormat = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const longDayFormat = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'})
const shortFormat = new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'})
const percent = new Intl.NumberFormat('ru-RU',{style:'percent',maximumFractionDigits:1})
const number = new Intl.NumberFormat('ru-RU')
const day = iso => new Date(iso+'T00:00:00Z')
const range = week => shortFormat.formatRange(day(week.start),day(week.end))
const fullRange = week => dayFormat.formatRange(day(week.start),day(week.end))
const link = (label,href) => textLink({label,href})
const back = (label,href) => link('← '+label,href)
const report = (label,path) => link(label,'/report?path='+encodeURIComponent(path))
const weekQuery = key => key ? '?week='+encodeURIComponent(key) : ''
const paragraph = value => value ? '<p>'+e(value)+'</p>' : ''
const validCount = value => Number.isSafeInteger(value) && value>=0
const countText = value => validCount(value) ? number.format(value) : 'Нет данных'
const plural = (value,forms) => {const n=Math.abs(value)%100,d=n%10;return forms[n>10&&n<20?2:d===1?0:d>=2&&d<=4?1:2]}
const people = value => plural(value,['человек','человека','человек'])
const conversations = value => plural(value,['разговор','разговора','разговоров'])
const fragments = value => plural(value,['фрагмент','фрагмента','фрагментов'])
const responses = value => plural(value,['ответ','ответа','ответов'])
const weekFromEnd = end => ({start:new Date(Date.parse(end)-6*86400000).toISOString().slice(0,10),end})
const sessions = value => plural(value,['сессия','сессии','сессий'])
const NO_MARK='В этом разговоре отдельная реплика для разбора пока не выделена.'
const NO_COMPLETION='Исход завершения не записан.'
const hrefFor = (question,week,episode) => root+(question?'/'+encodeURIComponent(question):'')+
  (episode?'/'+encodeURIComponent(episode):'')+weekQuery(week)
function workbenchUrl(question,week,{issue='',session='',at=null}={}) {
  const search=new URLSearchParams({week})
  if(issue)search.set('issue',issue)
  if(session)search.set('session',session)
  if(session&&Number.isSafeInteger(Number(at))&&Number(at)>0)search.set('at',String(Number(at)))
  return root+'/'+encodeURIComponent(question)+'?'+search
}
function rate(q,week) {
  const base=week?.counts[q.base], outcome=week?.counts[q.outcome]
  return base>0 && validCount(outcome) && outcome<=base ? percent.format(outcome/base) : 'Нет данных'
}
function comparableRate(q,week) {
  const base=week?.counts[q.base], outcome=week?.counts[q.outcome]
  return base>0 && validCount(outcome) && outcome<=base ? percent.format(outcome/base) : ''
}
function periods(model) {
  return model.previous ? fullRange(model.current)+', сравнение с '+range(model.previous)
    : fullRange(model.current)+'. Предыдущей недели для сравнения нет'
}
function archive(model,question) {
  if(model.weeks.length<2)return ''
  return disclosure({title:'Другие недели',className:'bh-archive',content:'<ul class="bh-weeks">'+model.weeks.filter(key=>key!==model.current.end).map(key=>
    '<li>'+link('Неделя по '+dayFormat.format(day(key)),hrefFor(question,key===model.weeks[0]?'':key))+'</li>').join('')+'</ul>'})
}
export function questionRow(question,current,previous,selected) {
  const beforeRate=previous ? comparableRate(question,previous) : ''
  const before=previous ? '<small class="os-secondary-text">'+(beforeRate?'Было '+beforeRate:'Сравнения нет')+'</small>' : ''
  return '<a class="os-selection-item bh-question" href="'+e(hrefFor(question.id,selected))+'"><span><strong>'+e(question.title)+
    '</strong><small class="os-secondary-text">'+e(question.metric)+'</small></span><span class="bh-rate"><b>'+e(rate(question,current))+'</b>'+before+
    '</span><span class="bh-arrow" aria-hidden="true">→</span></a>'
}
function sessionUrl(q,week,{id,issue,at}={}) {
  const search=new URLSearchParams({week})
  if(issue)search.set('issue',issue)
  if(at)search.set('at',at)
  return root+'/'+encodeURIComponent(q)+'/sessions'+(id?'/'+encodeURIComponent(id):'')+'?'+search
}
function evidenceLink(ref,set,q,week,label) {
  const item=set?.items.find(item=>item.id===ref?.id)
  return item ? link(label||'Читать диалог «'+item.title+'»',sessionUrl(q,week,ref)) : ''
}
function sessionRefs(ep,set,q,week) {
  const links=(ep.sessionRefs||[]).map(ref=>evidenceLink(ref,set,q,week)).join('')
  return links ? '<div class="bh-examples">'+links+'</div>' : ''
}
export function sessionList(q,model,set,issue) {
  const week=model.current.end
  const choice=set.issues.find(i=>i.id===issue)
  if(issue&&!choice)return unavailable('Подборка не найдена','Откройте список историй за неделю.')
  const filters=[filterLink({label:'Все истории · '+set.items.length,href:sessionUrl(q.id,week),active:!issue}),
    ...set.issues.map(i=>filterLink({label:i.title+' · '+set.items.filter(s=>s.marks.some(m=>m.issue===i.id)).length,
      href:sessionUrl(q.id,week,{issue:i.id}),active:i.id===issue}))]
  const rows=set.items.filter(s=>!issue||s.marks.some(m=>m.issue===issue))
  function row(s) {
    const mark=s.marks.find(m=>m.issue===issue)
    const href=sessionUrl(q.id,week,{id:s.id,issue,at:issue?mark?.start:null})
    const meta=shortFormat.format(day(s.day))+(validCount(s.turns)?' · '+s.turns+' '+responses(s.turns)+' ученика':'')
    const note=mark?paragraph(mark.note||'Для этого наблюдения текст не записан.')
      :(s.marks.length?'':'<p class="os-secondary-text">'+e(NO_MARK)+'</p>')
    const done=s.completion||NO_COMPLETION
    const outcome=mark?'<small class="os-secondary-text">'+e(done)+'</small>':paragraph(done)
    return '<li>'+link(s.title,href)+'<small class="os-secondary-text">'+e(meta)+'</small>'+note+outcome+'</li>'
  }
  const list=(items,label)=>'<ul class="bh-case-list" aria-label="'+e(label)+'">'+items.map(row).join('')+'</ul>'
  const group=(title,items)=>readingSection({title:title+' ('+items.length+')',content:items.length?list(items,title):''})
  const continued=s=>Boolean(s.marks.find(m=>m.issue===issue)?.next)
  const nav='<nav class="bh-filters" aria-label="Наблюдение">'+filters.join('')+'</nav>'
  const head=readingSection({title:fullRange(model.current),intro:set.scope,content:nav+(issue?'':list(rows,'Все истории недели'))})
  const lists=issue ? group('Ученик ответил ещё раз в том же задании',rows.filter(continued))+
    group('Следующего ответа в задании нет',rows.filter(s=>!continued(s))) : ''
  const otherWeeks=model.weeks.filter(w=>w!==week).map(w=>
    link('Разбор за неделю '+fullRange(weekFromEnd(w)),hrefFor(q.id,w))).join('')
  return detailLayout({nav:signalNavigation('behavior'),header:pageHeader({title:set.title||'Истории пользователей',back:back(q.title,hrefFor(q.id,week)),backTight:true}),
    content:head+lists+'<footer class="bh-sources">'+otherWeeks+sourceMethod(q,model,{scope:false})+'</footer>'})
}

const sessionTime=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
function messageMarkup(m,n,mark,firstTask,boundary) {
  const hit=mark&&n>=mark.start&&n<=mark.end,next=n===mark?.next
  const role=m.kind==='event'?'Событие звонка':m.kind==='bridge'?'Сообщение после звонка':m.participant==='user'?'Ученик':'Спики'
  const state=n===mark?.start?'Выделенный фрагмент':next?'Следующий ответ ученика':boundary?'Контекст фрагмента':''
  const text=m.kind==='event'&&m.text==='Voice call'?'Голосовой звонок':m.text||'Текст не записан.'
  return '<div class="bh-bubble"'+(hit?' data-highlight':next?' data-next':'')+'><header><strong>'+e(role)+'</strong><small class="os-secondary-text">'+e(sessionTime.format(m.at))+
    (m.kind==='voice'?' · Расшифровка':'')+'</small></header>'+(state?'<b class="bh-annotation">'+e(state)+'</b>':'')+
    '<p>'+e(text)+'</p></div>'
}
export function conversationTimeline(messages,mark,firstTask) {
  const focus=mark?.start||firstTask||1
  const rows=messages.map((m,i)=>{
    const n=i+1,prev=messages[i-1]
    const boundary=!prev||m.task!==prev.task||m.session!==prev.session
    const context=boundary?'<div class="bh-context">'+e(m.task?'Первое задание':'Другие сообщения в этой сессии')+' · Сессия '+e(m.session)+'</div>':''
    return '<li data-line="'+n+'"'+(n===focus?' data-start':'')+'>'+context+messageMarkup(m,n,mark,firstTask,false)+'</li>'
  }).join('')
  return '<ol class="bh-transcript" aria-label="Переписка по времени" tabindex="0">'+rows+'</ol>'
}
function conversationExcerpt(messages,mark) {
  const first=Math.max(1,mark.start),last=Math.min(messages.length,Math.max(mark.end,mark.next||mark.end))
  return '<ol class="bh-excerpt" aria-label="Отмеченный фрагмент и ближайший исход">'+messages.slice(first-1,last).map((m,i)=>{
    const n=first+i
    return '<li data-line="'+n+'">'+messageMarkup(m,n,mark,null,false)+'</li>'
  }).join('')+'</ol>'
}
export function activateConversation(main) {
  const pane=main.querySelector('.bh-transcript')
  if(pane){
    const move=(el,keyboard=false)=>{
      if(!el)return
      pane.scrollTop+=el.getBoundingClientRect().top-pane.getBoundingClientRect().top-8
      if(keyboard){pane.focus({preventScroll:true});pane.scrollIntoView({block:'nearest'})}
    }
    move(pane.querySelector('[data-start]'))
    main.querySelectorAll('[data-jump-line]').forEach(b=>b.addEventListener('click',()=>move(pane.querySelector('[data-line="'+Number(b.dataset.jumpLine)+'"]'),true)))
  }
  main.querySelector('[data-behavior-week]')?.addEventListener('change',event=>{
    const route=event.target.value
    if(window.AtlasNavigation)window.AtlasNavigation.navigate(route.replace(/^#/,''))
    else location.hash=route
  })
  for(const toggle of main.querySelectorAll('[data-behavior-choices]')){
    const list=main.querySelector('#'+toggle.getAttribute('aria-controls'))
    toggle.addEventListener('click',()=>{
      toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'))
    })
    function closeChoices(){
      toggle.setAttribute('aria-expanded','false')
      toggle.focus({preventScroll:true})
      toggle.scrollIntoView({block:'nearest',inline:'nearest'})
    }
    list.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&toggle.offsetWidth){event.preventDefault();closeChoices()}
    })
    list.addEventListener('click',event=>{
      const link=event.target.closest('a[href]')
      if(link?.hash===location.hash&&toggle.offsetWidth&&!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.shiftKey)closeChoices()
    })
  }
  const arrowNavigation=(event,selector)=>{
    if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(event.key))return
    const items=[...main.querySelectorAll(selector)],index=items.indexOf(event.currentTarget)
    if(index<0)return
    event.preventDefault()
    const direction=['ArrowDown','ArrowRight'].includes(event.key)?1:-1
    items[(index+direction+items.length)%items.length]?.focus()
  }
  main.querySelectorAll('.bh-observation').forEach(el=>el.addEventListener('keydown',event=>arrowNavigation(event,'.bh-observation')))
  main.querySelectorAll('.bh-case').forEach(el=>el.addEventListener('keydown',event=>arrowNavigation(event,'.bh-case')))
}
async function loadSession(q,week,item) {
  const res=await fetch('/api/behavior-session?'+new URLSearchParams({week,question:q,session:item.id}),{cache:'no-store'})
  if(!res.ok)throw Error('История недоступна')
  const data=await res.json()
  if(data.id!==item.id||!Array.isArray(data.messages)||data.messages.length!==item.total)throw Error('История не совпадает с разбором')
  return data.messages
}
export async function sessionPage(q,model,set,item,issue,at,load=loadSession) {
  const week=model.current.end
  const mark=item.marks.find(m=>(!issue||m.issue===issue) && (!at||m.start===Number(at)))
  if((issue||at)&&!mark)return unavailable('Отметка не найдена','Откройте подборку за эту неделю.')
  const returnUrl=mark?workbenchUrl(q.id,week,{issue:mark.issue,session:item.id,at:mark.start}):sessionUrl(q.id,week)
  const sessionDay=item.day?longDayFormat.format(day(item.day)):''
  const context='<p class="os-secondary-text">Разбор за неделю '+e(fullRange(model.current))+(sessionDay?' · переписка '+e(sessionDay):'')+'</p>'
  const header=pageHeader({title:item.title,back:back(mark?'К разбору наблюдения':'К списку историй',returnUrl),backTight:true,context})
  let messages,failed=false
  try {messages=await load(q.id,week,item)} catch {failed=true}
  const others=item.marks.filter(m=>m!==mark).map(m=>{
    const label=set.issues.find(i=>i.id===m.issue)?.title
    return label ? link(label,sessionUrl(q.id,week,{id:item.id,issue:m.issue,at:m.start})) : ''
  })
  const observed=mark ? readingSection({title:set.issues.find(i=>i.id===mark.issue)?.title,intro:mark.note,
    content:'<p><strong>Следующий ответ. </strong>'+e(mark.outcome||'Исход следующего ответа не записан.')+'</p>'+
      '<p><strong>Завершение задания. </strong>'+e(item.completion||'Исход завершения не записан.')+'</p>'+
      '<p>'+link('Все истории этой подборки',sessionUrl(q.id,week,{issue}))+'</p>'}) : paragraph(item.completion||'Исход завершения не записан.')
  const jump=(label,n)=>button({label,variant:'quiet',attributes:{'data-jump-line':String(n)}})
  const controls=jump('К началу',1)+jump(mark?'К выделенному фрагменту':'К началу задания',mark?.start||item.firstTask)+(mark?.next?jump('К следующему ответу ученика',mark.next):'')
  const transcript=failed
    ? notice({kind:'error',message:'Не удалось загрузить переписку. Разбор и остальные данные сохранены.',actions:button({label:'Повторить',variant:'primary',attributes:{'data-route-retry':''}})})
    : '<div class="bh-jumps">'+controls+'</div>'+conversationTimeline(messages,mark,item.firstTask)
  return detailLayout({nav:signalNavigation('behavior'),header,content:observed+readingSection({title:'Полная история',
    intro:(set.transcriptIntro?set.transcriptIntro+' ':'')+'Записей: '+item.total+'. Сессий: '+item.sessionCount+'.',
    content:transcript})+
    (others.length?readingSection({title:'Ещё в этом задании',content:others.join('')}):'')+
    '<footer class="bh-sources">'+sourceMethod(q,model,{scope:false})+'</footer>'})
}

function screenLink(screen) {
  if(!screen)return ''
  const url='#product-jobs/'+encodeURIComponent(screen.job)+'/'+encodeURIComponent(screen.id)
  return link('Открыть в «Работах продукта» · '+screen.label,url)
}
function sourceMethod(q,model,{scope=true}={}) {
  const review=model.review[q.id]||{}
  const links=[report('Происхождение чисел','reports/user-behavior/'+model.current.end+'/report.md')]
  if(review.analysisSource)links.push(report(review.analysisLabel||'Метод разбора сессий',review.analysisSource))
  if(review.source)links.push(report('Исходный разбор',review.source))
  return disclosure({title:'Источники и методика',className:'bh-method',
    content:(scope&&review.sessionSet?.scope?paragraph(review.sessionSet.scope):'')+'<div class="bh-source-links">'+links.join('')+'</div>'})
}
function sourceLine(q,model) {
  const review=model.review[q.id]||{}
  const all=review.sessionSet?link('Все истории недели ('+review.sessionSet.items.length+')',sessionUrl(q.id,model.current.end)):''
  return '<footer class="bh-sources">'+all+sourceMethod(q,model)+'</footer>'
}
export function behaviorNextAction(step,proof='') {
  if(!step)return ''
  const result=step.measure ? '<p><strong>Что измерить. </strong>'+e(step.measure)+'</p>' : ''
  return readingSection({title:'Что сделать первым',content:paperSurface({className:'bh-action',
    content:'<h3>'+e(step.title)+'</h3>'+paragraph(step.action)+paragraph(step.decision)+result+proof+screenLink(step.screen)})})
}
function dropAt(q,week,index) {
  if(!week||!Array.isArray(q.funnel)||index<0||index>=q.funnel.length-1)return
  const values=q.funnel.map(key=>week.counts[key])
  if(values.some((n,i)=>!validCount(n)||(i&&n>values[i-1])))return
  return {i:index,count:values[index]-values[index+1],from:values[index],label:q.steps[q.funnel[index]],next:q.steps[q.funnel[index+1]]}
}
function largestDrop(q,week) {
  if(!week||!Array.isArray(q.funnel)||q.funnel.length<2)return
  const drops=q.funnel.slice(0,-1).map((_,i)=>dropAt(q,week,i))
  if(drops.some(drop=>!drop))return
  const max=Math.max(...drops.map(drop=>drop.count)),i=drops.findIndex(drop=>drop.count===max)
  if(!max||drops.filter(drop=>drop.count===max).length!==1)return
  return drops[i]
}
function comparisonValue(value) {
  if(!value||!validCount(value.count)||!validCount(value.from)||value.from<=0)return 'Неделей раньше: нет данных'
  return 'Неделей раньше: '+countText(value.count)+' из '+countText(value.from)+' ('+percent.format(value.count/value.from)+')'
}
function leadMetric(q,model) {
  const drop=largestDrop(q,model.current)
  if(drop){
    const before=dropAt(q,model.previous,drop.i)
    return {label:'Главная потеря',count:drop.count,base:drop.from,title:'Между шагами «'+drop.label+'» и «'+drop.next+'»',comparison:comparisonValue(before)}
  }
  const base=model.current.counts[q.base],outcome=model.current.counts[q.outcome]
  const previous=model.previous?{count:model.previous.counts[q.outcome],from:model.previous.counts[q.base]}:null
  return {label:'Результат недели',count:outcome,base,title:q.metric,comparison:comparisonValue(previous)}
}
function funnel(q,model) {
  const nested=Array.isArray(q.funnel)&&q.funnel.length>1
  const keys=nested?q.funnel:Object.keys(q.steps)
  const base=model.current.counts[q.base]
  return '<div class="bh-funnel" aria-label="Число людей по шагам">'+keys.map(key=>{
    const value=model.current.counts[key],before=model.previous?.counts[key]
    const track=nested&&validCount(value)&&validCount(base)&&base>0?'<progress max="'+base+'" value="'+value+'" aria-label="'+e(q.steps[key]+': '+value+' из '+base)+'"></progress>':''
    return '<div class="bh-funnel-row"><div class="bh-funnel-label"><strong>'+e(q.steps[key])+'</strong><small class="os-secondary-text">'+
      (model.previous?e(range(model.previous))+': '+e(countText(before)):'Предыдущей недели для сравнения нет')+'</small></div><div class="bh-funnel-track">'+track+
      '</div><div class="bh-funnel-value"><strong>'+e(countText(value))+'</strong><small class="os-secondary-text">'+e(validCount(value)?people(value):'')+'</small></div></div>'
  }).join('')+'</div>'
}
function analytics(q,model,review) {
  const lead=leadMetric(q,model),ratio=validCount(lead.count)&&lead.base>0?percent.format(lead.count/lead.base):'Доля неизвестна'
  const metric=paperSurface({className:'bh-lead-metric',content:'<span class="bh-eyebrow">'+e(lead.label)+'</span><div class="bh-lead-number"><strong>'+
    e(countText(lead.count))+'</strong><span>из '+e(countText(lead.base))+'</span></div><p>'+e(lead.title)+'</p><small>'+e(ratio)+' · '+e(lead.comparison)+'</small>'})
  return '<div class="bh-analytics-container"><section class="os-content-surface bh-analytics" aria-label="Период, основная потеря и шаги">'+metric+funnel(q,model)+'</section></div>'+
    (review.context?'<p class="bh-scope-note">'+e(review.context)+'</p>':'')
}
function observationsFor(review) {
  const patterns=review.patterns||[],set=review.sessionSet
  const observations=patterns.map((pattern,index)=>({id:pattern.sessionIssue||'pattern-'+(index+1),pattern,index,
    title:set?.issues.find(issue=>issue.id===pattern.sessionIssue)?.title||pattern.title}))
  const known=new Set(observations.map(item=>item.id))
  const comparisons=new Set(patterns.map(pattern=>pattern.comparisonRef?.issue).filter(Boolean))
  for(const issue of set?.issues||[]){
    if(known.has(issue.id)||comparisons.has(issue.id)||issue.title.startsWith('Для сравнения:'))continue
    observations.push({id:issue.id,pattern:{title:issue.title,sessionIssue:issue.id},index:observations.length,title:issue.title})
  }
  return observations
}
function casesFor(observation,set) {
  if(!observation?.pattern.sessionIssue||!set)return []
  return set.items.flatMap(item=>item.marks.filter(mark=>mark.issue===observation.pattern.sessionIssue).map(mark=>({item,mark,key:item.id+':'+mark.start})))
}
function reviewedIssue(observation,set) {
  return Boolean(set?.issues.some(issue=>issue.id===observation.pattern.sessionIssue))
}
function observationStat(observation,cases,set) {
  if(!observation.pattern.sessionIssue)return {count:'Только числа',note:'Без отмеченных разговоров'}
  if(!reviewedIssue(observation,set))return {count:'Нет данных',note:'Частота неизвестна'}
  const unique=new Set(cases.map(entry=>entry.item.id)).size,continued=cases.filter(entry=>entry.mark.next).length
  const denominator=set?.items.length
  return {count:unique+(validCount(denominator)?' из '+denominator:' '+conversations(unique)),
    note:(cases.length!==unique?cases.length+' '+fragments(cases.length)+' · ':'')+continued+' с продолжением'}
}
function choiceHeader(content,label,listId,canChoose) {
  const action=canChoose?button({label,variant:'secondary',attributes:{id:listId+'-toggle','data-behavior-choices':'','aria-expanded':'false','aria-controls':listId}}):''
  return '<div class="bh-choice-header">'+content+action+'</div>'
}
function renderObservations(observations,active,week,q,casesById,set,selectedEntry,explicitSession) {
  const activeStat=observationStat(active,casesById.get(active.id)||[],set)
  const selection='<div class="bh-choice-body"><p class="bh-choice-label os-secondary-text">Наблюдение</p><p class="bh-choice-title">'+e(active.title)+
    '</p><p class="bh-choice-stat"><b>'+e(activeStat.count)+'</b> <span class="os-secondary-text">'+e(activeStat.note)+'</span></p></div>'
  const compact=choiceHeader(selection,'Сменить наблюдение','bh-observation-list',observations.length>1)
  const rows=observations.map(observation=>{const stat=observationStat(observation,casesById.get(observation.id)||[],set),selected=observation.id===active.id
      const keep=selected&&explicitSession&&selectedEntry?{session:selectedEntry.item.id,at:selectedEntry.mark.start}:{}
      return '<a class="os-selection-item bh-observation" href="'+e(workbenchUrl(q,week,{issue:observation.id,...keep}))+'"'+(selected?' aria-current="page"':'')+'><span class="bh-selection-title"><strong>'+e(observation.title)+'</strong><span class="bh-row-arrow" aria-hidden="true">›</span></span><span class="bh-observation-meta"><b>'+e(stat.count)+'</b><span class="os-secondary-text">'+e(stat.note)+'</span></span></a>'
    }).join('')
  return '<nav class="bh-observations" aria-label="Наблюдения">'+compact+'<div id="bh-observation-list"><div class="bh-column-head"><h2>Наблюдения</h2><p class="os-secondary-text">Признаки могут совпадать.</p></div>'+rows+'</div></nav>'
}
function renderCases(observation,cases,selected,current,q,set) {
  const week=current.end,unique=new Set(cases.map(entry=>entry.item.id)).size
  const measured=reviewedIssue(observation,set)
  const title=measured?unique+' '+conversations(unique):'Переписки не размечены'
  const body=cases.length?'<div class="bh-case-list">'+cases.map(entry=>{
    const current=selected?.key===entry.key,{item,mark}=entry
    return '<a class="os-selection-item bh-case" href="'+e(workbenchUrl(q,week,{issue:observation.id,session:item.id,at:mark.start}))+'"'+(current?' aria-current="page"':'')+'><span class="bh-selection-title"><strong>'+e(item.title)+'</strong><span class="bh-row-arrow" aria-hidden="true">›</span></span><span class="os-secondary-text">'+e(longDayFormat.format(day(item.day)))+' · '+e(item.turns)+' '+e(responses(item.turns))+' ученика</span><span class="bh-case-outcome"'+(mark.next?' data-continued':'')+'>'+e(mark.next?'Есть следующий ответ':'Следующего ответа нет')+'</span></a>'
  }).join('')+'</div>':'<div class="bh-case-empty"><strong>'+e(measured?'0 в размеченной выборке':'Здесь нет размеченных переписок')+'</strong><p>'+e(measured?'В проверенной выборке этой недели нет таких примеров.':'Для этого наблюдения за неделю нет выборки разговоров.')+'</p></div>'
  const compact=cases.length?choiceHeader('<div class="bh-choice-body"><p class="bh-choice-title">'+e(title)+'</p></div>','Выбрать разговор','bh-conversation-list',cases.length>1):''
  return '<section class="bh-cases" aria-label="Истории выбранного наблюдения">'+compact+'<div id="bh-conversation-list"><div class="bh-column-head"><h2>'+e(title)+'</h2><p class="os-secondary-text">'+e(fullRange(current))+'</p></div>'+body+'</div></section>'
}
function relatedEpisodes(observation,review,q,week) {
  const episodes=(observation.pattern.episodeIds||[]).map(id=>review.episodes?.find(ep=>ep.id===id)).filter(Boolean)
  const links=episodes.map(ep=>link(ep.linkLabel||ep.title,hrefFor(q,week,ep.id)))
  if(observation.pattern.otherWeek)links.push(link(observation.pattern.otherWeek.label,workbenchUrl(q,observation.pattern.otherWeek.week,{issue:observation.id})))
  if(observation.pattern.comparisonRef)links.push(evidenceLink(observation.pattern.comparisonRef,review.sessionSet,q,week,'Сравнить с завершённым заданием'))
  if(observation.pattern.screen)links.push(screenLink(observation.pattern.screen))
  return links.length?'<div class="bh-related">'+links.join('')+'</div>':''
}
function reasoning(observation,review,q,week,includeEvidence=true) {
  const pattern=observation.pattern,hasReview=(review.patterns||[]).includes(pattern)
  const check=pattern.check||(hasReview?review.nextStep?.action||q.investigation:'')
  const measure=pattern.measure||(hasReview&&!pattern.check?review.nextStep?.measure:'')
  const evidence=includeEvidence?'<section><h3>Наблюдение</h3><p>'+e(pattern.evidence||'Для этой отметки отдельное наблюдение в текущей неделе не записано. Доступны сами разговоры.')+'</p></section>':''
  const content='<div class="bh-reasoning-content">'+evidence+'<section><h3>Возможная причина · гипотеза</h3><p>'+e(pattern.hypothesis||'Гипотеза для этой отметки не записана.')+'</p></section><section><h3>Что проверить</h3><p>'+e(check||'Отдельная проверка для этой отметки не записана.')+'</p>'+(measure?'<p><strong>Что измерить. </strong>'+e(measure)+'</p>':'')+'</section>'+relatedEpisodes(observation,review,q,week)+'</div>'
  return disclosure({title:'Гипотеза и способ проверки',className:'bh-reasoning',content})
}
function numericDetail(observation,review,q,week) {
  const pattern=observation.pattern
  return '<article class="bh-detail bh-numeric-detail" aria-label="Вывод по числам"><header class="bh-detail-head"><span class="bh-eyebrow">Вывод по числам</span><h2 tabindex="-1">'+e(pattern.title)+'</h2></header><div class="bh-numeric-conclusion"><p>'+e(pattern.evidence||'Числовой вывод для этого наблюдения не записан.')+'</p></div>'+reasoning(observation,review,q,week,false)+'</article>'
}
function emptyDetail(observation,review,q,week) {
  const marked=reviewedIssue(observation,review.sessionSet)
  const title=observation.pattern.sessionIssue?'Нет выделенного разговора':'Для этого наблюдения нет переписки'
  const description=marked?'В размеченной выборке этой недели ноль примеров. Это не означает ноль среди всех пользователей.':observation.pattern.sessionIssue?'С этим наблюдением пока не связана размеченная выборка разговоров. Неизвестное не заменяем нулём.':'Здесь можно проверить аналитические числа и гипотезу, но нельзя приписать остановку конкретной реплике.'
  return '<section class="bh-detail" aria-label="Разбор наблюдения"><div class="bh-detail-empty"><h2>'+e(title)+'</h2><p>'+e(description)+'</p></div>'+reasoning(observation,review,q,week)+'</section>'
}
function selectedDetail(observation,entry,messages,error,review,q,week) {
  const {item,mark}=entry
  const meta=longDayFormat.format(day(item.day))+' · '+item.turns+' '+responses(item.turns)+' ученика · '+(validCount(item.sessionCount)?item.sessionCount+' '+sessions(item.sessionCount):'число сессий неизвестно')
  const transcript=error?notice({kind:'error',message:'Не удалось загрузить дословный фрагмент. Разбор и остальные данные сохранены.',actions:button({label:'Повторить',variant:'primary',attributes:{'data-route-retry':''}})}):conversationExcerpt(messages,mark)
  const history=sessionUrl(q,week,{id:item.id,issue:observation.pattern.sessionIssue,at:mark.start})
  return '<article class="bh-detail" aria-label="Выбранный разговор"><header class="bh-detail-head"><div class="bh-detail-heading"><div><span class="bh-eyebrow">Выбранный разговор · '+e(longDayFormat.format(day(item.day)))+'</span><h2 tabindex="-1">'+e(item.title)+'</h2><p class="os-secondary-text">'+e(meta)+'</p></div>'+badge({label:'Факт · переписка'})+'</div><p class="bh-mark-note">'+e(mark.note)+'</p></header><div class="bh-excerpt-wrap">'+transcript+'</div><div class="bh-outcomes"><div><h3>Следующий ответ</h3><p>'+e(mark.outcome||'Исход следующего ответа не записан.')+'</p></div><div><h3>Завершение задания</h3><p>'+e(item.completion||'Исход завершения не записан.')+'</p></div></div><div class="bh-detail-actions">'+button({label:'Полная история · к реплике →',variant:'primary',href:history})+'</div>'+reasoning(observation,review,q,week)+'</article>'
}
function legacyEpisodes(review,q,week) {
  if(review.patterns?.length||!review.episodes?.length)return ''
  return readingSection({title:'Примеры из сессий',intro:review.context,content:review.episodes.map(ep=>summaryCard({title:ep.title,href:hrefFor(q,week,ep.id),meta:e(ep.caption)})).join('')})
}
async function detail(q,model,selected,params) {
  const review=model.review[q.id]||{},week=model.current.end,observations=observationsFor(review)
  const requestedIssue=params.get('issue')||params.get('observation')||''
  const matched=observations.find(item=>item.id===requestedIssue)
  const observation=matched||observations[0]
  if(params.has('session')&&requestedIssue&&!matched)return unavailable('Разговор не найден','В выбранной неделе не сохранилось такого наблюдения.')
  const missing=requestedIssue&&!matched?notice({kind:'info',message:'За эту неделю выбранное наблюдение не сохранили.'}):''
  const header=pageHeader({title:q.title,className:'bh-page-header',back:back('Мои вопросы',root+weekQuery(selected)),backTight:true,context:'<p class="os-secondary-text">'+e(q.scope)+'</p>',actions:'<div class="bh-period">'+field({label:'Период разбора',name:'week',type:'select',optionsHtml:model.weeks.map(key=>'<option value="'+e(workbenchUrl(q.id,key,{issue:observation?.pattern.sessionIssue}))+'"'+(key===week?' selected':'')+'>'+e(fullRange(weekFromEnd(key)))+'</option>').join(''),attributes:{'data-behavior-week':''}})+'<span class="os-secondary-text">'+e(model.previous?'Сравнение с '+range(model.previous):'Без сравнения с предыдущей неделей')+'</span></div>'})
  const measurements=analytics(q,model,review)
  if(!observations.length){
    const pending=review.episodes?.length?'':readingSection({title:'Что ещё выяснить',intro:'За эту неделю сохранены числа. Разбора отдельных сессий пока нет.',content:paragraph(q.investigation)})
    const next=behaviorNextAction(review.nextStep)
    return detailLayout({nav:signalNavigation('behavior'),header,content:measurements+missing+next+legacyEpisodes(review,q.id,week)+pending+sourceLine(q,model)})
  }
  const set=review.sessionSet,casesById=new Map(observations.map(item=>[item.id,casesFor(item,set)]))
  const cases=casesById.get(observation.id)||[]
  const session=params.get('session')||'',at=params.get('at')
  const suggested=review.nextStep?.sessionRef
  const preferred=suggested?.issue===observation.id&&cases.find(c=>c.item.id===suggested.id&&(!suggested.at||c.mark.start===suggested.at))
  const entry=session?cases.find(c=>c.item.id===session&&(!at||c.mark.start===Number(at))):preferred||cases[0]
  if(session&&!entry)return unavailable('Разговор не найден','В выбранной неделе этот разговор не относится к выбранному наблюдению.')
  let messages,error=''
  if(entry){try{messages=await loadSession(q.id,week,entry.item)}catch{error='Не удалось загрузить историю'}}
  const numeric=!observation.pattern.sessionIssue,singleNumeric=numeric&&observations.length===1
  const observationList=singleNumeric?'':renderObservations(observations,observation,week,q.id,casesById,set,entry,Boolean(session))
  const caseList=numeric?'':renderCases(observation,cases,entry,model.current,q.id,set)
  const detailContent=numeric?numericDetail(observation,review,q.id,week):entry?selectedDetail(observation,entry,messages,error,review,q.id,week):emptyDetail(observation,review,q.id,week)
  const step=numeric?'numeric':!matched?'observations':session||!cases.length?'conversation':'cases'
  const workbench='<div class="bh-workbench-container"><section class="os-content-surface bh-workbench'+(singleNumeric?' bh-numeric-single':'')+'" data-step="'+step+'" aria-label="Разбор наблюдений">'+observationList+caseList+detailContent+'</section></div>'
  return detailLayout({nav:signalNavigation('behavior'),header,content:measurements+missing+readingSection({title:review.patternTitle||'Разбор наблюдений',content:workbench})+behaviorNextAction(review.nextStep)+sourceLine(q,model)})
}
function episodePage(ep,q,model,selected) {
  const screen=ep.screen
  const image=screen?.image ? '<figure class="bh-shot"><img src="/asset?path='+encodeURIComponent(screen.image)+'" alt="'+e(screen.label)+'"></figure>' : ''
  const screenText=screen ? '<div>'+paragraph(screen.caption)+screenLink(screen)+'</div>' : ''
  return detailLayout({nav:signalNavigation('behavior'),header:pageHeader({title:ep.title,back:back(q.title,hrefFor(q.id,selected)),backTight:true}),
    content:readingSection({intro:ep.caption,content:paragraph(ep.origin)+paragraph(ep.story)+paragraph(ep.observation)+sessionRefs(ep,model.review[q.id]?.sessionSet,q.id,model.current.end)})+
    (ep.hypothesis?readingSection({title:'Что проверить',content:paragraph(ep.hypothesis)}):'')+
    (screen ? readingSection({title:screen.heading||'Где это проверить в продукте',content:'<div class="bh-reference">'+image+screenText+'</div>'}) : '')+sourceLine(q,model)})
}
function unavailable(title,description){
  return detailLayout({nav:signalNavigation('behavior'),header:pageHeader({title:'Мои вопросы'}),content:emptyState({kind:'unavailable',title,description,actions:link('К последней неделе',root)})})
}
export async function fetchWeek(week='') {
  const response=await fetch('/api/user-behavior'+weekQuery(week),{cache:'no-store'})
  if(!response.ok)throw Error('Не удалось загрузить неделю')
  return response.json()
}
export async function renderBehavior(route,{loadWeek=fetchWeek}={}) {
  const [path,query]=route.split('?')
  const [,questionId,episodeId,...rest]=path.split('/')
  const params=new URLSearchParams(query)
  const selected=params.get('week')||''
  let model
  try{
    model=await loadWeek(selected)
  }catch{
    return detailLayout({nav:signalNavigation('behavior'),header:pageHeader({title:'Мои вопросы'}),content:emptyState({kind:'unavailable',
      title:'Не удалось загрузить разборы',actions:button({label:'Повторить',variant:'primary',attributes:{'data-route-retry':''}})})})
  }
  const warning=model.warning ? notice({kind:'warning',message:model.warning}) : ''
  if(model.state==='empty')return collectionLayout({header:pageHeader({title:'Сигналы пользователей'}),nav:signalNavigation('behavior',selected),notice:warning,
    content:emptyState({title:'Пока нет сохранённых недель',description:'Когда продукт ещё не собирал сессии, отсутствие разбора не означает отсутствие проблемы.'})})
  if(model.state!=='ready'||rest.length>(episodeId==='sessions'?1:0))return unavailable('Разбор не найден','Проверьте ссылку или откройте последнюю сохранённую неделю.')
  if(!questionId)return collectionLayout({header:pageHeader({title:'Сигналы пользователей'}),nav:signalNavigation('behavior',selected),notice:warning,content:
    readingSection({title:'Мои вопросы',intro:periods(model),content:'<div class="bh-questions">'+model.questions.map(q=>questionRow(q,model.current,model.previous,selected)).join('')+'</div>'})+
    archive(model)})
  const q=model.questions.find(q=>q.id===questionId)
  if(!q)return unavailable('Вопрос не найден','Откройте список сохранённых вопросов.')
  if(!episodeId)return warning+await detail(q,model,selected,params)
  const set=model.review[q.id]?.sessionSet
  if(episodeId==='sessions' && set) {
    const issue=params.get('issue')||''
    if(!rest.length)return sessionList(q,model,set,issue)
    const item=set.items.find(s=>s.id===rest[0])
    return item ? sessionPage(q,model,set,item,issue,params.get('at')) : unavailable('История не найдена','Проверьте выбранную неделю.')
  }
  const ep=model.review[q.id]?.episodes?.find(ep=>ep.id===episodeId)
  return ep ? episodePage(ep,q,model,selected) : unavailable('Разговор не найден','В выбранной неделе такого разбора нет.')
}
