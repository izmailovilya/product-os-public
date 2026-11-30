import {customerEvidenceStatus,customerEvidenceContent} from './customer-evidence.js'
import {segmentSupportSummary} from './segment-support.js'
import {escapeHTML as e,textLink,sourceText,mountSourcePreviews,readingSection,readingLayout,readingSections,summaryCard,disclosure,topicNav,pageHeader,collectionLayout} from './ui-components.js'
const name=s=>s.displayLabel||s.label,href=s=>'#segment/'+encodeURIComponent(s.id)
const basis={hypothesis:'Гипотеза',team:'Со слов команды',research:'По материалам исследования',unknown:'Пока неизвестно'}
const visible=s=>s.catalogRole!=='group'&&(!s.parameterView||s.customerProfile)
const refLink=ref=>/^https?:\/\//.test(ref)?ref:(/^(sources|reports|research|segments)\//.test(ref)||ref==='PRODUCT.md')?'/source?path='+encodeURIComponent(ref):null
export function profileFact(f,{empty='Пока не описано',label='Основание утверждения'}={}){
 if(!f)return `<p class="os-customer-unknown">${e(empty)}</p>`
 return `<p class="os-customer-fact">${sourceText({text:f.text,attributes:{'data-customer-fact':JSON.stringify(f)}})}</p>`
}
const factList=(facts,label)=>facts?.length?`<ul class="os-customer-facts">${facts.map(f=>`<li>${profileFact(f,{label})}</li>`).join('')}</ul>`:'<p class="os-customer-unknown">Пока не описано</p>'
export function segmentConditions(s){return s.customerProfile?.whySeparate?.text||s.description||s.definition||s.context||''}
function childRows(s,all){const children=all.filter(c=>c.parentId===s.id&&visible(c));return children.length?`<section class="os-customer-children"><h3>Подсегменты</h3><ul>${children.map(c=>`<li data-hierarchy-search="${e((name(c)+' '+segmentConditions(c)).toLocaleLowerCase())}"><div>${textLink({href:href(c),label:name(c)})}${customerEvidenceStatus(c)}</div>${c.customerProfile?profileFact(c.customerProfile.whySeparate,{label:'Почему выделен подсегмент: '+name(c)}):`<p>${e(segmentConditions(c))}</p>`}</li>`).join('')}</ul></section>`:''}
function legacyFact(f){
 if(!f?.label)return null
 return {text:f.label,basis:f.status==='hypothesis'?'hypothesis':'unknown',sourceRefs:(f.evidence||[]).map(item=>item.source).filter(Boolean)}
}
function card(s,all){
 const p=s.customerProfile
 const description=p?.summary||p?.context
 const job=p?.primaryJob||legacyFact(s.jobs?.[0])
 const criteria=p?.successCriteria?.length?p.successCriteria:(s.jobs?.[0]?.criteria||[]).map(legacyFact).filter(Boolean)
 const other=p?.otherJobs?.length?p.otherJobs:(s.jobs||[]).slice(1).map(legacyFact).filter(Boolean)
 const ownSearch=[name(s),description?.text,p?.context?.text,job?.text,...criteria.map(f=>f.text),...other.map(f=>f.text)].filter(Boolean).join(' ').toLocaleLowerCase()
 const children=all.filter(c=>c.parentId===s.id&&visible(c))
 const search=[ownSearch,...children.map(c=>name(c)+' '+segmentConditions(c))].join(' ').toLocaleLowerCase()
 const observed=p?.context?.basis==='research'&&p.context.text!==description?.text?p.context:null
 const support=s.interviewSupport
 const people=support?.state==='supported'&&!support.stale&&!support.conflicting&&s.status!=='contradicted'?(support.respondents||[]).filter(person=>person.personId):[]
 const intro=description?profileFact({...description,observation:observed,people:people.map(({personId,displayName})=>({personId,displayName}))}):'<p>'+e(s.description||s.definition||s.context||'Описание пока не заполнено.')+'</p>'
 const blocks='<div class="os-customer-preview"><section><h3>Задача</h3>'+profileFact(job,{empty:'Задачу предстоит уточнить.'})+'</section><section><h3>Критерии успеха</h3>'+factList(criteria,'Критерии успеха')+'</section>'+
  (other.length?'<section><h3>Соседние задачи</h3>'+factList(other,'Соседние задачи')+'</section>':'')+'</div>'
 return summaryCard({title:name(s),href:href(s),level:2,className:'os-customer-card',attributes:{'data-segment-basis':(['evidenced','validated'].includes(s.status)||(support?.state==='supported'&&!support.stale&&!support.conflicting))?'supported':'hypothesis','data-search':search,'data-hierarchy-own-search':ownSearch},content:intro+blocks+childRows(s,all)})
}
export function renderSegmentHierarchy(roots,all=roots,{groupResearchHref=id=>'#segment/'+encodeURIComponent(id)+'/people'}={}){
 const items=all.filter(visible),groups=new Map()
 for(const s of all.filter(s=>s.catalogRole==='group')){const g=s.customerGroup||{id:s.id,label:name(s)};groups.set(g.id,{...g,legacyId:s.id,items:[]})}
 for(const s of items){if(items.some(p=>p.id===s.parentId))continue;const parent=all.find(p=>p.id===s.parentId),g=s.customerProfile?.group||parent?.customerGroup||{id:'other-customers',label:'Клиенты без группы'};if(!groups.has(g.id))groups.set(g.id,{...g,items:[]});groups.get(g.id).items.push(s)}
 return [...groups.values()].map(g=>{
  const research=g.legacyId&&groupResearchHref(g.legacyId)
  return `<section class="os-customer-group" data-search-group><header><h2>${e(g.label)}</h2>${research?textLink({href:research,label:'Исследование группы'}):''}</header>${g.items.sort((a,b)=>(a.catalogOrder??999)-(b.catalogOrder??999)).map(s=>card(s,all)).join('')||'<p class="os-customer-unknown">Сегменты этой группы ещё не описаны.</p>'}</section>`
 }).join('')
}
export function renderSegmentCatalog(all,{title='Сегменты',emptyContent='',followingContent='',groupResearchHref}={}){
 const roots=all.filter(s=>!s.parentId)
 const scope=roots.length?'<p class="os-secondary-text">Описания включают гипотезы и открытые вопросы.</p>':''
 const content=scope+'<div id="results">'+renderSegmentHierarchy(roots,all,{groupResearchHref})+'</div>'+
  (roots.length?'':emptyContent)+followingContent
 return '<div class="customer-catalog">'+pageHeader({title})+collectionLayout({content})+'</div>'
}
export function renderCustomerProfile(s,all=[]){
 const p=s.customerProfile
 if(!p)return `<section class="os-customer-empty"><h2>Профиль клиентов ещё не собран</h2><p>Нужно описать их практику, задачи, выбор продукта и критерии успеха. Сохранённые материалы доступны во вкладке «Исследование».</p></section>`
 const block=(title,f)=>`<section><h2>${e(title)}</h2>${profileFact(f,{label:'Основание: '+title})}</section>`
 return `<div class="os-customer-profile"><div class="os-customer-intro">${customerEvidenceStatus(s)}${profileFact(p.summary)}${profileFact(p.context)}</div><div class="os-customer-sections">${block('Как узнать этих клиентов',p.recognition)}${block('Почему выделяем отдельно',p.whySeparate)}</div><section class="os-customer-value"><h2>Задачи и ценность продукта</h2><div class="os-customer-preview"><section><h3>Основная задача</h3>${profileFact(p.primaryJob)}</section><section><h3>Критерии успеха</h3>${factList(p.successCriteria,'Основание критерия')}</section><section><h3>Другие задачи клиента</h3>${factList(p.otherJobs,'Основание задачи')}</section></div>${block('Как помогает продукт',p.productFit)}</section><section><h2>Как приходят и остаются</h2><ol class="os-customer-journey">${[['trigger','Повод искать'],['discovery','Где узнают'],['firstUse','Первая проба'],['purchase','Решение об оплате'],['retention','Почему возвращаются']].map(([key,title])=>`<li><h3>${title}</h3>${profileFact(p.journey[key],{label:'Основание: '+title})}</li>`).join('')}</ol></section><section><h2>Кто участвует в выборе</h2><div class="os-customer-preview">${[['user','Пользуется'],['decisionMaker','Выбирает'],['payer','Платит']].map(([key,title])=>`<section><h3>${title}</h3>${profileFact(p.roles[key],{label:'Основание роли: '+title})}</section>`).join('')}</div></section>${block('Чем решают задачи сейчас',p.alternatives)}${childRows(s,all)}${p.unknowns.length?`<section class="os-customer-gaps"><h2>Что ещё нужно выяснить</h2><ul>${p.unknowns.map(t=>`<li>${e(t)}</li>`).join('')}</ul></section>`:''}</div>`
}
// The default reading composition of the same retained profile. No summaries are
// inferred and unknown journey fields keep their exact text and provenance.
export function renderCustomerReading(s,all=[],{includePeople=true,researchContent=''}={}){
 const p=s.customerProfile;if(!p)return renderCustomerProfile(s,all)
 const section=(id,title,content)=>readingSection({id:'customer-'+id,title,content})
  const sub=(title,content,level=3)=>`<section class="os-customer-reading-part"><h${level}>${e(title)}</h${level}>${content}</section>`
 const journey=[['trigger','Повод искать'],['discovery','Где узнают'],['firstUse','Первая проба'],['purchase','Решение об оплате'],['retention','Почему возвращаются']]
 const known=journey.filter(([key])=>p.journey[key]?.basis!=='unknown'),gaps=journey.filter(([key])=>p.journey[key]?.basis==='unknown')
 const roles=[['user','Пользуется'],['decisionMaker','Выбирает'],['payer','Платит']],respondents=includePeople?s.interviewSupport?.respondents||[]:[]
 const people=respondents.length?sub('Люди, чьи ответы связаны с сегментом',`<ul class="os-customer-reading-questions">${respondents.map(person=>`<li><a href="#person/${encodeURIComponent(person.personId)}">${e(person.displayName||'Респондент')}</a></li>`).join('')}</ul>`):''
 const content=section('jobs','Задачи и ценность',sub('Основная задача',profileFact(p.primaryJob))+`<div class="os-customer-reading-value">${sub('Критерии успеха',factList(p.successCriteria,'Основание критерия'))}${sub('Другие задачи клиента',factList(p.otherJobs,'Основание задачи'))}</div>`+sub('Как помогает продукт',profileFact(p.productFit)))+
 section('clients','Клиенты',profileFact(p.summary)+sub('Что известно из материалов',profileFact(p.context))+disclosure({title:'Признаки клиента и граница профиля',content:sub('Как узнать этих клиентов',profileFact(p.recognition))+sub('Почему выделяем отдельно',profileFact(p.whySeparate))}))+
 section('research',includePeople?'Люди и материалы':'Материалы исследования',customerEvidenceStatus(s)+segmentSupportSummary(s,{includeBadge:false,includePeople,explain:true})+people+researchContent)+
 section('choice','Выбор и использование',sub('Путь в продукт',`<ol class="os-customer-reading-journey">${known.map(([key,title])=>`<li><h4>${e(title)}</h4>${profileFact(p.journey[key])}</li>`).join('')}</ol>`)+sub('Кто пользуется, выбирает и платит',`<div class="os-customer-reading-roles">${roles.map(([key,title])=>`<section><h4>${e(title)}</h4>${profileFact(p.roles[key])}</section>`).join('')}</div>`))+
 section('alternatives','Текущие решения',profileFact(p.alternatives))+
  childRows(s,all)+section('gaps','Что проверить',(gaps.length?sub('Пробелы в пути клиента',gaps.map(([key,title])=>sub(title,profileFact(p.journey[key]),4)).join('')):'')+(p.unknowns.length?sub('Открытые вопросы',`<ul class="os-customer-reading-questions">${p.unknowns.map(t=>`<li>${e(t)}</li>`).join('')}</ul>`):''))
 return readingLayout({className:'os-customer-reading',content,contentsTitle:'В профиле',contents:[['jobs','Задачи и ценность'],['clients','Клиенты'],['research','Люди и материалы'],['choice','Выбор и использование'],['alternatives','Текущие решения'],['gaps','Что проверить']].map(([id,label])=>({id:'customer-'+id,label}))})
}
export function mountCustomerProfiles(element,{includePeople=true,researchHref=id=>'#segment/'+encodeURIComponent(id)+'/people'}={}){
 return mountSourcePreviews(element,{selector:'[data-customer-fact],[data-customer-evidence]',getSource:trigger=>{
  if(trigger.hasAttribute('data-customer-evidence')){
   const data=JSON.parse(trigger.dataset.customerEvidence)
   return {title:'Основания профиля',content:customerEvidenceContent(data,{researchHref:researchHref(data.id)})}
  }
  if(!trigger.hasAttribute('data-customer-fact'))return null
  const f=JSON.parse(trigger.dataset.customerFact)
  return {title:'Основание утверждения',content:customerFactSources(f)+(f.observation?'<h3>Наблюдение</h3>'+(f.observation.sourceRefs.every(ref=>f.sourceRefs.includes(ref))?'<p>'+e(f.observation.text)+'</p>':customerFactSources(f.observation)):'')+
    (includePeople&&f.people?.length?'<h3>Связанные участники</h3>'+f.people.map(person=>textLink({href:'#person/'+encodeURIComponent(person.personId),label:person.displayName||'Респондент'})).join(' · '):'')}
 }})
}

export function customerFactSources(f){
 const details=f.sourceDetails||[],records=details.filter(item=>item.kind==='record'),materials=details.filter(item=>item.kind!=='record')
 // Old snapshots still show direct links. Unresolved IDs are not human-readable sources.
 if(!f.sourceDetails)for(const ref of f.sourceRefs||[]){const link=refLink(ref);if(link)materials.push({label:ref,href:link})}
 const list=(items,record=false)=>`<ul>${items.map(item=>`<li>${record?`<p>${e(item.label)}</p>`:''}${textLink({href:item.href,label:record?'Полный документ исследования':item.label})}${item.excerpt?`<blockquote>${e(item.excerpt)}</blockquote>`:''}</li>`).join('')}</ul>`
 const unresolved=f.unresolvedSourceCount??(f.sourceRefs||[]).filter(ref=>!refLink(ref)).length
 return `<p><strong>${e(basis[f.basis]||'Основание не уточнено')}</strong></p><p>${e(f.text)}</p>`+
  (f.basis==='hypothesis'?'<p>Это предположение агента. Связанные материалы объясняют его происхождение, но сами по себе не подтверждают потребность клиентов.</p>':'')+
  (records.length?`<h3>Исходная запись</h3><p>Ссылка открывает документ целиком. Точный переход к записи внутри него пока не поддерживается.</p>${list(records,true)}`:'')+
  (materials.length?`<h3>Связанные материалы</h3>${list(materials)}`:'')+
  (unresolved?'<p>Часть ссылок на основания не удалось найти. Это пробел в данных.</p>':'')+
  (!details.length&&!materials.length?'<p>Доступный источник не связан с этим утверждением.</p>':'')
}


// The segment keeps the same identity and destinations on every topic.
export const SEGMENT_TOPICS=Object.freeze([
 {id:'overview',label:'Профиль'},
 {id:'graph',label:'Граф работ'},
 {id:'competitors',label:'Альтернативы'},
 {id:'people',label:'Исследование'},
 {id:'channels',label:'История поиска'},
 {id:'checks',label:'План проверки'}
])
export function segmentTopicNav({segmentId,active='overview',hrefFor}={}){
 const destination=hrefFor||((topic)=>'#segment/'+encodeURIComponent(segmentId)+(topic==='overview'?'':'/'+topic))
 return topicNav({label:'Разделы сегмента',active,items:SEGMENT_TOPICS.map(topic=>({...topic,href:destination(topic.id)}))})
}
// In-page contents are useful when a document has several reading sections.
// Collections and the interactive graph keep their own controls instead.
export function segmentReading(sections,{contentsTitle='На странице',className=''}={}){
 return readingSections({sections,className,contentsTitle})
}
