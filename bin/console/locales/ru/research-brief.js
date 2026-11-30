import {applicableBriefResult} from './research-brief-state.js';
import {escapeHTML as e,button,field,pageHeader,editorLayout,notice,emptyState,textLink,loadingState,sourceList,sourceNote,sourceReferenceHref,setFieldError,summaryCard,readingSections,proseFacts,factLine,disclosure} from './ui-components.js';
const stateLabel={pending:'В плане',running:'Выполняется',completed:'Исследовано',failed:'Ошибка',paused:'Приостановлено',unknown:'Проверьте статус запуска'};
const levelLabel={big:'Более высокая работа',core:'Основная работа продукта',small:'Соседняя работа',micro:'Шаг внутри работы'};
// A preparation run proposes directions; only a research run is "исследовано".
const runStatusLabel=run=>run.status!=='completed'?(stateLabel[run.status]||run.status):run.kind==='prepare'?'Направления предложены':run.kind==='scout'?'Направления проверены':'Исследовано';
const evidenceReason=reason=>({'missing-primary-source':'Первичный источник не указан корректно.','missing-or-duplicate-independent-check':'Нет однозначной независимой проверки.','check-does-not-match-claim-source-context':'Проверка относится к другой версии утверждения или источника.','quote-not-found-in-opened-source':'Цитата не найдена в открытом источнике.','quote-not-on-page':'Цитата отсутствует в сохранённой копии страницы.','scope-not-established':'Источник не подтверждает утверждение для этой аудитории и условий.','source-check-outside-snapshot':'Дата проверки выходит за период исследования.','temporal-scope-not-established':'Актуальность данных не установлена.','claim-not-supported-by-quote':'Цитата не подтверждает этот вывод.'})[reason]||'Основание не прошло проверку.';
const frameField=(b,key,label,type='text')=>field({label,value:b.frame[key]||'',type,attributes:{'data-brief-frame':key}});
function lastItem(b,id){return b.runs.flatMap(r=>r.items.map(i=>({...i,run:r}))).filter(i=>i.id===id).at(-1)}
export function resultView(item,{items=[],label=''}={}){
 const r=item.result;
 const title=item.question||item.expectedOutcome||'Вопрос исследования';
 const status=({completed:'Ответ сохранён',failed:'Не завершено',paused:'Приостановлено',pending:'Не запускалось',running:'Выполняется',unknown:'Статус требует проверки'})[item.status]||'Статус требует проверки';
 // The part names the result; the question explains what it asked.
 const heading=label?`<h4>${e(label)}</h4><p>${e(title)}</p><p>${e(status)}</p>`:`<h4>${e(title)}</h4><p>${e(status)}</p>`;
 if(!r){const dependencies=(item.dependsOn||[]).map(id=>items.find(i=>i.id===id)?.question||'Предыдущий вопрос');return `<article class="brief-result">${heading}<p>${dependencies.length?'Ожидает результатов: '+e(dependencies.join('; ')):'Сохранённого ответа пока нет.'}</p></article>`}
 const sourcesFor=f=>(f.sources||[]).flatMap(s=>{
  const observations=(r.evidenceLedger?.claims||[]).filter(c=>(f.claimIds||[]).includes(c.id)).flatMap(c=>c.observations||[]).filter(o=>o.sourceId===s.id);
  const href=sourceReferenceHref(s.source),base={title:s.title||s.source,href,meta:s.publishedAt||'Дата публикации неизвестна',context:href?'':'<p>Файл не сопоставлен с доступным материалом. Исходная ссылка сохранена в записи исследования.</p>'};
  return observations.length?observations.map(o=>({...base,quote:o.quote,relation:o.usable?(o.relation==='refutes'?'Проверенный фрагмент с опровержением':'Проверенный фрагмент'):'Фрагмент не прошёл проверку',context:base.context+(o.reason?`<p>${e(evidenceReason(o.reason))}</p>`:'')})): [base];
 });
 const claims=r.evidenceLedger?.claims||[],count=status=>claims.filter(c=>c.status===status).length;
 // Only the states that actually occurred are named; an absent state is not a fact to report.
 const claimStates=[['подтверждено',count('supported')],['опровергнуто',count('refuted')],['противоречивые данные',count('mixed')],['недостаточно данных',claims.filter(c=>!['supported','refuted','mixed'].includes(c.status)).length]].filter(([,n])=>n>0);
 const checked=claimStates.length?`<p>${item.readingReviews?.length||item.readingReviewIssues?.length?'Исходная автоматическая проверка':'Результат проверки оснований'}: ${claimStates.map(([name,n])=>`${name} — ${n}`).join('; ')}.</p>`:'';
 const findingView=f=>{
  const original=`<h4>${e(({supported:'Есть основания',refuted:'Есть опровержение',mixed:'Противоречивые основания'})[f.supportStatus]||'Не подтверждено')}</h4><p>${sourceNote({text:f.statement,title:'Основания вывода',content:sourceList({entries:sourcesFor(f)})})}</p>`;
  const reviews=(item.readingReviews||[]).filter(review=>(f.claimIds||[]).includes(review.claimId));
  if(!reviews.length)return `<article>${original}</article>`;
  return `<article><h4>Уточнено после проверки</h4>${reviews.map(review=>`<p>${sourceNote({text:review.text,title:'Основания уточнения',content:sourceList({entries:[{title:'Сохранённый разбор',href:sourceReferenceHref(review.source)},...(review.sourceRefs||[]).map(ref=>({title:ref.source,href:sourceReferenceHref(ref.source),context:ref.available&&sourceReferenceHref(ref.source)?'':'<p>Источник недоступен или не сопоставлен с доступным материалом.</p>'}))]})})}</p><p>${textLink({label:'Сохранённый разбор',href:sourceReferenceHref(review.source)})}</p>`).join('')}<p>Разбор уточняет чтение вывода; новая автоматическая проверка не проводилась.</p>${disclosure({title:'Первоначальная формулировка и проверка',content:original})}</article>`;
 };
 return `<article class="brief-result">${heading}${r.budgetIssues?.length?notice({kind:'warning',message:'Исходное сообщение автоматической проверки: '+r.budgetIssues.join('. ')}):''}<details><summary>Результат и источники</summary>${(item.readingReviewIssues||[]).map(issue=>notice({kind:'warning',message:issue.message+' '+(issue.source||'')})).join('')}${checked}${(r.findings||[]).map(findingView).join('')}<p>Ограничения, записанные на этапе сбора: ${e(r.research?.limitations||'Не указаны.')}</p>${disclosure({title:'Заметки сбора до проверки',content:`<p>Первоначальный пересказ сборщика, до независимой проверки оснований:</p><p>${e(r.research?.summary||'Не сохранён.')}</p>`})}</details></article>`;
}
export function readableRunError(value) {
 return String(value||'').replace(/owner-practice/g,'часть об основателях').replace(/зависимый offer-demo-brief не запускался/g,'зависимая подготовка предложения и демонстрации не запускалась').replace(/offer-demo-brief не запускался/g,'подготовка предложения и демонстрации не запускалась').replace(/offer-demo-brief/g,'подготовка предложения и демонстрации').replace(/immutable queries/g,'исходной записи запросов').replace(/\bpartial\b/g,'незавершённой')
}
function savedRunView(run,{modules=[]}={}) {
 if(run.kind==='prepare')return `<article><h3>Подготовка направлений</h3><p>${run.status==='completed'?'Направления подготовлены: '+(run.result?.draft?.directions?.length||0)+'. Это гипотезы для выбора, до внешнего исследования.':'Подготовка не завершена.'}</p></article>`;
 const items=run.items||[],completed=items.filter(i=>i.status==='completed').length;
 const labels=items.map(i=>modules.find(m=>m.id===i.type)?.label).filter(Boolean);
 const title=run.kind==='scout'?'Короткая проверка направлений':'Исследование выбранных частей';
 return `<article><h3>${e(title)}</h3><p>Сохранены ответы: ${completed} из ${items.length}.${completed<items.length?' Исследование завершено не полностью.':''}</p>${run.needsReview?notice({kind:'warning',message:'Бриф изменился после запуска. Результат нужно сверить с текущей задачей.'}):''}${run.error?notice({kind:'warning',message:'Уточнение к запуску: '+readableRunError(run.error)}):''}${items.map(item=>resultView(item,{items,label:modules.find(m=>m.id===item.type)?.label})).join('')||'<p>Вопросы для этого запуска не сохранены.</p>'}</article>`
}
export function renderBriefContext(value) {
 const inline=text=>e(text).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label,target)=>{const href=sourceReferenceHref(target.replace(/&amp;/g,'&'));return href?`<a href="${e(href)}">${label}</a>`:`${label} (${target})`})
 const titles={'What it is':'Что это','Stage & assets':'Стадия и активы','Constraints':'Ограничения','Business goals':'Бизнес-цели','Business goals (as stated)':'Заявленные бизнес-цели','Constraints (as stated)':'Заявленные ограничения','Target markets — hard boundary':'Границы целевых рынков','Current positioning and communication':'Текущее позиционирование и коммуникация','Claims to check':'Что предстоит проверить'}
 const out=[];let paragraph=[],list=false
 const flush=()=>{if(paragraph.length){out.push('<p>'+inline(paragraph.join(' '))+'</p>');paragraph=[]}}
 const close=()=>{if(list){out.push('</ul>');list=false}}
 for(const line of String(value||'Пока не записано.').split('\n')){
  const heading=line.match(/^#{1,6}\s+(.+)$/),item=line.match(/^\s*(?:[-*]|\d+[.)])\s+(.+)$/)
  if(heading){flush();close();out.push('<h4>'+inline(titles[heading[1]]||heading[1])+'</h4>')}
  else if(item){flush();if(!list){out.push('<ul>');list=true}out.push('<li>'+inline(item[1])+'</li>')}
  else if(!line.trim()){flush();close()}
  else {close();paragraph.push(line.trim())}
 }
 flush();close();return out.join('')
}
// Product reads saved briefs. Editing and launching remain a separate Tools destination.
export function renderResearchBriefReading(briefs=[],{id='',modules=[]}={}) {
 const list=Array.isArray(briefs)?briefs:[],text=value=>typeof value==='string'?value:value?.question||value?.name||value?.label||'',facts=items=>proseFacts({items:items.map(([label,value])=>({label,value:e(value||'Пока не записано.')}))})
 if(!id)return list.length?`<div class="brief-reading-list">${list.map(b=>summaryCard({title:b.title||'Бриф исследования',href:'#product/brief/'+encodeURIComponent(b.id),content:`<p>${e(b.frame?.businessGoal||'Решение ещё не сформулировано.')}</p>`})).join('')}</div>`:emptyState({kind:'first-use',title:'Бриф пока не сохранён',description:'Здесь будет задача исследования, его направления и сохранённые результаты.'})
 const b=list.find(b=>b.id===id),back=button({label:'← Все брифы',href:'#product/brief'})
 if(!b)return pageHeader({title:'Бриф не найден',level:2,back,backTight:true})+emptyState({kind:'unavailable',description:'Запись отсутствует или ссылка устарела.'})
 const jobs=Array.isArray(b.jobs)?b.jobs:[],dirs=Array.isArray(b.directions)?b.directions:[],items=Array.isArray(b.items)?b.items:[],runs=Array.isArray(b.runs)?b.runs:[]
 const refs=values=>sourceList({entries:(values||[]).map(value=>{const path=typeof value==='string'?value:value.source||'',href=sourceReferenceHref(path);return {title:href?(typeof value==='string'?'Источник':value.title||'Источник'):'Связанный источник не найден',meta:href?path:'',href}})})
 const criterionView=c=>`<article class="brief-criterion"><p class="brief-criterion-name">${e(c.criterion)}</p>`+[c.axis?factLine({label:'Ось результата',value:e(c.axis)}):null,factLine({label:'Порог результата',value:c.threshold!==null&&c.threshold!==undefined?e(c.threshold):'неизвестен'}),c.priority!==null&&c.priority!==undefined?factLine({label:'Приоритет',value:e(c.priority)}):null].filter(Boolean).join('')+'</article>'
 const sections=[{id:'brief-decision',title:'Какое решение нужно принять',content:`<div class="brief-decision-facts">${facts([['Задача исследования',b.frame?.businessGoal],['Ограничения',b.frame?.constraints],['Рынки',(b.frame?.targetMarkets||[]).join(' · ')]])}</div><h3>Контекст на момент подготовки</h3>${renderBriefContext(b.frame?.productContext)}`},
 {id:'brief-directions',title:'Направления исследования',content:dirs.map(d=>{const job=jobs.find(j=>j.id===d.coreJobId);return disclosure({title:d.name||'Направление без названия',content:facts([['Ситуация клиента',d.context],['Основная работа',job?.name],['Почему граница проведена здесь',d.boundaryRationale||job?.climbReason],['За что уже платили',d.pastHiring],['Ограничения',(d.constraints||[]).join(' · ')]])+(d.criteria?.length?'<h3>Критерии результата</h3><div class="brief-criteria">'+d.criteria.map(criterionView).join('')+'</div>':'<p>Критерии ещё не записаны.</p>')+(d.unknowns?.length?'<h3>Открытые вопросы</h3><ul>'+d.unknowns.map(v=>`<li>${e(text(v))}</li>`).join('')+'</ul>':'')+refs(d.evidenceRefs)})}).join('')||'<p>Направления ещё не записаны.</p>'},
  {id:'brief-jobs',title:'Задачи клиента и границы продукта',content:jobs.map(job=>disclosure({title:job.name||'Работа без названия',content:facts([['Уровень',levelLabel[job.level]||'Не определён'],['Почему так выделена',job.climbReason],['Продукт выполняет целиком',job.performedFully==='yes'?'Заявлено; см. основания':job.performedFully==='no'?'Нет':'Гипотеза / неизвестно']])+refs(job.evidenceRefs)})).join('')||'<p>Работы ещё не записаны.</p>'},
 {id:'brief-questions',title:'Что нужно выяснить',content:(b.questions?.length?'<h3>Общие вопросы</h3><ul>'+b.questions.map(q=>`<li>${e(text(q))}</li>`).join('')+'</ul>':'')+(items.length?'<h3>Вопросы выбранных частей</h3>':'')+items.map(item=>disclosure({title:item.question||'Вопрос не записан',content:facts([['Ожидаемый результат',item.expectedOutcome],['Включено в исследование',item.included===false?'Нет':'Да'],['Нужны результаты других частей',(item.dependsOn||[]).map(id=>items.find(i=>i.id===id)?.question||'Связанный вопрос не найден').join(' · ')]])})).join('')||'<p>Вопросы ещё не записаны.</p>'},
 {id:'brief-results',title:'Сохранённые результаты',content:runs.slice().reverse().map(run=>savedRunView(run,{modules})).join('')||'<p>Сохранённых результатов пока нет.</p>'}]
 return pageHeader({title:b.title||'Бриф исследования',level:2,back,backTight:true})+readingSections({sections,contentsTitle:'В брифе'})
}
export async function mountResearchBriefReading(root,{id=''}={}) {
 const controller=new AbortController();let disposed=false
 root.innerHTML=loadingState({label:'Загрузка сохранённых брифов…'})
   async function load(){try{const response=await fetch('/api/research-briefs?view=reading'+(id?'&id='+encodeURIComponent(id):''),{signal:controller.signal});if(!response.ok)throw Error();const data=await response.json();if(!disposed)root.innerHTML=renderResearchBriefReading(data.briefs,{id,modules:data.modules||[]})}catch(error){if(!disposed&&error.name!=='AbortError')root.innerHTML=emptyState({kind:'unavailable',title:'Брифы недоступны',description:'Не удалось загрузить сохранённые данные.',actions:button({label:'Повторить загрузку',variant:'primary',attributes:{'data-brief-read-retry':true}})})}}
 root.addEventListener('click',event=>{if(event.target.closest('[data-brief-read-retry]'))load()},{signal:controller.signal})
 await load();return {destroy(){disposed=true;controller.abort()}}
}
const reusable=applicableBriefResult;
// A route change mounts a new editor. The control the reader pressed keeps the focus.
let mountSeq=0,focusHandoff={key:'',from:0};
export async function mountResearchBrief(root,{id,snapshot}){
 const mountId=++mountSeq;
 let brief,modules=[],capabilities={},busy=false,message='',error='',destroyed=false,key=null,dirty=false,list=[],creating=false,createGoal='',createdDraft=null,storageOkay=true,pendingFocus='';
 const storageKey=`product-os:brief-draft:${snapshot.workspace}:${id||'new'}`;
 const editableKeys=['title','frame','jobs','directions','questions','selectedDirectionIds','items'];
 const patch=()=>Object.fromEntries(editableKeys.map(k=>[k,brief[k]]));
 function persistDraft(){try{if(id&&dirty&&brief)localStorage.setItem(storageKey,JSON.stringify({revision:brief.revision,patch:patch()}));else if(!id)localStorage.setItem(storageKey,JSON.stringify({createGoal,createdDraft,creating,key}));storageOkay=true}catch{storageOkay=false}}
 function clearDraft(){try{localStorage.removeItem(storageKey)}catch{}}
 const friendlyError=err=>/fetch|network|load failed/i.test(err?.message||'')?'Не удалось связаться с консолью. Проверьте соединение и повторите.':/revision|Бриф изменился/i.test(err?.message||'')?'Бриф изменён в другом окне. Ваш черновик сохранён. Скопируйте нужные правки перед загрузкой актуальной записи.':err?.message||'Не удалось выполнить действие. Повторите попытку.';
  function growFields(container=root){for(const el of container.querySelectorAll('textarea'))if(el.getClientRects().length){el.style.height='auto';el.style.height=`${el.scrollHeight+2}px`}}
  // A rebuilt form destroys the focused control. The reader keeps the same
  // control by its own brief attributes instead of starting the page over.
  const focusSignature=el=>{if(!el||!root.contains(el))return '';const keys=Object.keys(el.dataset).filter(k=>k.startsWith('brief')).sort();return keys.length?keys.map(k=>k+'='+el.dataset[k]).join(';'):''};
  const rememberFocus=el=>{const signature=focusSignature(el);if(signature)pendingFocus=signature};
  // A control that disappears hands focus to the neighbour that takes over.
  const focusAfter=selector=>{pendingFocus=focusSignature(root.querySelector(selector))};
  function restoreFocus(){
   if(!pendingFocus)return;
   const target=[...root.querySelectorAll('button,input,textarea,select,a[href],summary')].find(el=>focusSignature(el)===pendingFocus);
   if(target&&!target.disabled&&!target.closest('[hidden]')){target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',inline:'nearest'});pendingFocus=''}
  }
 const draftText=()=>dirty?(storageOkay?'Черновик сохранён в этом браузере. Изменения ещё не применены.':'Браузер не смог сохранить черновик. Не закрывайте вкладку до сохранения брифа.'):'Все изменения сохранены.';
 function markDirty(){dirty=true;persistDraft();const status=root.querySelector('[data-brief-draft]');if(status)status.textContent=draftText();const discard=root.querySelector('[data-brief-discard]');if(discard)discard.disabled=busy}
 const hasUnsavedChanges=()=>dirty||(!id&&!!createGoal.trim());
 const canLeave=()=>!hasUnsavedChanges()||window.confirm(storageOkay?'Изменения ещё не применены. Уйти? Черновик сохранён в этом браузере и восстановится при возвращении.':'Черновик не удалось сохранить. Уйти и потерять изменения?');
 const navigationGuard={canLeave,hasUnsavedChanges};window.ProductResearchBrief=navigationGuard;
 function validate(){
  let first;
  for(const el of root.querySelectorAll('[data-brief-form] input,[data-brief-form] textarea')){
   const required=el.dataset.briefFrame==='businessGoal'||['name','core','big'].includes(el.dataset.briefKey)&&el.dataset.briefDirection;
   const message=required&&!el.value.trim()?'Заполните это поле.':el.type==='number'&&!el.validity.valid?'Укажите целое число в пределах, указанных для этого поля.':'';
   setFieldError(el,message);if(message)first ||= el;
  }
  if(first){for(let parent=first.parentElement;parent&&parent!==root;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;growFields();first.focus()}
  return !first;
 }
 function listView(){
  root.innerHTML=pageHeader({title:'Брифы исследований',actions:creating?'':button({label:'Создать бриф',variant:'primary',disabled:busy,attributes:{'data-brief-create':true}})})+`<div data-brief-message>${error?notice({kind:'error',message:error}):''}</div>`+(creating?editorLayout({attributes:{'data-brief-create-form':true,novalidate:true},content:field({label:'Какое решение нужно принять?',type:'textarea',value:createGoal,required:true,attributes:{'data-brief-create-goal':true}})+'<p>Бриф будет создан после подтверждения. Исследование запускается отдельно.</p>',actions:button({label:busy?'Создаём…':'Создать и открыть бриф',variant:'primary',disabled:busy,attributes:{'data-brief-create-confirm':true}})+button({label:'Отмена',disabled:busy,attributes:{'data-brief-create-cancel':true}})}):'')+(list.length?list.map(b=>`<article class="brief-list-card"><h2>${textLink({label:b.title,href:'#research-brief/'+b.id})}</h2><p>${e(b.frame.businessGoal||'Решение пока не сформулировано.')}</p></article>`).join(''):emptyState({kind:'first-use',title:'Брифов пока нет',description:'Здесь появятся сохранённые брифы: решение, направления и результаты исследований.'}));growFields();restoreFocus();
 }
 async function createBrief(){
  const input=root.querySelector('[data-brief-create-goal]');if(!createGoal.trim()){setFieldError(input,'Опишите решение, которое нужно принять.');input.focus();return}
  key ||= crypto.randomUUID();persistDraft();
  await perform(async()=>{if(!createdDraft){const data=await request({action:'create',businessGoal:createGoal.trim(),idempotencyKey:key ||= crypto.randomUUID()});createdDraft=data.brief;persistDraft()}if(createdDraft.frame.businessGoal!==createGoal.trim()){const data=await request({action:'save',id:createdDraft.id,expectedRevision:createdDraft.revision,patch:{frame:{...createdDraft.frame,businessGoal:createGoal.trim()}}});createdDraft=data.brief}const createdId=createdDraft.id;createGoal='';creating=false;createdDraft=null;key=null;clearDraft();focusHandoff={key:'briefFrame=businessGoal',from:mountId};window.AtlasNavigation.navigate('research-brief/'+createdId)});
 }
 const controller=new AbortController(),options={signal:controller.signal};
 const textObserver=new MutationObserver(()=>growFields());textObserver.observe(document.documentElement,{attributes:true,attributeFilter:['style']});window.addEventListener('resize',()=>growFields(),options);
 const request=async(body)=>{const r=await fetch('/api/research-briefs'+(!body&&id?'?id='+encodeURIComponent(id):''),body?{method:'POST',headers:{'content-type':'application/json','x-product-os-token':snapshot.csrfToken},body:JSON.stringify(body),signal:controller.signal}:{signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(data.error||'Не удалось сохранить бриф');return data};
 const active=()=>brief?.runs.some(r=>['pending','running','unknown'].includes(r.status));
 const agentAvailable=()=>capabilities.bb||capabilities.claude;
 const selectedItems=()=>brief.items.filter(i=>i.included!==false&&brief.selectedDirectionIds.includes(i.targetId));
 const pendingItems=()=>selectedItems().filter(i=>!reusable(brief,i));
  // Scope of the next run. Nothing is announced while there is nothing to run.
  const totalText=()=>{const items=pendingItems(),sum=items.reduce((a,i)=>({q:a.q+i.budget.maxQueries,s:a.s+i.budget.maxOpenedSources,c:a.c+i.budget.maxAgentCalls}),{q:0,s:0,c:0});if(!items.length)return 'Пока нечего запускать.';const reuse=selectedItems().length-items.length;return `Новых частей: ${items.length}${reuse?`, готовые ответы используются повторно: ${reuse}`:''}. До ${sum.q} поисковых запросов, ${sum.s} открываемых источников и ${sum.c} вызовов агента.`};
 const itemFor=(d,m)=>brief.items.find(i=>i.targetId===d.id&&i.type===m.id);
 function direction(d){
  const core=brief.jobs.find(j=>j.id===d.coreJobId),big=brief.jobs.find(j=>j.id===core?.parentId);
  const input=(key,label,value,type='text')=>field({label,value,type,attributes:{'data-brief-direction':d.id,'data-brief-key':key}});
  return `<fieldset class="brief-direction"><legend>${e(d.name||'Новое направление')}</legend>${field({label:'Исследовать направление',type:'checkbox',attributes:{'data-brief-select':d.id,checked:brief.selectedDirectionIds.includes(d.id)}})}${input('name','Название направления',d.name)}${input('context','Ситуация клиента',d.context,'textarea')}${input('core','Основная работа клиента',core?.name)}<details><summary>Граница возможностей, шаги и основания</summary>${input('big','Более высокая работа',big?.name)}${input('climb','Граница возможностей продукта',core?.climbReason,'textarea')}<p>Возможность выполнить основную работу: ${e(core?.performedFully==='yes'?'заявлена; см. основания':core?.performedFully==='no'?'не выполняется целиком':'гипотеза / неизвестно')}.</p><ul>${brief.jobs.filter(j=>j.parentId===core?.id).map(j=>`<li>${e(j.name)} · шаг внутри работы</li>`).join('')}</ul>${d.criteria.map(c=>`<fieldset><legend>${e(c.criterion)}</legend>${field({label:'Ось результата',value:c.axis,attributes:{'data-brief-criterion':c.id,'data-brief-key':'axis'}})}${field({label:'Порог результата',value:c.threshold??'',hint:'Пустое поле означает неизвестный порог.',attributes:{'data-brief-criterion':c.id,'data-brief-key':'threshold'}})}${field({label:'Приоритет',type:'number',value:c.priority??'',hint:'Пустое поле означает неизвестный порядок.',attributes:{min:1,'data-brief-criterion':c.id,'data-brief-key':'priority'}})}</fieldset>`).join('')||'<p>Критерии пока неизвестны.</p>'}${input('constraints','Затраты и ограничения',d.constraints.join('\n'),'textarea')}${input('boundaryRationale','Основание границы',d.boundaryRationale,'textarea')}${input('pastHiring','За что уже платили',d.pastHiring,'textarea')}<p>Основания: ${e(d.evidenceRefs.join('; ')||'Гипотеза, источники ещё не связаны.')}</p><p>Неизвестные: ${e(d.unknowns.join('; ')||'Не записаны.')}</p></details>${button({label:'Убрать направление из брифа',disabled:busy||active(),attributes:{'data-brief-remove':d.id}})}</fieldset>`
 }
 function moduleRow(d,m){
  const item=itemFor(d,m),last=item&&lastItem(brief,item.id),included=!!item&&item.included!==false;
  const stale=last&&(JSON.stringify(last.run.snapshot.directions.find(x=>x.id===d.id))!==JSON.stringify(d)||JSON.stringify(last.run.snapshot.frame)!==JSON.stringify(brief.frame)||last.question!==item.question||last.expectedOutcome!==item.expectedOutcome||last.type!==item.type||JSON.stringify(last.run.snapshot.jobs.find(j=>j.id===d.coreJobId))!==JSON.stringify(brief.jobs.find(j=>j.id===d.coreJobId)));
   return `<article class="brief-module">${field({label:m.label,type:'checkbox',attributes:{'data-brief-module':m.id,'data-brief-target':d.id,checked:included}})}${last?`<p class="muted">${e(stale||last.status==='completed'&&!reusable(brief,item)?'Требует пересмотра':stateLabel[last.status]||last.status)}</p>`:''}<p>${e(m.output)}</p>${included?`<details><summary>Вопрос и лимиты</summary>${field({label:'Вопрос исследования',type:'textarea',value:item.question,attributes:{'data-brief-item':item.id,'data-brief-key':'question'}})}${field({label:'Ожидаемый результат',type:'textarea',value:item.expectedOutcome,attributes:{'data-brief-item':item.id,'data-brief-key':'expectedOutcome'}})}${field({label:'Нужен результат другой части',type:'select',optionsHtml:'<option value="">Без зависимости</option>'+brief.items.filter(i=>i.id!==item.id&&i.targetId===d.id).map(i=>`<option value="${e(i.id)}" ${(item.dependsOn||[]).includes(i.id)?'selected':''}>${e(modules.find(m=>m.id===i.type)?.label||i.question)}</option>`).join(''),attributes:{'data-brief-dependency':item.id}})}${['maxQueries','maxOpenedSources','maxAgentCalls'].map((k,i)=>field({label:['Поисковых запросов не больше','Источников для открытия не больше','Вызовов модели не больше'][i],type:'number',value:item.budget[k],attributes:{min:k==='maxAgentCalls'?1:0,max:[30,40,40][i],'data-brief-budget':item.id,'data-brief-key':k}})).join('')}</details>${button({label:last?'Обновить эту часть':'Исследовать эту часть',disabled:busy||active()||!agentAvailable(),attributes:{'data-brief-launch-item':item.id}})}`:''}${last?resultView(last,{items:brief.items}):''}</article>`
 }
 function render(){if(destroyed)return;
  if(focusHandoff.key&&focusHandoff.from!==mountId){pendingFocus=focusHandoff.key;focusHandoff.key=''}
  if(!brief){listView();return}
  if(dirty)persistDraft();
  const canLaunchResearch = !active() && agentAvailable() && pendingItems().length > 0;
  const openDetails=[...root.querySelectorAll('details')].map((el,i)=>el.open?i:-1).filter(i=>i>=0);
  const content=`${frameField(brief,'businessGoal','Какое решение нужно принять?','textarea')}<details><summary>Описание продукта и исходные материалы</summary>${frameField(brief,'productContext','Описание продукта и исходные предположения','textarea')}</details>${frameField(brief,'constraints','Ограничения исследования','textarea')}${field({label:'Рынки',value:(brief.frame.targetMarkets||[]).join(', '),hint:'Короткие названия через запятую.',attributes:{'data-brief-markets':true}})}<section><h2>Направления</h2><p>Сначала рассмотрите гипотезы клиентов и выберите, кого исследовать глубже. Подготовка предлагает около 10 разных ситуаций, если это позволяет задача; она не выбирает за вас.</p>${button({label:'Предложить направления',disabled:busy||active()||!agentAvailable(),attributes:{'data-brief-prepare':true}})} ${button({label:'Уточнить направления коротким поиском',disabled:busy||active()||!agentAvailable()||!brief.directions.length,attributes:{'data-brief-scout':true}})} ${button({label:'Добавить направление вручную',disabled:busy,attributes:{'data-brief-add':true}})}</section>${brief.directions.map(direction).join('')||emptyState({title:'Направлений пока нет',description:'Подготовьте их по имеющимся материалам или добавьте свою гипотезу.'})}<section><h2>Что включить в исследование</h2><p>Каждую часть можно добавить позже. Проверка источников входит в исследование. Уточните вопрос и необходимые исходные данные перед запуском.</p>${brief.directions.filter(d=>brief.selectedDirectionIds.includes(d.id)).map(d=>`<section><h3>${e(d.name)}</h3><div class="brief-modules">${modules.map(m=>moduleRow(d,m)).join('')}</div></section>`).join('')||'<p>Выберите направление, чтобы настроить состав.</p>'}</section><section><h2>Объём выбранного запуска</h2><p data-brief-total>${e(totalText())}</p><p class="muted">Запуск не выйдет за указанные лимиты. Точная цена заранее неизвестна.</p></section>`;
  root.innerHTML=pageHeader({title:'Бриф исследования',back:textLink({label:'Все брифы',href:'#research-brief'})})+`<div data-brief-message>${error?notice({kind:'error',message:error}):message?notice({message}):''}</div>`+(!agentAvailable()?notice({message:'Агент не подключён. Бриф можно редактировать и сохранять.'}):'')+editorLayout({attributes:{'data-brief-form':true,novalidate:true},content,actions:`<span data-brief-draft role="status">${e(draftText())}</span>`+button({label:'Сохранить бриф',variant:canLaunchResearch?'secondary':'primary',disabled:busy,attributes:{'data-brief-save':true}})+button({label:`Запустить исследование (направлений: ${brief.selectedDirectionIds.length})`,variant:'primary',disabled:busy||!canLaunchResearch,attributes:{'data-brief-launch':true,'aria-describedby':'brief-launch-reason'}})+button({label:'Отменить правки',disabled:busy||!dirty,attributes:{'data-brief-discard':true}})+`<p id="brief-launch-reason">${e(busy?'Дождитесь завершения текущего действия.':active()?'Исследование уже выполняется. Обновите его статус.':!agentAvailable()?'Для запуска подключите агента в настройках консоли.':!brief.selectedDirectionIds.length?'Выберите хотя бы одно направление.':!selectedItems().length?'Выберите части исследования для направления.':!pendingItems().length?'Выбранные части уже исследованы. Для повторной проверки нажмите «Обновить эту часть».':`Будут исследованы выбранные направления: ${brief.selectedDirectionIds.length}.`)}</p>`})+`<section><h2>Запуски и результаты</h2>${brief.runs.slice().reverse().map(r=>`<article><h3>${e(r.kind==='prepare'?'Подготовка направлений':r.kind==='scout'?'Короткая проверка направлений':'Исследование выбранных частей')}</h3><p>${e(runStatusLabel(r))}</p><p class="muted">${e(new Date(r.createdAt).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'}))}</p>${r.error?notice({kind:'error',message:'Исследование не завершено. Проверьте выбранные направления и источники.'})+`<details><summary>Технические подробности</summary><p>${e(r.error)}</p></details>`:''}${r.needsReview?notice({kind:'warning',message:'Во время подготовки бриф был изменён. Новый вариант сохранён в результате; текущие правки оставлены.',actions:button({label:'Использовать предложенный вариант',attributes:{'data-brief-use-draft':r.id}})}):''}${r.items.map(item=>resultView(item,{items:brief.items,label:modules.find(m=>m.id===item.type)?.label})).join('')}${r.result?.draft?`<details><summary>Предложенные работы и направления</summary>${(r.result.draft.jobs||[]).map(j=>`<p><strong>${e(j.name||'Работа без названия')}</strong></p><p>${e(levelLabel[j.level]||'Уровень не определён')}${j.climbReason?'. '+e(j.climbReason):''}</p>`).join('')}${(r.result.draft.directions||[]).map(d=>`<p><strong>${e(d.name||'Направление без названия')}</strong></p>${d.context?`<p>${e(d.context)}</p>`:''}`).join('')}</details>`:''}</article>`).join('')||'<p>Исследование ещё не запускали.</p>'}${button({label:'Проверить, завершился ли запуск',attributes:{'data-brief-refresh':true},disabled:busy})}</section>`;
   root.querySelectorAll('details').forEach((el,i)=>{if(openDetails.includes(i))el.open=true});
   for(const el of root.querySelectorAll('input,textarea,select'))el.disabled=busy;
   growFields();
   restoreFocus();
  }

 async function save(){const changes=patch();if(brief.discoveryContract===1)changes.selectionReview={kind:'console',source:'Выбор в редакторе брифа',selectedDirectionIds:brief.selectedDirectionIds};const data=await request({action:'save',id:brief.id,expectedRevision:brief.revision,patch:changes});brief=data.brief;message='Бриф сохранён.';key=null;dirty=false;clearDraft()}
 async function launch(kind,itemIds,refresh=false){await save();key=crypto.randomUUID();const data=await request({action:'launch',id:brief.id,expectedRevision:brief.revision,kind,itemIds,refresh,idempotencyKey:key,provider:capabilities.bb?'bb':'claude'});brief=data.brief;message=data.error||'Запуск сохранён. Здесь появятся его результаты.'}
 async function perform(fn){if(busy)return;busy=true;error='';render();try{await fn()}catch(err){if(err.name!=='AbortError')error=friendlyError(err)}finally{busy=false;render();if(error)root.querySelector('[data-brief-message]')?.scrollIntoView({block:'center'})}}
 root.addEventListener('submit',event=>event.preventDefault(),options);
 root.addEventListener('input',event=>{
  const el=event.target,v=el.value,k=el.dataset.briefKey;if(el.hasAttribute('data-brief-create-goal')){createGoal=v;persistDraft();growFields();return}if(!brief||busy)return;
  if(el.hasAttribute('data-brief-frame'))brief.frame[el.dataset.briefFrame]=v;
  if(el.hasAttribute('data-brief-markets'))brief.frame.targetMarkets=v.split(',').map(s=>s.trim()).filter(Boolean);
  if(el.dataset.briefDirection){const d=brief.directions.find(d=>d.id===el.dataset.briefDirection),core=brief.jobs.find(j=>j.id===d.coreJobId),big=brief.jobs.find(j=>j.id===core.parentId);if(k==='core')core.name=v;else if(k==='big')big.name=v;else if(k==='climb')core.climbReason=v;else d[k]=k==='constraints'?v.split('\n').filter(Boolean):v}
  if(el.dataset.briefCriterion){const c=brief.directions.flatMap(d=>d.criteria).find(c=>c.id===el.dataset.briefCriterion);c[k]=k==='priority'?(v===''?null:Number(v)):k==='threshold'?(v||null):v;c.basis='hypothesis'}
  if(el.dataset.briefItem)brief.items.find(i=>i.id===el.dataset.briefItem)[k]=v;
  if(el.dataset.briefBudget)brief.items.find(i=>i.id===el.dataset.briefBudget).budget[k]=Number(v);
  const total=root.querySelector('[data-brief-total]');if(total)total.textContent=totalText();
  markDirty();growFields();
 },options);
 root.addEventListener('change',event=>{
  const el=event.target;if(!brief||busy)return;markDirty();
  if(el.dataset.briefDependency){brief.items.find(i=>i.id===el.dataset.briefDependency).dependsOn=el.value?[el.value]:[];}
  if(el.dataset.briefSelect){brief.selectedDirectionIds=el.checked?[...new Set([...brief.selectedDirectionIds,el.dataset.briefSelect])]:brief.selectedDirectionIds.filter(id=>id!==el.dataset.briefSelect);rememberFocus(el);render()}
  if(el.dataset.briefModule){const m=modules.find(m=>m.id===el.dataset.briefModule),d=brief.directions.find(d=>d.id===el.dataset.briefTarget);let item=itemFor(d,m);if(!item){item={id:`part-${d.id}-${m.id}`,type:m.id,targetId:d.id,question:m.question,expectedOutcome:m.output,budget:{maxQueries:m.id==='next'?0:6,maxOpenedSources:6,maxAgentCalls:12}};brief.items.push(item)}item.included=el.checked;rememberFocus(el);render()}
  persistDraft();
 },options);
 root.addEventListener('toggle',event=>{if(event.target.open)growFields(event.target)}, {...options,capture:true});
 window.addEventListener('beforeunload',event=>{if(hasUnsavedChanges()){persistDraft();event.preventDefault();event.returnValue=''}},options);
 root.addEventListener('click',event=>{
  const el=event.target.closest('button');if(!el||busy)return;
  if(el.hasAttribute('data-brief-create')){creating=true;listView();root.querySelector('[data-brief-create-goal]')?.focus();return}
  if(el.hasAttribute('data-brief-create-confirm'))return createBrief();
  if(el.hasAttribute('data-brief-create-cancel')){if(createGoal.trim()&&!window.confirm('Отменить создание брифа и удалить черновик?'))return;creating=false;createGoal='';createdDraft=null;key=null;clearDraft();listView();focusAfter('[data-brief-create]');restoreFocus();return}
  if(el.hasAttribute('data-brief-discard')){if(!window.confirm('Удалить локальные правки и загрузить сохранённый бриф?'))return;focusAfter('[data-brief-save]');return perform(async()=>{const data=await request();brief=data.briefs[0];dirty=false;clearDraft();message='Загружен сохранённый бриф.'})}
  if(el.dataset.briefRemove){const id=el.dataset.briefRemove;if(!window.confirm(`Убрать «${brief.directions.find(d=>d.id===id)?.name||'направление'}» из брифа? Результаты прошлых исследований сохранятся. Изменение применится после сохранения.`))return;brief.directions=brief.directions.filter(d=>d.id!==id);brief.items=brief.items.filter(i=>i.targetId!==id);brief.selectedDirectionIds=brief.selectedDirectionIds.filter(x=>x!==id);const used=new Set(brief.directions.map(d=>d.coreJobId));const bigs=new Set(brief.jobs.filter(j=>used.has(j.id)).map(j=>j.parentId));const parents=new Set([...used,...brief.jobs.filter(j=>j.level==='small'&&bigs.has(j.parentId)).map(j=>j.id)]);brief.jobs=brief.jobs.filter(j=>j.level==='big'?bigs.has(j.id):j.level==='micro'?parents.has(j.parentId):parents.has(j.id));dirty=true;focusAfter('[data-brief-add]');render();return}
  if(el.dataset.briefUseDraft){if(dirty&&!window.confirm('Заменить несохранённые правки предложенным вариантом?'))return;const r=brief.runs.find(r=>r.id===el.dataset.briefUseDraft);Object.assign(brief,structuredClone(r.result.draft));brief.selectedDirectionIds=[];brief.items=[];dirty=true;message='Вариант подставлен в редактор. Проверьте и сохраните бриф.';rememberFocus(el);render();return}
  if(el.hasAttribute('data-brief-save')){if(!validate())return;rememberFocus(el);return perform(save)}
  if((el.hasAttribute('data-brief-prepare')||el.hasAttribute('data-brief-scout')||el.hasAttribute('data-brief-launch')||el.dataset.briefLaunchItem)&&!validate())return;
  if(el.hasAttribute('data-brief-prepare')){rememberFocus(el);return perform(()=>launch('prepare',[]))}
  if(el.hasAttribute('data-brief-scout')){rememberFocus(el);return perform(()=>launch('scout',[]))}
  if(el.hasAttribute('data-brief-launch')){rememberFocus(el);return perform(()=>launch('modules',selectedItems().map(i=>i.id)))}
  if(el.dataset.briefLaunchItem){rememberFocus(el);return perform(()=>launch('modules',[el.dataset.briefLaunchItem],true))}
  if(el.hasAttribute('data-brief-refresh')){rememberFocus(el);return perform(async()=>{if(dirty)throw Error('Сначала сохраните правки брифа.');const data=await request();brief=data.briefs[0];message='Состояние обновлено.'})}
  if(el.hasAttribute('data-brief-add')){dirty=true;const suffix=crypto.randomUUID(),coreId='core-'+suffix,bigId='big-'+suffix;brief.jobs.push({id:bigId,name:'',level:'big',parentId:null,performedFully:'no',climbReason:'Более высокая работа включает результаты других решений.',evidenceRefs:[]},{id:coreId,name:'',level:'core',parentId:bigId,performedFully:'hypothesis',climbReason:'',evidenceRefs:[]});brief.directions.push({id:'direction-'+suffix,name:'Новое направление',coreJobId:coreId,context:'',criteria:[],constraints:[],evidenceRefs:[],boundaryRationale:'Гипотеза пользователя; различия в критериях ещё не установлены.',pastHiring:'Неизвестно',unknowns:['Нужны случаи и критерии выбора.']});rememberFocus(el);render()}
 },options);
 root.innerHTML=loadingState({title:'Бриф исследования'});
 try{
  const data=await request();modules=data.modules;capabilities=data.capabilities;list=data.briefs;
  if(id){brief=data.briefs[0];if(!brief)throw Error('Бриф не найден');try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved?.patch){Object.assign(brief,saved.patch);if(saved.revision!==brief.revision)message='Бриф изменён в другом окне. Восстановлен ваш черновик; для сохранения сначала сверьте его с актуальной записью.';brief.revision=saved.revision;dirty=true}}catch{}}
  else{try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved){createGoal=saved.createGoal||'';createdDraft=saved.createdDraft||null;creating=saved.creating||!!createGoal;key=saved.key||null}}catch{}}
  render();
 }catch(err){if(err.name!=='AbortError')root.innerHTML=emptyState({kind:'unavailable',title:'Бриф недоступен',description:friendlyError(err),actions:textLink({label:'Все брифы',href:'#research-brief'})})}
 return {destroy(){persistDraft();destroyed=true;textObserver.disconnect();controller.abort();if(window.ProductResearchBrief===navigationGuard)delete window.ProductResearchBrief}}
}
