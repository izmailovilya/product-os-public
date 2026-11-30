import {escapeHTML as esc,badge,sourceTrigger,sourceNote,sourceEntry,sourceList,proseFacts,notice} from './ui-components.js'
// Domain presentation only: the backend derives interview support. Linked people and
// the method's research status never promote a hypothesis in this renderer.
const list=value=>Array.isArray(value)?value:[]
const countWords=(n,words)=>words[n===1?0:2]
const support=segment=>segment.interviewSupport||{state:'hypothesis',personCount:0,respondents:[],evidenceRefs:[]}
// Confidence levels, most reliable first. Data comes only from evidence (graph status or current interview support);
// an unproven segment is an expert hypothesis only when the user said so, otherwise it is an AI proposal.
export const SEGMENT_CONFIDENCE=[
 {id:'data',title:'Supported by evidence',label:'Supported by evidence',description:'Interviews or verified data provide field evidence. Demand and market size still need verification.'},
 {id:'expert',title:'Expert hypotheses',label:'Expert hypothesis',description:'The team considers these plausible based on experience. There is no data yet.'},
 {id:'ai',title:'AI hypotheses',label:'AI hypothesis',description:'An agent proposed these ideas. They still need confirmation.'},
 {id:'contradicted',title:'Contradicted by evidence',label:'Contradicted by evidence',description:'Field evidence points against this hypothesis.'}
]
export function segmentConfidence(segment){
 if(segment?.status==='contradicted')return 'contradicted'
 if(support(segment).state==='supported'||['evidenced','validated'].includes(segment?.status))return 'data'
 return segment?.confidence==='expert'?'expert':'ai'
}
export function segmentConfidenceGroups(segments){
 return SEGMENT_CONFIDENCE.map(level=>({...level,segments:list(segments).filter(segment=>segmentConfidence(segment)===level.id)})).filter(group=>group.segments.length)
}
export function segmentSupportBadge(segment){
 const state=support(segment).state==='supported'?'supported':'hypothesis',level=segmentConfidence(segment)
 // Interview support keeps its precise name; the level decides the rest of the label.
 const label=state==='supported'?'Supported by interviews':level==='contradicted'?'Contradictory evidence':level==='data'?'Supported by evidence':(segment.researchSummary?.materialCount||segment.participantCount)?'Materials available':'Needs verification'
 return badge({tone:level==='data'?'positive':'neutral',label,attributes:{'data-segment-support-state':state,'data-segment-confidence':level}})
}
export function segmentSupportSummary(segment,{includeBadge=true,compact=false,includePeople=true,explain=false}={}){
 if(explain)return explainedSupportSummary(segment)
 const data=support(segment),people=list(segment.participants),total=Number.isFinite(segment.participantCount)?segment.participantCount:people.length
 const refs=list(data.evidenceRefs),respondents=list(data.respondents),hasSources=refs.length||respondents.some(person=>list(person.evidenceRefs).length)
 const visiblePeople=includePeople?(compact?people.slice(0,3):people):[]
 const names=visiblePeople.map(person=>`<a href="#person/${encodeURIComponent(person.id)}">${esc(person.displayName||'Respondent')}</a>`).join(' · ')
 const remaining=total>visiblePeople.length?` · <a href="#segment/${encodeURIComponent(segment.id)}/people">And ${total-visiblePeople.length}</a>`:''
 const payload={personCount:data.personCount||0,respondents,evidenceRefs:refs}
 const research=segment.researchSummary,kinds={interview:['interviews','interviews','interviews'],survey:['questionnaire','questionnaires','questionnaires'],case_story:['customer story','customer stories','customer stories']}
 const byKind=research?Object.entries(research.kinds||{}).filter(([,n])=>n>0):[]
 const breakdown=byKind.map(([kind,n])=>`${n} ${countWords(n,kinds[kind]||['other item','other items','other items'])}`).join(' · ')
 // One material kind already names the total, so the count is not stated twice.
 const single=byKind.length===1&&byKind[0][1]===research?.materialCount
 const scope=research?(research.includesArchivedGroups?' · including previously collected materials':research.includesSubsegments?' · including subsegments':''):''
 const counts=research?`<p data-segment-material-count="${research.materialCount}">${research.materialCount?`${single?breakdown:'Materials: '+research.materialCount}${scope}`:'No interviews, questionnaires, or customer stories are linked yet.'}</p>${research.materialCount&&!single&&breakdown?`<p>${breakdown}</p>`:''}`:`<p data-segment-respondent-count="${total}">Respondents: ${total}</p>`
 return `<div data-segment-support-summary="${esc(segment.id)}">${includeBadge?`<p>${segmentSupportBadge(segment)}</p>`:''}${counts}${names?`<p>${names+remaining}</p>`:compact?'':'<p>No linked profiles yet.</p>'}${hasSources?`<p>${data.personCount!==total?`Interview evidence: ${esc(data.personCount||0)} · `:''}${sourceNote({text:'Interview evidence',title:'Interview evidence',content:sourceContent(payload),attributes:{'data-segment-support-sources':segment.id}})}</p>`:compact?'':`<p>${data.state==='supported'?'No interview excerpts are linked yet.':'Interviews have yet to confirm the segment boundaries.'}</p>`}${data.stale||research?.stale?'<p data-segment-support-warning="stale">Check the findings against the latest materials.</p>':''}${data.conflicting?'<p data-segment-support-warning="conflicting">Review the conflicting evidence.</p>':''}</div>`
}
// Materials, interview support and warnings are separate facts, not a progress
// score. This reading variant never treats a linked survey as profile validation.
function explainedSupportSummary(segment){
 const data=support(segment),research=segment.researchSummary,refs=list(data.evidenceRefs),respondents=list(data.respondents)
 const total=Number.isFinite(segment.participantCount)?segment.participantCount:list(segment.participants).length
 const kinds={interview:['interviews','interviews','interviews'],survey:['questionnaire','questionnaires','questionnaires'],case_story:['customer story','customer stories','customer stories']}
 let counts=`<p data-segment-respondent-count="${esc(total)}">Profiles: ${esc(total)}</p>`
 if(research){
  const count=research.materialCount
  const byKind=Object.entries(research.kinds||{}).filter(([,n])=>n>0)
  const breakdown=byKind.map(([kind,n])=>`${esc(n)} ${countWords(n,kinds[kind]||['other item','other items','other items'])}`).join(', ')
  const materialTotal=`${esc(count)} ${countWords(count,['item','items','items'])}`
  const label=byKind.length===1&&byKind[0][1]===count?breakdown:materialTotal+(breakdown?` (${breakdown})`:'')
  counts=`<p data-segment-material-count="${esc(count)}">${count?label:'No interviews, questionnaires, or customer stories are linked yet.'}</p>`
 }
 const scope=[research?.includesArchivedGroups?'Includes previously collected materials.':'',research?.includesSubsegments?'Includes materials from subsegments.':''].filter(Boolean).join(' ')
 const supported=data.state==='supported',hasSources=refs.length||respondents.some(person=>list(person.evidenceRefs).length)
 const meaning=segment.status==='contradicted'?'The saved data contradicts the segment hypothesis.':supported?'Interview responses support the link to this segment. Profile claims, demand, and willingness to pay still require verification.':'There is no supporting interview evidence for this segment yet.'
 const payload={personCount:data.personCount||0,respondents,evidenceRefs:refs}
 const exact=hasSources?`<p>${sourceNote({text:'Read the answers supporting the link to this segment',title:'Interview evidence',content:sourceContent(payload),attributes:{'data-segment-support-sources':segment.id}})}</p>`:supported?'<p>No exact interview excerpts are linked yet.</p>':''
 const warnings=(data.stale||research?.stale?`<div data-segment-support-warning="stale">${notice({kind:'warning',message:'The findings are based on an earlier revision of the materials. Check them against the current answers.'})}</div>`:'')+(data.conflicting?`<div data-segment-support-warning="conflicting">${notice({kind:'warning',message:'Review potentially conflicting evidence before relying on this profile.'})}</div>`:'')
  return `<div data-segment-support-summary="${esc(segment.id)}" data-support-reading>${proseFacts({items:[{label:'Collected materials',value:counts+(scope?`<p>${esc(scope)}</p>`:'')},{label:'Supported findings',value:`<p>${esc(meaning)}</p>${exact}${warnings}`} ]})}</div>`
}
function sourceContent(data){
 const seen=new Set(),entries=[]
 for(const person of list(data.respondents)){
  const refs=list(person.evidenceRefs).filter(ref=>ref.sourceUnitId)
  if(!refs.length)continue
  refs.forEach(ref=>seen.add(ref.sourceUnitId))
  entries.push({title:person.displayName||'Respondent',relation:'Interview evidence for segment membership',context:`<p><a href="#person/${encodeURIComponent(person.personId)}">Open respondent profile →</a></p>${refs.map((ref,index)=>sourceTrigger({variant:'link',label:refs.length>1?`Answer in context · ${index+1}`:'Answer in context',attributes:{'data-research-source':ref.sourceUnitId}})).join(' ')}`})
 }
 for(const ref of list(data.evidenceRefs))if(ref.sourceUnitId&&!seen.has(ref.sourceUnitId)){
  seen.add(ref.sourceUnitId)
  entries.push({title:'Interview evidence',context:sourceTrigger({variant:'link',label:'Answer in context',attributes:{'data-research-source':ref.sourceUnitId}})})
 }
 return sourceEntry({title:'Evidence for the segment hypothesis',context:'<p>Demand, market size, and other segment claims still require verification.</p>'})+sourceList({entries,emptyText:'No exact interview excerpts are linked yet.'})
}
