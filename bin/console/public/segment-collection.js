import {customerEvidenceStatus,customerEvidenceContent} from './customer-evidence.js'
import {segmentSupportSummary} from './segment-support.js'
import {escapeHTML as e,textLink,sourceText,mountSourcePreviews,readingSection,readingLayout,readingSections,summaryCard,disclosure,topicNav,pageHeader,collectionLayout} from './ui-components.js'
const name=s=>s.displayLabel||s.label,href=s=>'#segment/'+encodeURIComponent(s.id)
const basis={hypothesis:'Hypothesis',team:'Reported by the team',research:'Based on research materials',unknown:'Unknown'}
const visible=s=>s.catalogRole!=='group'&&(!s.parameterView||s.customerProfile)
const refLink=ref=>/^https?:\/\//.test(ref)?ref:(/^(sources|reports|research|segments)\//.test(ref)||ref==='PRODUCT.md')?'/source?path='+encodeURIComponent(ref):null
export function profileFact(f,{empty='Not documented yet',label='Statement evidence'}={}){
 if(!f)return `<p class="os-customer-unknown">${e(empty)}</p>`
 return `<p class="os-customer-fact">${sourceText({text:f.text,attributes:{'data-customer-fact':JSON.stringify(f)}})}</p>`
}
const factList=(facts,label)=>facts?.length?`<ul class="os-customer-facts">${facts.map(f=>`<li>${profileFact(f,{label})}</li>`).join('')}</ul>`:'<p class="os-customer-unknown">Not documented yet</p>'
export function segmentConditions(s){return s.customerProfile?.whySeparate?.text||s.description||s.definition||s.context||''}
function childRows(s,all){const children=all.filter(c=>c.parentId===s.id&&visible(c));return children.length?`<section class="os-customer-children"><h3>Subsegments</h3><ul>${children.map(c=>`<li data-hierarchy-search="${e((name(c)+' '+segmentConditions(c)).toLocaleLowerCase())}"><div>${textLink({href:href(c),label:name(c)})}${customerEvidenceStatus(c)}</div>${c.customerProfile?profileFact(c.customerProfile.whySeparate,{label:'Why this subsegment is separate: '+name(c)}):`<p>${e(segmentConditions(c))}</p>`}</li>`).join('')}</ul></section>`:''}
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
 const intro=description?profileFact({...description,observation:observed,people:people.map(({personId,displayName})=>({personId,displayName}))}):'<p>'+e(s.description||s.definition||s.context||'No description yet.')+'</p>'
 const blocks='<div class="os-customer-preview"><section><h3>Job</h3>'+profileFact(job,{empty:'The job still needs to be clarified.'})+'</section><section><h3>Success criteria</h3>'+factList(criteria,'Success criteria')+'</section>'+
  (other.length?'<section><h3>Adjacent jobs</h3>'+factList(other,'Adjacent jobs')+'</section>':'')+'</div>'
 return summaryCard({title:name(s),href:href(s),level:2,className:'os-customer-card',attributes:{'data-segment-basis':(['evidenced','validated'].includes(s.status)||(support?.state==='supported'&&!support.stale&&!support.conflicting))?'supported':'hypothesis','data-search':search,'data-hierarchy-own-search':ownSearch},content:intro+blocks+childRows(s,all)})
}
export function renderSegmentHierarchy(roots,all=roots,{groupResearchHref=id=>'#segment/'+encodeURIComponent(id)+'/people'}={}){
 const items=all.filter(visible),groups=new Map()
 for(const s of all.filter(s=>s.catalogRole==='group')){const g=s.customerGroup||{id:s.id,label:name(s)};groups.set(g.id,{...g,legacyId:s.id,items:[]})}
 for(const s of items){if(items.some(p=>p.id===s.parentId))continue;const parent=all.find(p=>p.id===s.parentId),g=s.customerProfile?.group||parent?.customerGroup||{id:'other-customers',label:'Ungrouped customers'};if(!groups.has(g.id))groups.set(g.id,{...g,items:[]});groups.get(g.id).items.push(s)}
 return [...groups.values()].map(g=>{
  const research=g.legacyId&&groupResearchHref(g.legacyId)
  return `<section class="os-customer-group" data-search-group><header><h2>${e(g.label)}</h2>${research?textLink({href:research,label:'Group research'}):''}</header>${g.items.sort((a,b)=>(a.catalogOrder??999)-(b.catalogOrder??999)).map(s=>card(s,all)).join('')||'<p class="os-customer-unknown">No segments have been described for this group.</p>'}</section>`
 }).join('')
}
export function renderSegmentCatalog(all,{title='Segments',emptyContent='',followingContent='',groupResearchHref}={}){
 const roots=all.filter(s=>!s.parentId)
 const scope=roots.length?'<p class="os-secondary-text">Descriptions include hypotheses and open questions.</p>':''
 const content=scope+'<div id="results">'+renderSegmentHierarchy(roots,all,{groupResearchHref})+'</div>'+
  (roots.length?'':emptyContent)+followingContent
 return '<div class="customer-catalog">'+pageHeader({title})+collectionLayout({content})+'</div>'
}
export function renderCustomerProfile(s,all=[]){
 const p=s.customerProfile
 if(!p)return `<section class="os-customer-empty"><h2>No customer profile yet</h2><p>Describe their practices, jobs, product choices, and success criteria. Saved materials are available in Research.</p></section>`
 const block=(title,f)=>`<section><h2>${e(title)}</h2>${profileFact(f,{label:'Evidence: '+title})}</section>`
 return `<div class="os-customer-profile"><div class="os-customer-intro">${customerEvidenceStatus(s)}${profileFact(p.summary)}${profileFact(p.context)}</div><div class="os-customer-sections">${block('How to recognise these customers',p.recognition)}${block('Why this segment is separate',p.whySeparate)}</div><section class="os-customer-value"><h2>Jobs and product value</h2><div class="os-customer-preview"><section><h3>Main job</h3>${profileFact(p.primaryJob)}</section><section><h3>Success criteria</h3>${factList(p.successCriteria,'Evidence for the criterion')}</section><section><h3>Other customer jobs</h3>${factList(p.otherJobs,'Evidence for the job')}</section></div>${block('How the product helps',p.productFit)}</section><section><h2>Acquisition and retention</h2><ol class="os-customer-journey">${[['trigger','Trigger for searching'],['discovery','Where they discover it'],['firstUse','First use'],['purchase','Purchase decision'],['retention','Why they return']].map(([key,title])=>`<li><h3>${title}</h3>${profileFact(p.journey[key],{label:'Evidence: '+title})}</li>`).join('')}</ol></section><section><h2>Who takes part in choosing</h2><div class="os-customer-preview">${[['user','User'],['decisionMaker','Decision maker'],['payer','Payer']].map(([key,title])=>`<section><h3>${title}</h3>${profileFact(p.roles[key],{label:'Evidence for the role: '+title})}</section>`).join('')}</div></section>${block('How they solve the job today',p.alternatives)}${childRows(s,all)}${p.unknowns.length?`<section class="os-customer-gaps"><h2>What remains unknown</h2><ul>${p.unknowns.map(t=>`<li>${e(t)}</li>`).join('')}</ul></section>`:''}</div>`
}
// The default reading composition of the same retained profile. No summaries are
// inferred and unknown journey fields keep their exact text and provenance.
export function renderCustomerReading(s,all=[],{includePeople=true,researchContent=''}={}){
 const p=s.customerProfile;if(!p)return renderCustomerProfile(s,all)
 const section=(id,title,content)=>readingSection({id:'customer-'+id,title,content})
  const sub=(title,content,level=3)=>`<section class="os-customer-reading-part"><h${level}>${e(title)}</h${level}>${content}</section>`
 const journey=[['trigger','Trigger for searching'],['discovery','Where they discover it'],['firstUse','First use'],['purchase','Purchase decision'],['retention','Why they return']]
 const known=journey.filter(([key])=>p.journey[key]?.basis!=='unknown'),gaps=journey.filter(([key])=>p.journey[key]?.basis==='unknown')
 const roles=[['user','User'],['decisionMaker','Decision maker'],['payer','Payer']],respondents=includePeople?s.interviewSupport?.respondents||[]:[]
 const people=respondents.length?sub('People whose answers relate to the segment',`<ul class="os-customer-reading-questions">${respondents.map(person=>`<li><a href="#person/${encodeURIComponent(person.personId)}">${e(person.displayName||'Respondent')}</a></li>`).join('')}</ul>`):''
 const content=section('jobs','Jobs and product value',sub('Main job',profileFact(p.primaryJob))+`<div class="os-customer-reading-value">${sub('Success criteria',factList(p.successCriteria,'Evidence for the criterion'))}${sub('Other customer jobs',factList(p.otherJobs,'Evidence for the job'))}</div>`+sub('How the product helps',profileFact(p.productFit)))+
 section('clients','Customers',profileFact(p.summary)+sub('What the materials show',profileFact(p.context))+disclosure({title:'Customer characteristics and segment boundaries',content:sub('How to recognise these customers',profileFact(p.recognition))+sub('Why this segment is separate',profileFact(p.whySeparate))}))+
 section('research',includePeople?'People and materials':'Research materials',customerEvidenceStatus(s)+segmentSupportSummary(s,{includeBadge:false,includePeople,explain:true})+people+researchContent)+
 section('choice','Selection and use',sub('Path to the product',`<ol class="os-customer-reading-journey">${known.map(([key,title])=>`<li><h4>${e(title)}</h4>${profileFact(p.journey[key])}</li>`).join('')}</ol>`)+sub('Who uses, chooses, and pays',`<div class="os-customer-reading-roles">${roles.map(([key,title])=>`<section><h4>${e(title)}</h4>${profileFact(p.roles[key])}</section>`).join('')}</div>`))+
 section('alternatives','Current alternatives',profileFact(p.alternatives))+
  childRows(s,all)+section('gaps','What to check',(gaps.length?sub('Gaps in the customer journey',gaps.map(([key,title])=>sub(title,profileFact(p.journey[key]),4)).join('')):'')+(p.unknowns.length?sub('Open questions',`<ul class="os-customer-reading-questions">${p.unknowns.map(t=>`<li>${e(t)}</li>`).join('')}</ul>`):''))
 return readingLayout({className:'os-customer-reading',content,contentsTitle:'In this profile',contents:[['jobs','Jobs and product value'],['clients','Customers'],['research','People and materials'],['choice','Selection and use'],['alternatives','Current alternatives'],['gaps','What to check']].map(([id,label])=>({id:'customer-'+id,label}))})
}
export function mountCustomerProfiles(element,{includePeople=true,researchHref=id=>'#segment/'+encodeURIComponent(id)+'/people'}={}){
 return mountSourcePreviews(element,{selector:'[data-customer-fact],[data-customer-evidence]',getSource:trigger=>{
  if(trigger.hasAttribute('data-customer-evidence')){
   const data=JSON.parse(trigger.dataset.customerEvidence)
   return {title:'Profile evidence',content:customerEvidenceContent(data,{researchHref:researchHref(data.id)})}
  }
  if(!trigger.hasAttribute('data-customer-fact'))return null
  const f=JSON.parse(trigger.dataset.customerFact)
  return {title:'Statement evidence',content:customerFactSources(f)+(f.observation?'<h3>Observation</h3>'+(f.observation.sourceRefs.every(ref=>f.sourceRefs.includes(ref))?'<p>'+e(f.observation.text)+'</p>':customerFactSources(f.observation)):'')+
    (includePeople&&f.people?.length?'<h3>Related participants</h3>'+f.people.map(person=>textLink({href:'#person/'+encodeURIComponent(person.personId),label:person.displayName||'Respondent'})).join(' · '):'')}
 }})
}

export function customerFactSources(f){
 const details=f.sourceDetails||[],records=details.filter(item=>item.kind==='record'),materials=details.filter(item=>item.kind!=='record')
 // Old snapshots still show direct links. Unresolved IDs are not human-readable sources.
 if(!f.sourceDetails)for(const ref of f.sourceRefs||[]){const link=refLink(ref);if(link)materials.push({label:ref,href:link})}
 const list=(items,record=false)=>`<ul>${items.map(item=>`<li>${record?`<p>${e(item.label)}</p>`:''}${textLink({href:item.href,label:record?'Full research document':item.label})}${item.excerpt?`<blockquote>${e(item.excerpt)}</blockquote>`:''}</li>`).join('')}</ul>`
 const unresolved=f.unresolvedSourceCount??(f.sourceRefs||[]).filter(ref=>!refLink(ref)).length
 return `<p><strong>${e(basis[f.basis]||'Evidence not specified')}</strong></p><p>${e(f.text)}</p>`+
  (f.basis==='hypothesis'?'<p>This is an agent hypothesis. The linked materials explain its origin and leave customer demand unconfirmed.</p>':'')+
  (records.length?`<h3>Original record</h3><p>The link opens the full document.</p>${list(records,true)}`:'')+
  (materials.length?`<h3>Related materials</h3>${list(materials)}`:'')+
  (unresolved?'<p>Some evidence links could not be resolved.</p>':'')+
  (!details.length&&!materials.length?'<p>No available source is linked to this statement.</p>':'')
}


// The segment keeps the same identity and destinations on every topic.
export const SEGMENT_TOPICS=Object.freeze([
 {id:'overview',label:'Profile'},
 {id:'graph',label:'Job graph'},
 {id:'competitors',label:'Alternatives'},
 {id:'people',label:'Research'},
 {id:'channels',label:'Search history'},
 {id:'checks',label:'Verification plan'}
])
export function segmentTopicNav({segmentId,active='overview',hrefFor}={}){
 const destination=hrefFor||((topic)=>'#segment/'+encodeURIComponent(segmentId)+(topic==='overview'?'':'/'+topic))
 return topicNav({label:'Segment topics',active,items:SEGMENT_TOPICS.map(topic=>({...topic,href:destination(topic.id)}))})
}
// In-page contents are useful when a document has several reading sections.
// Collections and the interactive graph keep their own controls instead.
export function segmentReading(sections,{contentsTitle='On this page',className=''}={}){
 return readingSections({sections,className,contentsTitle})
}
