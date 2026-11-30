// Goal maps reference canonical assumptions and moves. They never create a parallel backlog.
const text = value => typeof value === 'string' && Boolean(value.trim())
const active = node => node.status !== 'dropped'
const object = value => value != null && typeof value === 'object' && !Array.isArray(value)
const sameScope = (left,right) => (left.segmentId ?? null) === (right.segmentId ?? null)
const trackStates = new Set(['unknown','ready','running','waiting','blocked','decided'])
function timestamp(value) {
 if(!text(value)||!/^\d{4}-\d{2}-\d{2}(?:T.+)?$/.test(value)||!Number.isFinite(Date.parse(value)))return false
 const day=value.slice(0,10);return new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day
}
function progressIssue(progress) {
 if(progress==null)return null
 if(!object(progress)||!['metric','unit','scope','window'].every(k=>text(progress[k]))||!['at_least','at_most'].includes(progress.direction)||!object(progress.target)||!Number.isFinite(progress.target.value)||!text(progress.target.source))return 'Прогрессу нужны метрика, единица, область, окно, направление и целевое значение с источником'
 const actual=progress.actual
 if(actual!=null&&(!object(actual)||!Number.isFinite(actual.value)||!['unit','scope','window','source'].every(k=>text(actual[k]))||!timestamp(actual.observedAt)))return 'Факту прогресса нужны значение, единица, область, окно, дата ISO и источник'
 return null
}
function progressView(progress) {
 if(!progress)return null
 const issue=progressIssue(progress);if(issue)return {status:'unknown',gap:null,comparisonIssue:issue}
 const value=structuredClone(progress),actual=value.actual
 if(!actual)return {...value,status:'unknown',gap:null}
 const mismatch=['unit','scope','window'].filter(k=>actual[k]!==value[k])
 if(mismatch.length)return {...value,status:'incomparable',gap:null,comparisonIssue:'Не совпадают '+mismatch.join(', ')}
 return {...value,status:'measured',gap:Math.max(0,value.direction==='at_least'?value.target.value-actual.value:actual.value-value.target.value)}
}
function decisionIssue(node,graph) {
 const h=node.data.goalHypothesis,t=h.track,c=h.level==='audience'?null:h.contribution
 if(t!=null){
  if(h.level!=='test'||!object(t)||!trackStates.has(t.state)||!text(t.nextStep)||!text(t.source)||!completeProtocol(h.experiment)||graph.nodes.some(n=>n.data?.goalHypothesis?.parentId===node.id&&n.data.goalHypothesis.recordKind!=='method'))return `Треку нужны конечная запись проверки, протокол, состояние, следующий шаг и источник: ${node.id}`
  for(const key of ['currentTest','reason','waitingFor','phase'])if(t[key]!=null&&!text(t[key]))return `Поле трека ${key} должно быть непустым текстом: ${node.id}`
  for(const key of ['observedAt','dueAt'])if(t[key]!=null&&!timestamp(t[key]))return `Поле трека ${key} должно быть датой ISO: ${node.id}`
  if(t.uncertainties!=null&&(!Array.isArray(t.uncertainties)||t.uncertainties.some(v=>!text(v))))return `Неопределённости трека должны быть текстовым списком: ${node.id}`
  if(t.result!=null)return `Результат трека хранится только в experiment.result: ${node.id}`
 }
 if(c!=null){
  if(h.level!=='foundation'||!object(c)||!['one','combined','one_or_combined','unknown'].includes(c.mode)||!text(c.source)||c.summary!=null&&!text(c.summary))return `Вкладу условия нужны mode, источник и необязательное текстовое пояснение: ${node.id}`
  if(c.combinations!=null&&!Array.isArray(c.combinations))return `Комбинации условия должны быть списком: ${node.id}`
  const seen=new Set()
  for(const combination of c.combinations||[]){
   if(!object(combination)||!['id','label','criterion','source'].every(k=>text(combination[k]))||seen.has(combination.id)||!Array.isArray(combination.hypothesisIds)||!combination.hypothesisIds.length||new Set(combination.hypothesisIds).size!==combination.hypothesisIds.length)return `Комбинации нужны уникальный ID, подпись, критерий, источник и гипотезы: ${node.id}`
   seen.add(combination.id)
   if(combination.portfolioHypothesisId!=null&&(!text(combination.portfolioHypothesisId)||combination.hypothesisIds.includes(combination.portfolioHypothesisId)))return `Портфель должен быть отдельной гипотезой, а не своей составной частью: ${node.id}`
   for(const id of [...combination.hypothesisIds,...(combination.portfolioHypothesisId?[combination.portfolioHypothesisId]:[])]){const child=graph.nodes.find(n=>n.id===id),ch=child?.data?.goalHypothesis;if(!ch||ch.level!=='test'||ch.recordKind==='method'||ch.parentId!==node.id)return `Комбинация ссылается не на дочернюю гипотезу условия: ${node.id}`}
  }
  if(c.selectedCombinationId!=null&&!seen.has(c.selectedCombinationId))return `Выбранная комбинация не найдена в условии: ${node.id}`
 }
 return null
}
const completeProtocol = value => value&&['method','metric','pass','fail','inconclusive','deadline','budget','source'].every(k=>text(value[k]))
function hypothesisMapIssue(graph) {
 const by = new Map(graph.nodes.map(n => [n.id,n]))
 for (const map of graph.nodes.filter(n=>n.data?.kind==='hypothesis_map')) {
  const d=map.data.hypothesisMap
  if(map.type!=='artifact'||![1,2,3].includes(d?.version)||by.get(d.productId)?.type!=='product'||!text(d.goal?.claim)||!text(d.goal?.source)||!(Array.isArray(d.audiences)||d.version===3&&d.audiences==null))return `Неверная карта гипотез: ${map.id}`
  if(d.knowledge!=null){
   if(!Array.isArray(d.knowledge))return `Вопросы карты должны быть списком: ${map.id}`
   const ids=new Set()
   for(const k of d.knowledge){
    if(!object(k)||!['id','question','known','knownSource','nextStep','learning','decision','source'].every(key=>text(k[key]))||ids.has(k.id))return `Вопросу нужны уникальный ID, вопрос, наблюдение с источником, следующий шаг, знание, решение и источник: ${map.id}`
    ids.add(k.id)
    if(k.hypothesisIds!=null&&(!Array.isArray(k.hypothesisIds)||new Set(k.hypothesisIds).size!==k.hypothesisIds.length||k.hypothesisIds.some(id=>by.get(id)?.data?.goalHypothesis?.mapId!==map.id)))return `Вопрос ссылается на гипотезу другой карты или отсутствующую запись: ${k.id}`
    if(k.moveIds!=null&&(!Array.isArray(k.moveIds)||new Set(k.moveIds).size!==k.moveIds.length||k.moveIds.some(id=>by.get(id)?.type!=='move')))return `Вопрос ссылается на отсутствующую задачу плана: ${k.id}`
   }
  }
  const progressProblem=progressIssue(d.goal.progress);if(progressProblem)return `${progressProblem}: ${map.id}`
  if(d.goal.scenario!=null&&!['formula','explanation','source'].every(k=>text(d.goal.scenario[k])))return `Сценарию цели нужны формула, пояснение и источник: ${map.id}`
  if(d.goal.deadline&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.goal.deadline)||!Number.isFinite(Date.parse(d.goal.deadline))))return `Неверный срок цели: ${map.id}`
  const segments=new Set(),roots=new Set()
  for(const a of d.audiences||[]){
   const root=by.get(a.rootId),h=root?.data?.goalHypothesis
   if(by.get(a.segmentId)?.type!=='segment'||segments.has(a.segmentId)||roots.has(a.rootId)||root?.type!=='assumption'||h?.mapId!==map.id||h.segmentId!==a.segmentId||h.level!=='audience'||h.parentId)return `Неверная аудитория карты: ${a.segmentId}`
   segments.add(a.segmentId);roots.add(a.rootId)
  }
 }
 for(const n of graph.nodes.filter(n=>n.data?.goalHypothesis)){
  const h=n.data.goalHypothesis,map=by.get(h.mapId)?.data?.hypothesisMap
  const productScope=map?.version===3&&h.segmentId==null
  if(n.type!=='assumption'||by.get(h.mapId)?.data?.kind!=='hypothesis_map'||!(productScope||Array.isArray(map?.audiences)&&map.audiences.some(a=>a.segmentId===h.segmentId))||!['audience','foundation','test'].includes(h.level)||productScope&&h.level==='audience')return `Неверная область гипотезы: ${n.id}`
  if(!graph.edges.some(e=>e.from===n.id&&e.type==='about'&&e.to===(productScope?map.productId:h.segmentId)))return `Гипотезе нужна связь about с ${productScope?'продуктом':'аудиторией'}: ${n.id}`
  if(h.level==='audience'){
   if(!map.audiences.some(a=>a.rootId===n.id)||h.confidence!=null)return `Уверенность аудитории вычисляется из фундаментальных гипотез: ${n.id}`
  }else{
   const parent=by.get(h.parentId),p=parent?.data?.goalHypothesis
   const productRoot=productScope&&h.level==='foundation'&&h.parentId===h.mapId
   if(!productRoot&&(!p||p.recordKind==='method'||p.mapId!==h.mapId||!sameScope(p,h)||h.level==='foundation'&&p.level!=='audience'||h.level==='test'&&p.level==='audience'))return `Неверный родитель гипотезы: ${n.id}`
   const seen=new Set([n.id]);let cursor=parent
   while(cursor){if(seen.has(cursor.id))return `Цикл гипотез: ${n.id}`;seen.add(cursor.id);cursor=by.get(cursor.data?.goalHypothesis?.parentId)}
  }
  if(h.recordKind!=null&&!['hypothesis','method'].includes(h.recordKind))return `Неизвестный вид записи карты: ${n.id}`
  const method=h.recordKind==='method'
  if(method&&(h.level!=='test'||!h.experiment||!text(h.classification?.reason)||!text(h.classification?.source)||!text(h.classification?.classifiedAt)))return `Методу нужны протокол и источник классификации: ${n.id}`
  if(method&&(h.confidence!=null||h.prospect!=null))return `Метод не получает оценку гипотезы: ${n.id}`
  if(!method&&map.version>=2&&/(?:^|:\s*)(?:проверим|сверим|проследим|разбер[её]м|измерим|посчитаем|проанализируем|сравним|наблюдаем|подготовим|провед[её]м|найд[её]м)(?:[\s,.:;!?]|$)/iu.test(n.label))return `Название должно описывать ожидаемый результат, а не действие проверки: ${n.id}`
  if(h.displayLabel!=null&&!text(h.displayLabel)||h.criterion!=null&&!text(h.criterion))return `Краткая подпись и критерий должны быть непустым текстом: ${n.id}`
  if(h.stage!=null&&(h.level!=='foundation'||!(map.version===3?text(h.stage):['acquisition','activation','daily','retention'].includes(h.stage))))return `Неизвестный этап условия: ${n.id}`
  if(h.stage&&graph.nodes.some(other=>other.id!==n.id&&other.data?.goalHypothesis?.mapId===h.mapId&&sameScope(other.data.goalHypothesis,h)&&other.data.goalHypothesis.stage===h.stage))return `Этап условия повторяется в аудитории: ${n.id}`
  if(h.recommendation!=null){
   const r=h.recommendation,target=by.get(r.hypothesisId),t=target?.data?.goalHypothesis
   if(h.level!=='foundation'||!text(r.reason)||!text(r.source)||!t||t.mapId!==h.mapId||!sameScope(t,h)||t.level!=='test'||t.recordKind==='method'||t.parentId!==n.id||graph.nodes.some(child=>child.data?.goalHypothesis?.parentId===target.id&&child.data.goalHypothesis.recordKind!=='method'))return `Рекомендации нужны конечная гипотеза своей ветки, причина и источник: ${n.id}`
   let cursor=t;const seen=new Set();while(cursor&&cursor.parentId!==n.id&&!seen.has(cursor.parentId)){seen.add(cursor.parentId);cursor=by.get(cursor.parentId)?.data?.goalHypothesis}
   if(cursor?.parentId!==n.id)return `Рекомендация относится к другому условию: ${n.id}`
  }
  const decisionProblem=decisionIssue(n,graph);if(decisionProblem)return decisionProblem
  const c=h.confidence
  if(c!=null&&(!Number.isFinite(c.percent)||c.percent<0||c.percent>100||!text(c.basis)||!text(c.source)||!text(c.assessedAt)||!['expert','ai'].includes(c.author)))return `Оценке нужны процент 0–100, автор, основание, источник и дата: ${n.id}`
  const r=h.prospect
  if(r!=null&&(h.level!=='test'||!Number.isInteger(r.score)||r.score<1||r.score>5||!text(r.basis)||!text(r.source)||!text(r.assessedAt)||!['expert','ai'].includes(r.author)))return `Перспективности нужны балл 1–5, автор, основание, источник и дата: ${n.id}`
  if(h.priority!=null&&(!Number.isInteger(h.priority)||h.priority<1))return `Приоритет — положительное целое: ${n.id}`
  if(h.priority!=null&&!text(h.priorityReason))return `Приоритету нужно объяснение влияния на цель: ${n.id}`
  if(h.criterionProtocol!=null){
   const e=h.criterionProtocol
   if(h.level!=='foundation'||!completeProtocol(e))return `Протоколу условия нужны метод, метрика, исходы, срок, бюджет и источник; только foundation: ${n.id}`
   if(e.result&&!['summary','source','measuredAt'].every(k=>text(e.result[k])))return `Результату протокола нужны итог, источник и дата: ${n.id}`
  }
  if(h.experiment){
   const e=h.experiment
   if(e.learning!=null&&!text(e.learning))return `Ожидаемое знание проверки должно быть непустым текстом: ${n.id}`
   if(h.level!=='test'||!completeProtocol(e))return `Проверке нужны метод, метрика, исходы, срок, бюджет и источник: ${n.id}`
   if(e.result&&!['summary','source','measuredAt'].every(k=>text(e.result[k])))return `Результату проверки нужны итог, источник и дата: ${n.id}`
  }
 }
 return null
}
function preserveHypothesisAssessments(before,graph){
 const by=new Map(before.nodes.map(n=>[n.id,n]))
 for(const n of graph.nodes){const h=n.data?.goalHypothesis,old=by.get(n.id)?.data?.goalHypothesis;if(!h)continue;
  // Writer-owned history is restored, not initialized on unrelated records.
  // Explicit null may remove an empty array; no historical observation is lost.
  const retain=(key,changed,entry)=>{
   const previous=old?.[key],removeEmpty=Array.isArray(previous)&&previous.length===0&&!Object.hasOwn(h,key)
   if(previous!==undefined&&!removeEmpty)h[key]=previous
   else delete h[key]
   if(changed)h[key]=[...(Array.isArray(previous)?previous:[]),entry]
  }
  retain('prospectHistory',old?.prospect&&JSON.stringify(old.prospect)!==JSON.stringify(h.prospect),old?.prospect)
  retain('trackHistory',old&&(old.track||h.track)&&(JSON.stringify(old.track)!==JSON.stringify(h.track)||JSON.stringify(old.experiment)!==JSON.stringify(h.experiment)),{track:old?.track||null,experiment:old?.experiment||null})
  retain('contributionHistory',old?.contribution&&JSON.stringify(old.contribution)!==JSON.stringify(h.contribution),old?.contribution)
  retain('assessmentHistory',old?.confidence&&JSON.stringify(old.confidence)!==JSON.stringify(h.confidence),old?.confidence)
 }
}

function estimate(foundations){
 if(!foundations.length||foundations.some(n=>n.status==='dropped'||n.data.goalHypothesis.confidence==null))return null
 return foundations.reduce((p,n)=>p*n.data.goalHypothesis.confidence.percent/100,1)*100
}
function hypothesisMapView(graph,{mapId}={}){
 const maps=graph.nodes.filter(n=>n.data?.kind==='hypothesis_map'&&active(n)),map=maps.find(n=>n.id===mapId)||(!mapId?maps[0]:null)
 const common={revision:graph.revision||0,maps:maps.map(n=>({id:n.id,label:n.label})),issue:hypothesisMapIssue(graph)}
 if(!map)return {...common,map:null,audiences:[],board:{conditions:[],tracks:[],progress:null},missing:mapId||null}
 const by=new Map(graph.nodes.map(n=>[n.id,n]))
 const project=n=>({id:n.id,label:n.label,status:n.status||'hypothesis',source:n.source,...n.data.goalHypothesis,
  evidence:graph.edges.filter(e=>e.from===n.id&&['evidenced_by','contradicted_by'].includes(e.type)).map(e=>({relation:e.type,...by.get(e.to)})),
  moves:graph.edges.filter(e=>e.to===n.id&&e.type==='tests').map(e=>by.get(e.from)).filter(Boolean).map(n=>({id:n.id,label:n.label,status:n.data?.retired?'Снята с плана':n.data?.completed?'Завершена':'В плане',source:n.source}))})
 const audiences=(map.data.hypothesisMap.audiences||[]).map(a=>{
  const nodes=graph.nodes.filter(n=>n.data?.goalHypothesis?.mapId===map.id&&n.data.goalHypothesis.segmentId===a.segmentId)
  const foundations=nodes.filter(n=>n.data.goalHypothesis.level==='foundation'&&n.data.goalHypothesis.parentId===a.rootId)
  return {segmentId:a.segmentId,label:by.get(a.segmentId)?.label||a.segmentId,root:by.get(a.rootId)?project(by.get(a.rootId)):null,confidence:estimate(foundations),hypotheses:nodes.filter(n=>n.data.goalHypothesis.recordKind!=='method').map(project),methods:nodes.filter(n=>n.data.goalHypothesis.recordKind==='method').map(project),foundationIds:foundations.map(n=>n.id)}
 })
 const productNodes=graph.nodes.filter(n=>n.data?.goalHypothesis?.mapId===map.id&&n.data.goalHypothesis.segmentId==null)
 if(map.data.hypothesisMap.version===3&&(!(map.data.hypothesisMap.audiences||[]).length||productNodes.length)){
  const foundations=productNodes.filter(n=>n.data.goalHypothesis.level==='foundation'&&n.data.goalHypothesis.parentId===map.id)
  audiences.push({segmentId:null,scope:'product',label:map.label,root:null,confidence:estimate(foundations),hypotheses:productNodes.filter(n=>n.data.goalHypothesis.recordKind!=='method').map(project),methods:productNodes.filter(n=>n.data.goalHypothesis.recordKind==='method').map(project),foundationIds:foundations.map(n=>n.id)})
 }
 const conditions=audiences.flatMap(a=>a.foundationIds.map(id=>a.hypotheses.find(h=>h.id===id))),tracks=audiences.flatMap(a=>[...a.hypotheses,...a.methods].filter(h=>h.track).map(h=>({...h,scope:a.scope||'audience'})))
 return {...common,map:{id:map.id,label:map.label,source:map.source,...map.data.hypothesisMap,audiences:map.data.hypothesisMap.audiences||[],conditions},audiences,board:{conditions,tracks,progress:progressView(map.data.hypothesisMap.goal.progress)}}
}
module.exports={hypothesisMapIssue,hypothesisMapView,estimate,preserveHypothesisAssessments}
