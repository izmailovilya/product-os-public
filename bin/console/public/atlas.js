import {productContextSections,renderProductCapability} from './dossier-content.js';
import {mountReferences} from './product-references.js';
import {renderSegmentChecks,renderSegmentContext} from './dossier-content.js';
import {readingList,captureReadingLists,restoreReadingLists} from './reading-list.js';
import {competitorPreview} from './competitor-preview.js';
import {channelsForSegment} from './channel-content.js';
import {mountResearchBrief,mountResearchBriefReading} from './research-brief.js';
import {segmentSupportSummary} from './segment-support.js';
import './ui-components.js';
import {profileFact,renderSegmentCatalog,renderSegmentHierarchy,segmentConditions,renderCustomerProfile,renderCustomerReading,mountCustomerProfiles} from './segment-collection.js';
import {mountSegmentDiscovery} from './segment-discovery.js';
import {renderAudienceIdeas} from './audience-ideas.js';
import {SEGMENT_TOPICS,segmentTopicNav,segmentReading} from './segment-collection.js';
/* Optional, read-only console concept. No writes or second research store. */
(() => {
'use strict'
const mounted=!!document.querySelector('#atlasReadingPage');
const embedded=mounted;
const profileReadingPreview=new URLSearchParams(location.search).get('profile-reading')!=='0';
const reader=document.querySelector('#atlasReadingPage')||document.body;
const tell=data=>window.dispatchEvent(new CustomEvent('atlas:action',{detail:data}));
const $=s=>reader.querySelector(s), e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let briefMount, referencesMount, libraryMount;
let libraryModule;
async function loadLibraryModule(){
 // A transient failed module fetch stays cached in the browser's module map.
 // Retry with a fresh URL once; a full reload can also reset failed dependencies.
 if(!libraryModule)libraryModule=import('./product-library.js').catch(()=>import('./product-library.js?retry='+Date.now())).catch(()=>{libraryModule=null;throw Object.assign(new Error('Библиотека продукта не загрузилась'),{code:'library-module-unavailable'})});
 return libraryModule;
}
let snapshot, registry, syntheses=[], turn=0, researchSummary, discoveryMount, profileMount;
const summary=()=>researchSummary ||= Promise.all([get('/api/research?type=Person&limit=1'),records({type:'SynthesisRevision'})]).then(([r,s])=>{registry=r;syntheses=s}).catch(error=>{researchSummary=null;throw error});
let receiveSnapshot;const initialSnapshot=mounted?(window.__productGalaxySnapshot?Promise.resolve(window.__productGalaxySnapshot):new Promise(resolve=>{receiveSnapshot=resolve})):get('/api/snapshot');
const labels={hypothesis:'Hypothesis',candidate:'Кандидатная принадлежность',validated:'Подтверждено',evidenced:'Есть основания',researched:'Исследовано',unknown:'Неизвестно',not_asked:'Не спрашивали',asked_unanswered:'Без ответа',not_applicable:'Не применимо',ambiguous:'Неоднозначно',conflicting:'Противоречие',completed:'Проведено',scheduled:'Запланировано',confirmed:'Подтверждено',active:'Активно',draft:'Черновик'};
const plain=v=>v===null||v===undefined?'':typeof v==='object'?'См. исходный ответ':String(v);
const proof=r=>(r.evidenceRefs||[]).length?link('source',r.evidenceRefs[0].sourceUnitId,'Исходный ответ →','source'):'';
const state=v=>labels[v]||'Требует проверки', name=r=>r.displayLabel||r.displayName||r.label||r.rawOutcome||'Untitled';
const decode=value=>{try{return decodeURIComponent(value)}catch{return value}};
const href=(kind,id='',tab='')=>'#'+[kind,id,tab].filter(Boolean).map(encodeURIComponent).join('/');
const link=(kind,id,text,cls='button',tab='')=>`<a class="${cls}" href="${href(kind,id,tab)}">${e(text)}</a>`;
const empty=t=>window.OSUI.emptyState({kind:'first-use',title:t});
// A gap inside a reading section is a sentence, not a second heading of the same level.
const sectionGap=t=>window.OSUI.emptyState({kind:'first-use',description:t});
const missing=(title,route='map',label='К сегментам')=>window.OSUI.emptyState({kind:'unavailable',title,description:'Проверьте адрес или откройте список доступных записей.',actions:window.OSUI.textLink({href:'#'+route,label:'← '+label})});
const badge=(t,w=false)=>`<span class="badge ${w?'warn':''}">${e(t)}</span>`;
const head=(k,t,d,action='')=>window.OSUI.pageHeader({title:t,actions:action});
const crumbs=(kind,title)=>embedded?'':`<div class="crumb">${link(kind,'',kind==='map'?'Карта сегментов':kind==='hangar'?'Competitors':'Центр связи','')}<span> / ${e(title)}</span></div>`;

const validSource=path=>typeof path==='string'&&!path.includes('..')&&/^(sources|reports|research)\//.test(path);
function sourceTitle(row){
 const path=row.source, label=row.title||row.label;
 if(label&&label!==path&&label!==row.quote&&label!==row.statement)return label;
 const kinds={'analyze-interviews':'Разбор интервью','deep-research':'Исследование рынка','product-hq':'Обзор исследования','product-status':'Состояние продукта','product-context':'Новые сведения','meetings':'Запись встречи','competitors':'Материал о конкуренте','interviews':'Интервью'};
 const date=path.match(/\d{4}-\d{2}-\d{2}/)?.[0]?.split('-').reverse().join('.');
 const kind=kinds[path.split('/')[1]]||(path.startsWith('reports/')?'Отчёт исследования':'Research material');
 return kind+(date?' · '+date:'');
}
function sourceGroups(rows){const groups=new Map();for(const raw of rows||[]){const row=typeof raw==='string'?{source:raw}:raw;if(!validSource(row?.source))continue;const key=row.source.split('#')[0];const group=groups.get(key)||{...row,quotes:[]};for(const quote of Array.isArray(row.quotes)?row.quotes:[row.quote||row.statement])if(quote&&!group.quotes.includes(quote))group.quotes.push(quote);if(row.title)group.title=row.title;if(row.author)group.author=row.author;groups.set(key,group)}return [...groups.values()]}
const sourceBody=rows=>sourceGroups(rows).map(row=>window.OSUI.sourceEntry({title:sourceTitle(row),author:row.author||'Автор в записи не указан',meta:row.source,quotes:row.quotes,context:row.quotes.length?'':'<p>Привязан документ целиком. Точный фрагмент не указан.</p>',href:'/source?path='+encodeURIComponent(row.source.split('#')[0]),details:`<details data-source-document="${e(row.source.split('#')[0])}"><summary>Читать исходный документ</summary><div data-source-content role="status">Загрузка источника…</div></details>`})).join('');
const sourced=(text,rows,{title='Sources and evidence',notes='',attributes={}}={})=>sourceGroups(rows).length||notes?window.OSUI.sourceNote({text,title,content:notes+(sourceBody(rows)||'<p>No source is linked.</p>'),attributes}):e(text);
// A missing field is a gap, not a sourced claim: the placeholder never carries
// the sources of another statement.
const claim=(value,rows=[],options={},placeholder='Not recorded yet.')=>{const text=String(value??'').trim();return text?sourced(text,rows,options):placeholder};
const source=s=>{const row=typeof s==='string'?{source:s}:s;return validSource(row?.source)?sourced(sourceTitle(row),[row],{attributes:{'data-product-source':row.source}}):''};
const sources=rows=>sourceGroups(rows).map(row=>`<p>${source(row)}</p>`).join('');
async function get(url){const r=await fetch(url);if(!r.ok)throw Error('Не удалось загрузить данные. Обновите страницу.');return r.json()}
async function records(query){let all=[],offset=0,revision;do{const q=new URLSearchParams({...query,limit:'200',offset:String(offset),...(revision!==undefined?{expectedRevision:String(revision)}:{})});const page=await get('/api/research?'+q);revision=page.revision;all.push(...page.records);offset=page.nextOffset}while(offset!==null);return all}
const segments=()=>[...snapshot.galaxy.segments,...snapshot.galaxy.subSegments||[]], competitors=()=>snapshot.galaxy.competitors;
const compsFor=s=>competitors().filter(c=>c.segmentIds.includes(s.id));
const allChannels=()=>snapshot.communications.nodes.filter(n=>n.type==='channel');
const channelsFor=s=>channelsForSegment(s,allChannels(),snapshot.communications.edges);
function searchable(items,render){return window.OSUI.collectionLayout({content:`<div id="results" class="grid">${items.map(x=>`<div class="card os-object-card" data-search="${e(name(x).toLocaleLowerCase())}">${render(x)}</div>`).join('')}</div>${items.length?'':empty('Записи пока не добавлены.')}<div id="noResults" hidden>${window.OSUI.emptyState({kind:'no-results',title:'Совпадений нет',description:'Попробуйте другое название.'})}</div>`})}
const capabilityCard=c=>renderProductCapability(c,sourced);
// Child offering keeps its own pricing and capabilities; it is never merged into root plans.
// One offering is one named object: its name is the only heading of the block and its
// parts are labelled rows. Two headings of one level would read as two peer sections.
function childProductSections(rootId){
  return (snapshot.communications.products||[]).filter(n=>n.parentId===rootId&&n.id!==rootId).map(child=>{
   const data=child.data||{};
   const caps=Object.values(data.capabilities||{}).filter(c=>c?.statement);
   const pricing=typeof data.pricing==='string'?data.pricing:data.pricing?.summary||'';
   const pricingConflict=['mixed','contradicted','conflicting'].includes(data.pricing?.evidenceStatus);
   const pricingEvidence=typeof data.pricing==='object'?data.pricing?.evidence:[];
   if(!caps.length&&!pricing)return '';
   const parts=[];
   if(pricing)parts.push({label:'Pricing and payment',value:`<p>${sourced(pricing,pricingEvidence,{title:'Pricing evidence and payment terms',attributes:{'data-product-pricing-source':true}})}</p>${pricingConflict?window.OSUI.notice({kind:'warning',message:'The sources give different prices. Compare their terms before deciding.'}):''}`});
   if(caps.length)parts.push({label:'Opportunities',value:`<div class="capability-list">${caps.map(capabilityCard).join('')}</div>`});
   return window.OSUI.readingSection({level:3,title:child.label,className:'product-capabilities product-child-offering',attributes:{'data-child-product':child.id},content:`<div class="os-section-stack">${window.OSUI.proseFacts({items:parts})}</div>`});
  }).join('');
}
function product(topic='overview'){
 if(!['overview','terms','goals','positioning','development','actions','references','materials','brief'].includes(topic))return missing('Раздел продукта не найден','product','К обзору продукта');
 const p=snapshot.galaxy.product;if(!p)return empty('Описание продукта ещё не записано.');
 if(topic==='brief')return window.ProductTabs.header(p,'brief',{workspaceName:snapshot.productName})+window.ProductTabs.render('brief')+'<section data-research-brief-reading></section>';
 if(['references','materials'].includes(topic))return window.ProductTabs.header(p,topic,{workspaceName:snapshot.productName})+window.ProductTabs.render(topic,{library:new URLSearchParams(location.hash.split('?')[1]||'').get('library')||''})+`<section data-product-references data-reference-view="${topic}" aria-label="${topic==='materials'?'Материалы продукта':'Референсы продукта'}"></section>`;
 const productNode=snapshot.communications.nodes.find(n=>n.id===p.id),raw=productNode?.data||{},d=p.description||{};
 const pricing=typeof raw.pricing==='string'?raw.pricing:raw.pricing?.summary||raw.pricing?.text||'';
 const pricingConflict=['mixed','contradicted','conflicting'].includes(raw.pricing?.evidenceStatus||raw.pricingEvidenceStatus);
 const pricingEvidence=typeof raw.pricing==='object'?raw.pricing?.evidence:[];

 const capabilities=Object.values(raw.capabilities||{}).filter(c=>c?.statement);
  const sections=[
   {id:'product-description',title:'What the product does',content:window.ProductTabs.description(p)||'<p>Not recorded yet.</p>'},
   ...productContextSections(p),
   {id:'product-audience',title:'For whom',content:`<p>${claim(d.forWhom||raw.market,d.evidence)}</p>`},
   {id:'product-result',title:'Customer outcome',content:`<p>${claim(d.outcome,d.evidence)}</p>`},
   {id:'product-pricing',title:'Pricing and payment',content:`<p>${claim(pricing,pricingEvidence,{title:'Pricing evidence and payment terms',attributes:{'data-product-pricing-source':true}},'Pricing and payment terms have not been recorded.')}</p>${pricingConflict?window.OSUI.notice({kind:'warning',message:'The sources give different prices. Compare their terms before deciding.'}):''}`},
   {id:'product-capabilities',title:'Product capabilities',content:capabilities.length?`<div class="capability-list">${capabilities.map(capabilityCard).join('')}</div>`:sectionGap('Capabilities have not been documented yet.')},
   ...(childProductSections(p.id)?[{id:'product-offerings',title:'Offerings',content:childProductSections(p.id)}]:[]),
   {id:'product-jobs',title:'Jobs the product supports',content:p.jobs?.length?window.ProductTabs.jobs(p.jobs):sectionGap('No linked jobs have been recorded.')},
 ]
 const overview=window.OSUI.detailLayout({header:window.ProductTabs.header(p,topic,{workspaceName:snapshot.productName}),nav:window.ProductTabs.render(topic==='terms'?'overview':topic),content:window.OSUI.readingSections({sections,contentsTitle:'В обзоре продукта',className:'product-reading'})})
 return overview;
}

const respondentRegistry=()=>window.OSUI.textLink({href:'#people',label:'Все респонденты →'})
function map(){
  return renderSegmentCatalog(segments(),{
    emptyContent:empty('No segments yet.'),
    followingContent:renderAudienceIdeas(snapshot.audienceIdeas||[]),
  })
}

async function loadSegmentPeople(s){
 if(s.cohortView){const data=await get('/api/segment-analysis?'+new URLSearchParams({segmentId:s.id}));s.participants=[...new Map(data.selected.cases.flatMap(c=>c.people).map(p=>[p.id,{id:p.id,displayName:p.label,membershipStatus:'candidate'}])).values()];return}
 const ids=new Set([s.id,s.researchSegmentId,...s.archivedResearchSegmentIds||[],...segments().filter(c=>c.parentId===s.id).flatMap(c=>[c.id,c.researchSegmentId])].filter(Boolean))
 const members=(await records({type:'MembershipAssertion'})).filter(m=>ids.has(m.segmentId)&&['candidate','supported'].includes(m.status))
 const byId=new Map(members.map(m=>[m.personId,m]))
 s.participants=(await records({type:'Person'})).filter(p=>byId.has(p.id)).map(p=>({...p,membershipStatus:byId.get(p.id).status}))
}
// A membership carries its own two states: a candidate link and a supported one.
// The general status dictionary has no word for a supported membership, so it must
// not fall back to "Требует проверки" for a link that the materials support.
const membershipState=value=>value==='supported'?'Подтверждённая принадлежность':value==='candidate'?'Кандидатная принадлежность':state(value)
function peopleRows(people){
 if(!people.length)return empty('Участники ещё не связаны с этим сегментом. Они доступны в общем реестре.')
 const candidates=people.every(person=>person.membershipStatus==='candidate')
 const cards=people.map(person=>({html:window.OSUI.summaryCard({
  title:name(person),
  meta:person.membershipStatus&&!candidates?`<p>${e(membershipState(person.membershipStatus))}</p>`:'',
  actions:window.OSUI.button({href:href('person',person.id),label:'Открыть досье →'}),
 })}))
 return (candidates?'<p>Связь этих клиентов с сегментом пока предварительная.</p>':'')+readingList(cards,{className:'rows',pageSize:10})
}


function competitorCard(c,preview=competitorPreview(c)){return window.OSUI.summaryCard({title:name(c),href:href('competitor',c.id),level:2,meta:preview.category?`<p>${e(preview.category)}</p>`:'',content:(preview.summary?`<p>${preview.summaryLabel?'Обещание сервиса: ':''}${e(preview.summary)}</p>`:'')+(preview.summaryNote?`<div class="hangar-research-note"><span>Research note</span><p>${e(preview.summaryNote)}</p></div>`:'')+window.OSUI.proseFacts({items:preview.facts.map(f=>({label:f.label,value:e(f.text)+(f.context?`<p>${e(f.context)}</p>`:'')}))})})}
function groupedAlternatives(items,segmentId){
 const populated=[],unfilled=[];
 for(const competitor of items){
  // The page itself scopes the facts to this segment, so the card does not repeat the segment name.
  const preview=competitorPreview(competitor,[segmentId],{scopedSegmentId:segmentId});
  if(preview.summary||preview.facts.length)populated.push({text:name(competitor),html:competitorCard(competitor,preview)});
  else unfilled.push(competitor);
 }
 // A record without saved facts keeps one action: its name opens the same document as the filled card.
 const row=c=>`<article class="os-alternative-row">${window.OSUI.textLink({href:href('competitor',c.id),label:name(c)})}</article>`;
 const filled=populated.length?`<div class="os-alternatives">${readingList(populated,{className:'os-alternatives-list'})}</div>`:'';
 const without=unfilled.length?window.OSUI.disclosure({title:`Альтернативы без описания и фактов: ${unfilled.length}`,content:`<p>Причины выбора и свойства решений ещё не описаны.</p><div class="os-alternative-rows">${readingList(unfilled.map(c=>({text:name(c),html:row(c)})),{className:'os-alternative-rows'})}</div>`}):'';
 return filled+without;
}
function channelRows(channels,{gap}={}){return channels.length?`<div class="rows">${channels.map(c=>window.OSUI.summaryCard({title:c.label,href:href('channel',c.id),meta:c.status&&c.status!=='hypothesis'?badge(state(c.status),true):'',content:c.data?.tactic?`<p>${e(c.data.tactic)}</p>`:''})).join('')}</div>`:gap?sectionGap(gap):empty('Связанные каналы пока не записаны. Это пробел исследования, а не доказательство отсутствия каналов.')}
let jobGraphMode='motives';
function segmentGraph(s){return window.JobFlow.segmentMarkup(s.id,undefined,{topicNavigation:true})}

function segment(id,tab='overview') {
 const s=segments().find(x=>x.id===id);if(!s)return missing('Segment not found');
 const ps=s.participants||[],cs=compsFor(s),chs=channelsFor(s);
 if(!SEGMENT_TOPICS.some(topic=>topic.id===tab))return missing('Раздел сегмента не найден','segment/'+encodeURIComponent(id),'К обзору сегмента');
 let content='';
 if(tab==='graph')content=`<p class="section-intro">Граф показывает задачи клиентов и связи между ними. Это задачи клиентов, а не список действий исследователя; связи берутся из сохранённых данных.</p>`+segmentGraph(s);
 else if(tab==='checks')content=renderSegmentChecks(s,{reading:true});
 else if(tab==='people'){
  const savedSources=sources(s.sources)
  content=segmentReading([
   ...(s.customerPreviewDemand?[{id:'segment-demand',title:'Данные о спросе',content:profileFact(s.customerPreviewDemand)}]:[]),
  {id:'segment-research-basis',title:'Evidence behind this profile',intro:'Source availability, interview evidence and the age of the findings are assessed separately.',content:segmentSupportSummary(s,{explain:true})+(savedSources?window.OSUI.disclosure({title:'Sources linked to this segment',content:savedSources}):'')},
   {id:'segment-research-materials',title:'Customer research materials',intro:'This dossier brings together customer responses and their sources. Several records can come from the same person.',content:peopleRows(ps)+respondentRegistry()}
  ],{contentsTitle:'In this research'})
 }

  else if(tab==='competitors')content=cs.length?groupedAlternatives(cs,s.id):window.OSUI.emptyState({kind:'first-use',title:'Альтернативы пока не связаны с сегментом',description:'Записи о способах решения появятся здесь, когда их свяжут с этим сегментом.',actions:window.OSUI.textLink({href:'#reports',label:'Посмотреть отчёты исследований →'})});
  else if(tab==='channels'){
   // Two short sections: their headings stay in the body, so the page needs no second contents menu.
   const searchHistory=window.OSUI.readingSection({id:'segment-search-history',title:'Поиск решений в интервью',intro:'Где клиенты узнавали о решениях и что пробовали. Чтение канала и упоминание сервиса сами по себе не означают привлечение клиента или оплату.',content:`<div data-segment-discovery="${e(id)}" aria-label="История каналов из интервью"></div>`})
   const plannedChannels=window.OSUI.readingSection({id:'segment-search-planned',title:'Каналы, запланированные для продукта',intro:'Запланированные каналы продвижения продукта показаны отдельно от истории поиска в интервью.',content:channelRows(chs,{gap:'Запланированных каналов для этого сегмента пока нет. Это пробел исследования, а не доказательство отсутствия каналов.'})+(embedded?window.OSUI.button({label:'Работать с каналами в разделе «Коммуникации» →',attributes:{'data-segment-comms':id}}):'')})
   content=window.OSUI.readingLayout({content:searchHistory+plannedChannels})
  }
 if(tab==='overview')content=profileReadingPreview?renderCustomerReading(s,segments()):renderCustomerProfile(s,segments());
 if(s.catalogRole==='group'&&tab==='overview')return head('',name(s),'Группа клиентов')+renderSegmentHierarchy([],segments().filter(c=>c.customerProfile?.group?.id===s.customerGroup?.id))+`<p>${window.OSUI.textLink({href:href('segment',id,'people'),label:'Материалы группы →'})}</p>`+window.OSUI.textLink({href:'#map',label:'← All segments'});
 const back={href:s.parentId?href('segment',s.parentId):'#map',label:s.parentId?'← '+name(segments().find(p=>p.id===s.parentId)):'← All segments'};
 return `<div class="segment-page">${window.OSUI.pageHeader({title:name(s),description:'',context:'',className:'os-segment-heading',back:window.OSUI.button(back),backTight:true,actions:''})}${segmentTopicNav({segmentId:id,active:tab})}<section class="segment-content" aria-label="${e(SEGMENT_TOPICS.find(topic=>topic.id===tab).label)}">${content}</section></div>`
}
function hangar(){
 const raw=snapshot.communications.nodes.find(n=>n.id===snapshot.galaxy.product?.id)?.data||{};
 const review=raw.competitorReview;
 // Saved review scope only; without it the page does not invent boundaries.
 const scope=review&&typeof review==='object'&&(review.scope||review.limitations)?`<aside class="notes" data-competitor-review><h3>Границы обзора</h3>${review.scope?`<p>${e(review.scope)}</p>`:''}${review.limitations?`<p class="muted">${e(review.limitations)}</p>`:''}${review.asOf?`<p class="muted">Границы проверены на ${e(review.asOf)}.</p>`:''}${source(review.latestScopeSource?{source:review.latestScopeSource}:null)}</aside>`:'';
 return head('02 / Конкуренты','Competitors and alternatives','Какие продукты, поставщики и способы решения встречаются в исследовании.')+scope+searchable(competitors(),competitorCard)}
async function segmentJob(id,segmentId){
 const scopes=segments();
 const owners=scopes.filter(segment=>segment.jobs?.some(job=>job.id===id));
 const segment=segmentId?scopes.find(item=>item.id===segmentId):owners.length===1?owners[0]:null;
 const {nodes,edges}=snapshot.communications;
 const byId=new Map(nodes.filter(node=>node.status!=='dropped'&&!node.data?.retired&&!node.data?.excludedFromWorkingInputs).map(node=>[node.id,node]));
 const job=byId.get(id);
 const active=edges.filter(edge=>edge.status!=='dropped'&&!edge.data?.supersededAt&&byId.has(edge.from)&&byId.has(edge.to));
 const references=row=>{
  if(row.evidence?.length)return row.evidence;
  const source=row.source;
  return validSource(source)||/^https?:\/\//i.test(source||'')?[{source,usable:false}]:[];
 };
 let record,common,warning='';
 if(segment){
  try{
   ({common}=await get('/api/segment-jobs?'+new URLSearchParams({segmentId:segment.id})));
   record=common.jobs.find(item=>item.id===id);
   if(!record)warning='Эта работа не входит в сохранённый граф сегмента.';
  }catch{warning='Не удалось загрузить граф сегмента. Показаны доступные сведения о работе.'}
 }else if(segmentId)warning='Сегмент по ссылке не найден.';
 if(!record){
  if(job?.type!=='job')return missing('Работа не найдена',segment?'segment/'+encodeURIComponent(segment.id)+'/graph':'map',segment?'Back to the segment graph':'К сегментам');
  const saved=segment?.jobs.find(item=>item.id===id);
  const criteria=saved?.criteria||active.filter(edge=>edge.from===id&&edge.type==='judged_by').map(edge=>byId.get(edge.to))
   .filter(criterion=>criterion.type==='criterion'&&(!criterion.data?.segmentId||criterion.data.segmentId===segment?.id));
  record={...job,...saved,evidence:references(saved?.evidence?.length?saved:job),criteria:criteria.map(criterion=>({...criterion,level:criterion.level||criterion.data?.level,evidence:references(criterion)}))};
  common={jobs:nodes.filter(item=>item.type==='job'&&byId.has(item.id)),relations:active.filter(edge=>!edge.segmentId&&!edge.data?.segmentId)};
 }
 const relationNames={in_order_to:['Чтобы','Работа для этой цели'],part_of:['Часть работы','Составная работа'],precedes:['Следующая работа','Предыдущая работа'],depends_on:['Зависит от','Зависимая работа'],conditional:['При условии','Связь с условием']};
 const relatedJobs=new Map(common.jobs.map(item=>[item.id,item]));
 const relationLinks=common.relations.flatMap(edge=>{
  const names=relationNames[edge.kind||edge.type],outgoing=edge.from===id;
  if(!names||!outgoing&&edge.to!==id)return [];
  const other=relatedJobs.get(outgoing?edge.to:edge.from);
  if(!other)return [];
  return [{relation:names[outgoing?0:1],label:other.label,href:'#job/'+encodeURIComponent(other.id)+(segment?'?segment='+encodeURIComponent(segment.id):''),condition:edge.data?.condition||edge.condition||'',evidence:references(edge)}];
 });
 const details=window.JobFlow.jobMarkup({...record,contextRecord:record.contextRecord||{evidence:[]},relationLinks,detailHref:''});
 return window.OSUI.pageHeader({title:record.label})+(warning?window.OSUI.notice({kind:'warning',message:warning}):'')+
  window.OSUI.readingLayout({content:details});
}
function competitor(id){const c=competitors().find(c=>c.id===id);if(!c)return missing('Competitor not found','hangar','Back to competitors');return crumbs('hangar',name(c))+head('Альтернатива',name(c),c.landingBigJob||'Описание ещё не заполнено.',embedded?`<button class="button" data-full-competitor="${e(id)}">Полное досье и действия</button>`:'')+`<div class="split"><div><section class="section"><h2>В каких сегментах встречается</h2><div class="rows">${segments().filter(s=>c.segmentIds.includes(s.id)).map(s=>`<div class="row"><div><h3>${e(name(s))}</h3><p>${e(c.hiredFacts?.find(f=>f.segmentId===s.id)?.whyHired||'Причина выбора пока не описана.')}</p></div>${link('segment',s.id,'В сегмент →')}</div>`).join('')||empty('Связей с сегментами пока нет.')}</div></section><section><h2>Terms found in research</h2><p>${e(typeof c.pricing==='string'&&c.pricing||'Условия пока не описаны.')}</p><p class="muted">Это сохранённые сведения, а не проверка сегодняшних цен.</p></section></div><aside class="notes"><h3>Основания и пробелы</h3>${source(c.source)}<p>${e(c.researchGaps?.filter(x=>typeof x==='string').join(' · ')||'Полноту сведений нужно оценивать по источникам.')}</p></aside></div>`}
function comms(){return head('03 / Центр связи','Коммуникации и каналы','Где встретить людей из сегмента и что им объяснить. Связи показываем только там, где они записаны.')+`<div class="section notes"><h3>От сегмента — к коммуникации</h3><p>Откройте канал, чтобы увидеть связанные сегменты и сохранённую идею сообщения. Гипотеза канала не означает, что через него уже приходили клиенты.</p></div>`+channelRows(allChannels())}
function channel(id){const c=allChannels().find(c=>c.id===id);if(!c)return empty('Канал не найден.');const ss=segments().filter(s=>channelsFor(s).some(x=>x.id===id));return crumbs('comms',c.label)+head('Канал коммуникации',c.label,'Сохранённые сведения и гипотезы из исследования.')+`<div class="split"><div><section class="section"><h2>Как использовать</h2><p>${e(c.data?.tactic||'Тактика ещё не описана.')}</p></section><section><h2>Что объяснить аудитории</h2><p>${e(c.data?.hook||c.data?.description||'Сообщение ещё не сформулировано.')}</p></section></div><aside class="notes"><h3>Для каких сегментов</h3>${ss.map(s=>link('segment',s.id,name(s),'source')).join('<br>')||'<p>Связи ещё не записаны.</p>'}${source(c.source)}</aside></div>`}
async function person(id){const rs=await records({personId:id}),p=rs.find(r=>r.id===id&&r.type==='Person');if(!p)return missing('Респондент не найден','people','К респондентам');const jobs=rs.filter(r=>r.type==='JobInstance'),orgs=rs.filter(r=>r.type==='Organization'),sessions=rs.filter(r=>r.type==='Session');return crumbs('map','Участник исследования')+head('Индивидуальное досье',name(p),orgs.map(name).join(' · ')||'Компания не указана.')+`<div class="split"><div><section class="section"><h2>Работы участника</h2>${jobs.map(j=>`<article class="rows"><div class="row"><div><h3>${e(j.rawOutcome)}</h3><details><summary>Критерии и исходные ответы</summary>${rs.filter(r=>r.type==='CriterionObservation'&&r.jobInstanceId===j.id).map(c=>`<p>${e(c.raw||c.rawText||c.rawWording||c.label||'Формулировка не указана')}</p>${proof(c)}`).join('')||'<p>Критерии пока не записаны.</p>'}${rs.filter(r=>r.type==='Assertion'&&r.subject?.id===j.id).map(a=>`<blockquote>${e(plain(a.raw??a.rawText??a.rawWording??a.value??state(a.state)))}</blockquote>${proof(a)}`).join('')}</details></div></div></article>`).join('')||empty('Работы ещё не извлечены.')}</section><section><h2>Принадлежность к сегментам</h2>${segments().filter(s=>s.participants?.some(x=>x.id===id)).map(s=>link('segment',s.id,name(s),'source')).join('<br>')||empty('Пока не распределён по сегментам.')}</section></div><aside><section class="notes section"><h3>Встречи</h3>${sessions.map(s=>`<p>${e(state(s.status))}<br><small>Дата: ${e(s.time?.date||'не указана')}</small></p>`).join('')||'<p>Встречи ещё не записаны.</p>'}</section><h3>Оригиналы</h3>${sources(rs.flatMap(r=>r.evidenceRefs||[]).map(r=>rs.find(x=>x.id===r.sourceUnitId)).filter(Boolean))}<p class="muted">Это краткий просмотр досье в концепте. Полная проверка источников и история исправлений остаются в прежней версии.</p><a href="/" class="button">Полная консоль →</a></aside></div>`}
function references(){return head('Визуальное направление','Спокойный рабочий атлас','Метафоры остаются в структуре навигации. Содержание читается как рабочий документ.')+`<div class="reference"><h2>Steep — пространство для чтения</h2><p>Светлая поверхность, свободные интервалы и заметная иерархия текста.</p><a href="https://styles.refero.design/style/75fdb89f-ca64-41b3-af36-7a78bd09448e" target="_blank" rel="noopener">Референс на Refero ↗</a></div><div class="reference"><h2>Linear — сдержанная геометрия</h2><p>Чёткие границы разделов, минимум декора и последовательные компоненты.</p><a href="https://styles.refero.design/style/90ce5883-bb24-4466-93f7-801cd617b0d1" target="_blank" rel="noopener">Референс на Refero ↗</a></div><div class="reference"><h2>Mercury — редкий цветовой акцент</h2><p>Цвет помогает найти действие. Типографика задаёт основную иерархию.</p><a href="https://styles.refero.design/style/3172cd4d-118a-4a16-a259-6b634d32322e" target="_blank" rel="noopener">Референс на Refero ↗</a></div>`}
async function exactSource(id){const d=await get('/api/research/source?id='+encodeURIComponent(id));return head('Основания','Исходный ответ','Фрагмент источника с соседними строками. Нумерация соответствует оригиналу.')+`<div class="rows">${d.context.map(x=>`<div class="row"><small>${x.line}</small><p>${e(x.text)}</p></div>`).join('')}</div>`+source(d.document?.path)}
function disposeDiscovery(){briefMount?.destroy();briefMount=null;discoveryMount?.destroy();discoveryMount=null;profileMount?.destroy();profileMount=null}
let behaviorStyles=null;
function loadBehaviorStyles(){
 if(behaviorStyles)return behaviorStyles;
 behaviorStyles=new Promise((resolve,reject)=>{
  const link=document.createElement('link');link.rel='stylesheet';link.href='/user-behavior.css?v=20261120-choice-state';link.dataset.behaviorStyles='';
  link.onload=()=>{document.querySelectorAll('link[rel="stylesheet"][href*="/user-behavior.css"]:not([data-behavior-styles])').forEach(old=>old.remove());resolve()};
  link.onerror=()=>{link.remove();behaviorStyles=null;reject(Error('Не удалось загрузить оформление разбора. Повторите переход.'))};
  document.head.append(link);
 });
 return behaviorStyles;
}
let displayedWeek=null;
async function render(saved,{withinQuestion=false}={}){
 libraryMount?.destroy();libraryMount=null;referencesMount?.destroy();referencesMount=null;
 if(saved?.graphMode)jobGraphMode=saved.graphMode;
 const seq=++turn;
 disposeDiscovery();
 try{
  const [kind='map',id='',tab='overview']=(window.AtlasRouteState.read().route.split('?')[0]||'product').split('/').map(decode);
  const group=['segment','person','people'].includes(kind)?'map':kind==='competitor'?'hangar':kind==='channel'?'comms':kind;
  document.querySelectorAll('[data-nav]').forEach(a=>a.setAttribute('aria-current',a.dataset.nav===group?'page':'false'));
  if(!snapshot)return;

  if(kind==='segment'&&tab==='people'){const selected=segments().find(s=>s.id===id);if(selected)await loadSegmentPeople(selected);}
  const productJobs = kind === 'product-jobs' ? await import('./product-jobs.js') : null;
  if(kind==='behavior'){
    const main=$('#main'), existing=withinQuestion&&main.querySelector('.bh-workbench');
    if(!existing)main.innerHTML=window.OSUI.loadingState({label:'Загружаем недели и разборы…'});
    const [{renderBehavior,activateConversation,fetchWeek}]=await Promise.all([import('./user-behavior.js'),loadBehaviorStyles()]);
    if(seq!==turn)return;
    const loadWeek=async week=>{
      if(existing&&displayedWeek&&(!week||displayedWeek.current?.end===week))return displayedWeek;
      const model=await fetchWeek(week);
      if(seq===turn)displayedWeek=model;
      return model;
    };
    const html=await renderBehavior(window.AtlasRouteState.read().route,{loadWeek});
    if(seq!==turn)return;
    if(existing){
      const template=document.createElement('template');
      template.innerHTML=html;
      const next=template.content.querySelector('.bh-workbench');
      if(next){
        const focused=document.activeElement, href=existing.contains(focused)&&focused.getAttribute('href');
        const list=href&&focused.closest('#bh-observation-list,#bh-conversation-list');
        const scroll=reader.scrollTop;
        existing.replaceWith(next);
        activateConversation(next);
        reader.scrollTop=scroll;
        if(href){
          const target=[...next.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===href&&a.getClientRects().length);
          const picker=list&&next.querySelector('[aria-controls="'+list.id+'"]');
          if(target)target.focus({preventScroll:true});
          else if(picker?.getClientRects().length){
            picker.focus({preventScroll:true});
            picker.scrollIntoView({block:'nearest',inline:'nearest'});
          }
        }
        return;
      }
    }
    main.innerHTML=html;activateConversation(main);
    return;
  }
  const html=productJobs ? await productJobs.renderJobs(snapshot.galaxy.product.id, window.AtlasRouteState.read().route, JSON.stringify([snapshot.workspace,snapshot.graphStatus?.mtime])) : kind==='library'?'<section data-product-library aria-label="Product library"></section>':kind==='jobs'?head('','Job map','')+window.JobFlow.strategicMarkup(snapshot.galaxy.product.id,undefined,{versionKey:snapshot.graphStatus?.mtime?JSON.stringify([snapshot.workspace,snapshot.graphStatus.mtime]):''}):kind==='research-brief'?'<div data-research-brief></div>':kind==='job'?await segmentJob(id,new URLSearchParams(location.hash.split('?')[1]||'').get('segment')):kind==='product'?product(id||'overview'):kind==='segment'?segment(id,tab):kind==='hangar'?hangar():kind==='competitor'?competitor(id):kind==='comms'?comms():kind==='channel'?channel(id):kind==='person'?await person(id):kind==='source'?await exactSource(id):kind==='people'?head('Реестр','Все респонденты','Включая людей, пока не связанных с сегментами.')+peopleRows(await records({type:'Person'})):kind==='references'?references():map();
  if(seq!==turn)return;
  $('#main').innerHTML=window.OSUI.detailLayout({content:html});
  if(productJobs) productJobs.activateScreen(reader);
  profileMount=mountCustomerProfiles(reader);
  const versionKey=JSON.stringify([snapshot.workspace,snapshot.graphStatus?.mtime||'',snapshot.graphStatus?.state||'',snapshot.researchRevision??0]);
  const libraryElement=$('[data-product-library]');
  if(libraryElement){
   const {mountLibrary}=await loadLibraryModule();
   if(seq!==turn)return;
   const q=new URLSearchParams(location.hash.split('?')[1]||'');
   const filtersOpen=Boolean(saved?.filtersOpen),page=Number(q.get('page'))||1;
   libraryMount=mountLibrary(libraryElement,{
    productId:snapshot.galaxy.product.id,versionKey,product:snapshot.galaxy.product,workspaceName:snapshot.productName,topic:id,
    state:{
     interfaceItem:q.get('item')||'',interfaceCase:q.get('case')||'',interfaceGroup:q.get('group')||'',
     filtersOpen,library:q.get('library')||'',profile:q.get('profile')||'',page,card:id==='references'&&tab!=='overview'?tab:'',
     track:q.get('track')||'',competitor:q.get('competitor')||'',q:q.get('q')||'',
     designElementView:q.get('view')==='elements',
     designElements:{element:q.get('element')||'',step:q.get('step')||'',category:q.get('category')||'',status:q.get('status')||'',role:q.get('role')||'',page,filtersOpen},
    },
    navigate:(route,options)=>embedded&&window.AtlasNavigation?window.AtlasNavigation.navigate(route,options):location.hash=route,
   });
   await libraryMount.ready;
   if(seq!==turn)return;
  }
  const referencesElement=libraryElement?null:$('[data-product-references]');
  if(referencesElement){const q=new URLSearchParams(location.hash.split('?')[1]||'');referencesMount=mountReferences(referencesElement,{productId:snapshot.galaxy.product.id,versionKey,view:referencesElement.dataset.referenceView,state:{filtersOpen:Boolean(saved?.filtersOpen),library:q.get('library')||'',q:q.get('q')||'',track:q.get('track')||'',competitor:q.get('competitor')||'',page:Number(q.get('page'))||1,card:decode(window.AtlasRouteState.read().route.split('?')[0].split('/')[2]||'')},navigate:(route,options)=>embedded&&window.AtlasNavigation?window.AtlasNavigation.navigate(route,options):location.hash=route});await referencesMount.ready;if(seq!==turn)return;}
  const briefReading=$('[data-research-brief-reading]');
  if(briefReading){const mounted=await mountResearchBriefReading(briefReading,{id:tab==='overview'?'':tab,product:snapshot.galaxy.product});if(seq!==turn){mounted.destroy();return}briefMount=mounted;}
  const briefElement=$('[data-research-brief]');
  if(briefElement){const mounted=await mountResearchBrief(briefElement,{id,snapshot});if(seq!==turn){mounted.destroy();return}briefMount=mounted;}
  const discoveryElement=$('[data-segment-discovery]');
  if(discoveryElement){
   const selectedSegment=segments().find(segment=>segment.id===discoveryElement.dataset.segmentDiscovery);
   if(selectedSegment)discoveryMount=mountSegmentDiscovery(discoveryElement,selectedSegment,{workspace:snapshot.workspace,retain:Boolean(saved),openEvents:saved?.discoveryDetails||[],onReady(){if(seq===turn&&saved)reader.scrollTop=saved.scroll||0}});
  }
  if(embedded)tell({action:'presentation',view:kind==='product'?'product':'map',route:location.hash.slice(1)});
  reader.scrollTop=0;
  if(kind==='product'&&id==='terms')document.getElementById('product-pricing')?.scrollIntoView();
  if(!mounted)$('#main').focus({preventScroll:true});
 }catch(err){if(seq===turn){disposeDiscovery();$('#main').innerHTML=err.code==='library-module-unavailable'?window.OSUI.emptyState({kind:'unavailable',title:err.message,description:'Не удалось загрузить интерфейс. Перезагрузите страницу, чтобы повторить попытку.',actions:window.OSUI.button({label:'Перезагрузить страницу',variant:'primary',attributes:{'data-library-reload':''}})}):window.OSUI.notice({kind:'error',message:err.message})}}
}
window.AtlasContent={
 render,ready:false,
 async update(value){const previous=snapshot;const changed=JSON.stringify([snapshot?.productName,snapshot?.galaxy,snapshot?.communications,snapshot?.researchRevision,snapshot?.audienceIdeas])!==JSON.stringify([value?.productName,value?.galaxy,value?.communications,value?.researchRevision,value?.audienceIdeas]);snapshot=value;if(window.AtlasRouteState.read().kind==='jobs'&&reader.querySelector('[data-strategic-job-map]')&&previous?.workspace===value.workspace&&previous?.galaxy?.product?.id===value.galaxy?.product?.id&&previous?.graphStatus?.mtime===value.graphStatus?.mtime)return;if(window.AtlasRouteState.read().kind==='research-brief'&&briefMount)return;if(receiveSnapshot){receiveSnapshot(value);receiveSnapshot=null;return}const catalogueChanged=['library','product-jobs'].includes(window.AtlasRouteState.read().kind)&&(previous?.workspace!==value.workspace||previous?.graphStatus?.mtime!==value.graphStatus?.mtime||previous?.graphStatus?.state!==value.graphStatus?.state);if(!changed&&!catalogueChanged&&window.AtlasRouteState.read().kind!=='jobs')return;researchSummary=null;if(!reader.hidden){const saved=this.capture();await render(saved);this.restore(saved)}},
 capture:()=>({filtersOpen:Boolean(reader.querySelector('.os-filter-disclosure')?.open),readingLists:captureReadingLists(reader),scroll:reader.scrollTop,graphMode:jobGraphMode,discoveryDetails:[...reader.querySelectorAll('[data-discovery-event]')].filter(el=>el.querySelector('details')?.open).map(el=>el.dataset.discoveryEvent),details:[...reader.querySelectorAll('details')].flatMap((el,index)=>el.matches('.os-filter-disclosure')?[]:[{index,open:el.open}])}),
 restore(value){restoreReadingLists(reader,value?.readingLists);if(value?.graphMode)jobGraphMode=value.graphMode;for(const item of value?.details||[]){const el=reader.querySelectorAll('details')[item.index];if(el&&!el.matches('.os-filter-disclosure'))el.open=item.open}const filters=reader.querySelector('.os-filter-disclosure');if(filters)filters.open=Boolean(value?.filtersOpen);reader.scrollTop=value?.scroll||0},
 unmount(){turn++;displayedWeek=null;libraryMount?.destroy();libraryMount=null;referencesMount?.destroy();referencesMount=null;disposeDiscovery();reader.hidden=true;$('#main').replaceChildren();document.querySelector('.product-source-dialog[open]')?.close()}
};
document.addEventListener('toggle',async event=>{
 const details=event.target;if(!details.matches?.('[data-source-document]')||!details.open||details.dataset.loaded)return
 details.dataset.loaded='true';const body=details.querySelector('[data-source-content]')
 try{const response=await fetch('/source?path='+encodeURIComponent(details.dataset.sourceDocument));if(!response.ok)throw Error('Источник не удалось загрузить. Закройте и откройте текст для повторной попытки.');let text=await response.text();if(response.headers.get('content-type')?.includes('text/html')){const doc=new DOMParser().parseFromString(text,'text/html');doc.querySelector('.back')?.remove();text=doc.querySelector('main')?.textContent||doc.body.textContent}if(body.isConnected)body.innerHTML=`<pre>${e(text)}</pre>`}catch(error){delete details.dataset.loaded;if(body.isConnected)body.textContent=error.message}
},true);
reader.addEventListener('click',async event=>{
 if(event.target.closest('[data-library-reload]'))return location.reload();
 const productTab=event.target.closest('[data-product-tab]');if(productTab){const route=productTab.dataset.productRoute||'product/'+productTab.dataset.productTab;if(embedded)tell({action:'navigate',route});else location.hash=route;return}
 if(event.target.closest('[data-manage-products]')){tell({action:'manage-products'});return}
 const mode=event.target.closest('[data-graph-mode]');if(mode){jobGraphMode=mode.dataset.graphMode;render();return}
 if(!embedded)return;
 const comms=event.target.closest('[data-segment-comms]');if(comms){tell({action:'navigate',route:'communications?segment='+encodeURIComponent(comms.dataset.segmentComms)});return}
 const jobButton=event.target.closest('[data-full-job]');
 if(jobButton&&embedded){tell({action:'navigate',route:'job/'+encodeURIComponent(jobButton.dataset.fullJob)+'?segment='+encodeURIComponent(decodeURIComponent(location.hash.split('/')[1]||''))});return}
 if(jobButton){
  const id=jobButton.dataset.fullJob,job=snapshot.communications.nodes.find(n=>n.id===id),segmentId=decodeURIComponent(location.hash.split('/')[1]||''),seg=segments().find(s=>s.id===segmentId),j=seg?.jobs.find(j=>j.id===id)||job;
  if(!j)return;const d=document.createElement('dialog');d.className='atlas-job-detail os-dialog';d.setAttribute('aria-label','Детали работы сегмента');
  const criteria=j.criteria||snapshot.communications.edges.filter(r=>r.from===id&&r.type==='judged_by').map(r=>snapshot.communications.nodes.find(n=>n.id===r.to)).filter(Boolean);
  d.innerHTML=`<button class="button" data-close-job>Закрыть</button><h2>${e(j.label)}</h2><h3>Context</h3><p>${sourced(j.context||job?.data?.context||'Контекст ещё не описан.',j.evidence?.length?j.evidence:[job?.source].filter(Boolean))}</p><h3>Success criteria</h3>${criteria.length?`<ul>${criteria.map(c=>`<li>${sourced(c.label,c.evidence?.length?c.evidence:[c.source].filter(Boolean))}${c.level?`<p>${e(c.level)}</p>`:''}</li>`).join('')}</ul>`:'<p>Критерии ещё не записаны.</p>'}`;
  document.body.append(d);const controller=window.OSUI.dialog(d);d.querySelector('[data-close-job]').onclick=()=>controller.close();d.addEventListener('close',()=>d.remove());controller.open(jobButton);return;
 }
 const full=event.target.closest('[data-full-product],[data-full-segment],[data-full-competitor]');
 if(full){tell({action:'full',kind:full.dataset.fullProduct?'product':full.dataset.fullJob?'job':full.dataset.fullSegment?'segment':'competitor',id:full.dataset.fullProduct||full.dataset.fullJob||full.dataset.fullSegment||full.dataset.fullCompetitor});return}
 const a=event.target.closest('a[href^="#"]');if(!a)return;
 const [kind,id,tab]=(a.getAttribute('href').slice(1)).split('/').map(decode);
 if(kind==='person'){event.preventDefault();tell({action:'person',id})}
 else if(kind==='people'){event.preventDefault();tell({action:'people'})}
 else if(kind==='comms'){event.preventDefault();tell({action:'communications',segmentId:kind==='segment'?id:undefined})}
});
if(!mounted)window.addEventListener('hashchange',render);
window.addEventListener('product-galaxy:ready',event=>window.AtlasContent.update(event.detail.snapshot));
(async()=>{try{snapshot=await initialSnapshot;const workspace=$('#workspace');if(workspace)workspace.textContent=snapshot.productName;if(!mounted)await render();window.AtlasContent.ready=true;window.dispatchEvent(new CustomEvent('atlas:ready'))}catch(err){$('#main').innerHTML=`<p class="error" role="alert">${e(err.message)}</p>`}})();
})();
