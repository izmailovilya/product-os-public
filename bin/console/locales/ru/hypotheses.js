import {collectionLayout,pageHeader,readingSection,paperSurface,button,emptyState,loadingState,sourceReferenceHref,sourceNote,sourceList,evidencePanel,hypothesisChoice,hypothesisChoices,assessmentBar,hypothesisRow,hypothesisList,verificationSummary,hypothesisBoard,hypothesisLane,hypothesisTrack,field} from './ui-components.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const percent=value=>value==null?'Не оценена':`${value.toLocaleString('ru-RU',{maximumFractionDigits:value<1?2:1})}%`;
const sources=(value,meta='')=>sourceList({entries:value?[{title:'Сохранённое основание',href:sourceReferenceHref(value),meta}]:[]});
const note=(text,source,content='',title='Откуда информация')=>sourceNote({text,title,content:content+sources(source)});
const statuses={evidenced:'Есть свидетельства',validated:'Подтверждена',contradicted:'Опровергнута',dropped:'Остановлена'};
let model=null,root=null,audienceId='',knowledgeId='',hypothesisId='',requestId=0,panel=null;
function mapSelector(){return model?.maps?.length>1?field({label:'Карта цели',type:'select',optionsHtml:model.maps.map(m=>`<option value="${esc(m.id)}"${m.id===model.map?.id?' selected':''}>${esc(m.label)}</option>`).join(''),attributes:{'data-hypothesis-map':''}}):''}
const audienceKey=a=>a.scope==='product'?'__product__':a.segmentId;
const audience=()=>model?.audiences.find(a=>audienceKey(a)===audienceId)||model?.audiences[0];
const foundations=a=>(a.foundationIds||[]).map(id=>a.hypotheses.find(h=>h.id===id)).filter(Boolean);
const methods=(a,id)=>(a.methods||[]).filter(h=>h.parentId===id);
const checks=(a,id)=>a.hypotheses.filter(h=>h.parentId===id);
const isClosed=h=>['contradicted','dropped','validated'].includes(h.status);
const conditionFor=(a,h)=>{const ids=new Set(a.foundationIds),seen=new Set();let id=h.parentId;while(id&&!seen.has(id)){if(ids.has(id))return id;seen.add(id);id=a.hypotheses.find(n=>n.id===id)?.parentId}return null};
const alternatives=(a,p)=>a.hypotheses.filter(h=>h.level==='test'&&conditionFor(a,h)===p.id);
const workingTracks=(a,p)=>[...a.hypotheses,...(a.methods||[])].filter(h=>h.track&&conditionFor(a,h)===p.id);
const trackStates={unknown:'Уточнить статус',ready:'Нужно действие',running:'Проверка идёт',waiting:'Ждём',blocked:'Есть препятствие',decided:'Решение принято'};
function remember(){try{sessionStorage.setItem(`hypotheses:${location.origin}`,JSON.stringify({audienceId,mapId:model?.map?.id,knowledgeId,hypothesisId}))}catch{}}
function assessment(c){return c?`<p>${esc(c.basis)}</p><p>${c.author==='ai'?'Экспертная оценка AI':'Экспертная оценка'} · ${esc(c.assessedAt)}</p>${sources(c.source)}`:'<p>Оценка ещё не сохранена.</p>'}
function calculation(a){return `<p>${a.foundationIds.map(id=>percent(a.hypotheses.find(h=>h.id===id).confidence?.percent)).map(esc).join(' × ')}${a.confidence==null?'':` ≈ ${percent(a.confidence)}`}</p><p>Нужны все верхние условия. Это произведение субъективных оценок при допущении независимости, а не измеренная вероятность достижения цели.</p><p>Оценки способов и их сочетаний здесь не складываются и не подтверждают условие автоматически. Условие проверяется по полному критерию и результату выбранного способа или сочетания.</p>${sources(a.root?.source)}`}
function scenario(){const s=model.map.goal.scenario;return s?`<br><strong>Рабочий сценарий:</strong> ${note(s.formula,s.source)}<br>${esc(s.explanation)}`:''}
function comparisonExplanation(issue){
 const labels={unit:'единица измерения',scope:'охват',window:'период измерения'},fields=String(issue||'').match(/^Не совпадают (.+)$/)?.[1].split(', ');
 if(!fields?.length||fields.some(key=>!labels[key]))return issue;
 const names=fields.map(key=>labels[key]);return 'Показатели нельзя напрямую сравнить: '+(names.length===1?'различается '+names[0]:'различаются '+names.slice(0,-1).join(', ')+' и '+names.at(-1))+'.';
}
function progress(){
 const p=model.board?.progress;if(!p)return '';
 if(p.status==='incomparable'&&p.actual){const detail=`<p>Факт: ${esc(p.actual.unit)} · ${esc(p.actual.scope)} · ${esc(p.actual.window)}</p><p>Цель: ${esc(p.unit)} · ${esc(p.scope)} · ${esc(p.window)}</p>${p.comparisonIssue?`<p>${esc(comparisonExplanation(p.comparisonIssue))}</p>`:''}`;return `<br><span data-hypothesis-progress>${esc(p.metric)}: факт ${note(p.actual.value.toLocaleString('ru-RU')+' '+p.actual.unit,p.actual.source,detail)} · ${esc(formatDate(p.actual.observedAt))} · сравнение с целью недоступно.</span>`}
 if(p.status!=='measured'||!p.actual||!Number.isFinite(p.gap))return `<br><span data-hypothesis-progress>${esc(p.metric||'Значение цели')}: актуальное значение не записано.</span>`;
 const context=`<p>${esc(p.scope)}</p><p>${esc(p.window)}</p>`;
 return `<br><span data-hypothesis-progress>${esc(p.metric)}: факт ${note(p.actual.value.toLocaleString('ru-RU')+' '+p.unit,p.actual.source,context)} · цель ${note(p.target.value.toLocaleString('ru-RU')+' '+p.unit,p.target.source,context)} · разрыв ${esc(p.gap.toLocaleString('ru-RU'))} ${esc(p.unit)} · ${esc(formatDate(p.actual.observedAt))}</span>`;
}
function goal(){const g=model.map.goal;let text=g.claim;if(g.deadline){const date=new Date(g.deadline+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}).replace(/\s*г\.$/,'');if(!text.includes(g.deadline)&&!text.includes(date))text+=` · до ${date}`;}return readingSection({content:`<p>${note(text,g.source)}${progress()}${scenario()}</p>${mapSelector()}`})}
function knowledgeCheck({h,a}){
 const e=h.experiment,t=h.track,parent=a.hypotheses.find(n=>n.id===h.parentId),recommendation=parent?.recommendation?.hypothesisId===h.id?parent.recommendation:null;
 const method=e?.preview?.method||e?.method,metric=e?.preview?.metric||e?.metric,pass=e?.preview?.pass||e?.pass;
 const context=a!==audience()&&a.scope!=='product'?`<p class="hypothesis-check-segment">Сегмент: ${esc(a.root?.displayLabel||a.label)}</p>`:'';
 const basis=method?`<p>${note(method,e.previewSource||e.source)}</p>`:'<p>Способ проверки ещё не определён.</p>';
 const expected=pass?`<p>${note(pass,e.previewSource||e.source)}</p>`:'<p>Ожидаемый результат ещё не записан.</p>';
 const current=t?`<section><h4>Текущее действие</h4><p>${note(t.phase||trackStates[t.state]||trackStates.unknown,t.source)}</p>${t.currentTest?`<p>${note(t.currentTest,t.source)}</p>`:''}<p><strong>Далее:</strong> ${note(t.nextStep,t.source)}</p></section>`:'';
 return paperSurface({className:'hypothesis-check-detail os-content-surface',content:`<h3>${esc(h.label)}</h3>${context}${recommendation?`<p data-hypothesis-recommendation><strong>Сохранённая рекомендация:</strong> ${note(recommendation.reason,recommendation.source)}</p>`:''}<section><h4>Основание и способ проверки</h4>${basis}${metric?`<p><strong>Измеряем:</strong> ${note(metric,e.previewSource||e.source)}</p>`:''}</section><section><h4>Ожидаемый результат</h4>${expected}${e?.learning?`<p><strong>Что узнаем:</strong> ${note(e.learning,e.learningSource||e.source)}</p>`:''}</section>${current}${e?.result?`<section><h4>Текущий результат</h4><p>${note(e.result.summary,e.result.source)}</p></section>`:''}<div class="hypothesis-check-actions">${button({label:'Все детали и источники',variant:'secondary',attributes:{'data-hypothesis-open':h.id,'aria-label':'Все детали и источники: '+h.label}})}</div>`});
}
function knowledge(){
 const items=model.map.knowledge||[];if(!items.length)return '';
 const k=items.find(item=>item.id===knowledgeId)||items[0];knowledgeId=k.id;
 const related=(k.hypothesisIds||[]).map(id=>{for(const a of model.audiences){const h=[...a.hypotheses,...(a.methods||[])].find(h=>h.id===id);if(h)return {h,a}}return null}).filter(Boolean);
 const selected=related.find(({h})=>h.id===hypothesisId)||related[0];hypothesisId=selected?.h.id||'';
 const questions=items.map(item=>`<button type="button" class="os-selection-item hypothesis-question-choice" data-knowledge-question="${esc(item.id)}" data-knowledge-select="${esc(item.id)}" aria-pressed="${item.id===k.id}" aria-controls="hypothesis-question-detail">${esc(item.question)}</button>`).join('');
 const choices=related.map(({h})=>{const state=h.track?.phase||trackStates[h.track?.state]||statuses[h.status];return `<button type="button" class="os-selection-item hypothesis-check-choice" data-hypothesis-select="${esc(h.id)}" aria-pressed="${h.id===hypothesisId}" aria-controls="hypothesis-selected-detail"><span>${esc(h.label)}</span>${state?`<small class="os-secondary-text">${esc(state)}</small>`:''}</button>`}).join('');
 const detail=`<section id="hypothesis-question-detail" class="hypothesis-question-detail" aria-labelledby="hypothesis-question-title"><h3 id="hypothesis-question-title">${esc(k.question)}</h3><div class="hypothesis-question-facts"><section><h4>Что уже известно</h4><p>${note(k.known,k.knownSource)}</p></section><section><h4>Следующее действие</h4><p>${note(k.nextStep,k.source)}</p></section><section><h4>Что узнаем и как используем</h4><p>${esc(k.learning)}</p><p>${note(k.decision,k.source)}</p>${(k.moveIds||[]).length?'<p><a href="#skills">Связанные задачи</a></p>':''}</section></div><h4 class="hypothesis-related-title">Связанные проверки</h4>${related.length?`<div class="hypothesis-check-choices" role="group" aria-label="Проверки вопроса: ${esc(k.question)}">${choices}</div><div id="hypothesis-selected-detail">${knowledgeCheck(selected)}</div>`:'<p class="hypothesis-no-checks os-secondary-text">С этим вопросом пока не связаны проверки.</p>'}</section>`;
 return readingSection({title:'Исследовательские вопросы',content:`<div class="hypothesis-research"><div class="hypothesis-question-list" role="group" aria-label="Исследовательские вопросы">${questions}</div>${detail}</div>`});
}
function score(h,showLabel=true){return assessmentBar({value:h.prospect?.score,kind:'prospect',showLabel,explanation:`<p>Экспертная сравнительная оценка 1–5 при сопоставимых затратах. Балл не переводится в вероятность и не меняет уверенность в верхней гипотезе автоматически.</p>${assessment(h.prospect)}`,attributes:{'data-evidence-key':h.id+':prospect','data-hypothesis-prospect':h.id}})}
function resultContext(h){return `${statuses[h.status]?`<p>${esc(statuses[h.status])}</p>`:''}${h.experiment?.result?`<p><strong>Результат:</strong> ${note(h.experiment.result.summary,h.experiment.result.source)}</p>`:''}`}
function preview(h,recommendation=null){return hypothesisRow({title:h.label,method:h.experiment?.preview?.method||h.experiment?.method,metric:h.experiment?.preview?.metric||h.experiment?.metric,pass:h.experiment?.preview?.pass||h.experiment?.pass,context:(recommendation?`<p data-hypothesis-recommendation><strong>Начать с этой гипотезы.</strong> ${note(recommendation.reason,recommendation.source)}</p>`:'')+resultContext(h),assessment:isClosed(h)?'':score(h),actions:button({label:'Подробнее',variant:'link',attributes:{'data-hypothesis-open':h.id,'aria-label':'Подробнее: '+h.label}}),attributes:{'data-hypothesis-check':h.id}})}
function measurementPreview(h){return verificationSummary({method:h.experiment?.preview?.method||h.experiment?.method,metric:h.experiment?.preview?.metric||h.experiment?.metric,context:resultContext(h),actions:button({label:'Подробнее',variant:'link',attributes:{'data-hypothesis-open':h.id,'aria-label':'Подробнее о способе проверки: '+h.label}}),attributes:{'data-hypothesis-method':h.id}})}
function conditionFeedback(a,p){
 const children=alternatives(a,p),saved=p.recommendation&&a.hypotheses.find(h=>h.id===p.recommendation.hypothesisId);
 if(children.length&&children.every(h=>['contradicted','dropped'].includes(h.status)))return '<p data-hypothesis-follow-through>Все варианты здесь опровергнуты или остановлены. Следующий шаг: предложить новые способы выполнить это условие или пересмотреть выбранный путь.</p>';
 return saved&&isClosed(saved)?'<p data-hypothesis-follow-through>У ранее выбранной проверки есть итог; учитываем его при выборе новых способов.</p>':'';
}
function comboFor(p,id){return p.contribution?.combinations?.find(c=>c.portfolioHypothesisId===id)}
function combinationContent(a,c){return `<p>${esc(c.criterion)}</p><p>${c.hypothesisIds.map(id=>a.hypotheses.find(h=>h.id===id)?.displayLabel||a.hypotheses.find(h=>h.id===id)?.label||'Связанный способ недоступен').map(esc).join('; ')}</p>${sources(c.source)}`}
function contributionContext(a,p){
 const c=p.contribution;if(!c)return '';
 const names={one:'Один способ должен обеспечить условие целиком.',combined:'Способы проверяются в сочетании.',one_or_combined:'Условие может обеспечить один способ или сочетание.',unknown:'Связь способов с условием ещё не уточнена.'};
 const selected=c.combinations?.find(v=>v.id===c.selectedCombinationId);
 return `<p>${note(c.summary||names[c.mode]||names.unknown,c.source)}</p>${selected?`<p>${note(selected.portfolioHypothesisId?'Сочетание выбрано':selected.label,selected.source,combinationContent(a,selected),'Выбранное сочетание')}</p>`:''}`;
}
function formatDate(value){if(!value)return '';const date=new Date(value),options={day:'numeric',month:'short',year:'numeric'};if(value.includes('T')){options.hour='2-digit';options.minute='2-digit'}return Number.isFinite(date.getTime())?date.toLocaleString('ru-RU',options):value}
function trackCard(a,p,h){
 const t=h.track,e=h.experiment,c=comboFor(p,h.id),method=h.recordKind==='method',state=trackStates[t.state]||trackStates.unknown;
 const explanation=`${t.reason?`<p>${esc(t.reason)}</p>`:''}${t.uncertainties?.length?`<ul>${t.uncertainties.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:''}${t.observedAt?`<p>Зафиксировано ${esc(formatDate(t.observedAt))}</p>`:''}`;
 const next=(t.dueAt?`До ${formatDate(t.dueAt)} · `:'')+(t.nextStep||'');
 const step=`<p><span class="os-hypothesis-caption">Далее:</span> ${next?note(next,t.source):''}</p>${t.waitingFor&&t.waitingFor!==t.nextStep?`<p>Ждём: ${note(t.waitingFor,t.source)}</p>`:''}${e?.learning?`<p class="os-hypothesis-track-learning"><span class="os-hypothesis-caption">Узнаем:</span> ${note(e.learning,e.learningSource||e.source)}</p>`:''}`;
 const parent=h.parentId!==p.id?a.hypotheses.find(n=>n.id===h.parentId):null;
 const context=`${t.currentTest?`<p class="os-hypothesis-track-test">${note(t.currentTest,t.source)}</p>`:''}${parent?`<p class="os-hypothesis-track-parent">Часть способа: ${note(parent.label,parent.source)}</p>`:''}${!method&&statuses[h.status]?`<p class="os-hypothesis-track-evidence">${esc(statuses[h.status])}</p>`:''}`;
 return hypothesisTrack({name:method?'Проверка условия':c?'Сочетание способов':h.displayLabel||'',title:h.label,state:note((t.phase||state),t.source,explanation,'Состояние трека'),tone:t.state==='ready'||t.state==='blocked'?'action':t.state==='waiting'?'waiting':'neutral',assessment:method||isClosed(h)||!h.prospect?'':score(h,false),method:'',context,fact:e?.result?`<p><strong>Результат:</strong> ${note(e.result.summary,e.result.source)}${e.result.measuredAt?` · ${esc(formatDate(e.result.measuredAt))}`:''}</p>`:'',step,learning:'',actions:button({label:'Подробнее',variant:'link',attributes:{'data-hypothesis-open':h.id,'aria-label':'Подробнее: '+h.label}}),attributes:{'data-hypothesis-track':h.id,'data-hypothesis-check':h.id}});
}
function conditionAction(a,p){
 const measurement=p.criterionProtocol||methods(a,p.id).some(m=>!m.track),combinations=p.contribution?.combinations?.length;
 return measurement||combinations?button({label:measurement?'Как измеряем':'Сочетания',variant:'link',attributes:{'data-hypothesis-open':p.id,'aria-label':(measurement?'Как измеряем условие: ':'Сочетания для условия: ')+p.label}}):'';
}
function alternativeCard(a,p,h){
 const e=h.experiment,c=comboFor(p,h.id),parent=h.parentId!==p.id?a.hypotheses.find(n=>n.id===h.parentId):null;
 const step=e?`<p><span class="os-hypothesis-caption">Проверка:</span> ${note(e.preview?.method||e.method,e.previewSource||e.source)}</p>${e.learning?`<p class="os-hypothesis-track-learning"><span class="os-hypothesis-caption">Узнаем:</span> ${note(e.learning,e.learningSource||e.source)}</p>`:''}`:'<p>Способ проверки ещё не определён.</p>';
 return hypothesisTrack({name:c?'Сочетание способов':h.displayLabel||'',title:h.label,assessment:isClosed(h)||!h.prospect?'':score(h,false),context:(parent?`<p>Часть способа: ${note(parent.label,parent.source)}</p>`:'')+resultContext(h),step,learning:'',actions:button({label:'Подробнее',variant:'link',attributes:{'data-hypothesis-open':h.id,'aria-label':'Подробнее: '+h.label}}),attributes:{'data-hypothesis-alternative':h.id,'data-hypothesis-check':h.id}});
}
function board(a){
 const conditions=foundations(a),count=conditions.reduce((sum,p)=>sum+workingTracks(a,p).length,0);
 if(!conditions.length)return emptyState({title:'Условия цели ещё не записаны',description:'Запишите необходимые условия и способы их проверки.'});
 return readingSection({title:a.scope==='product'?'':a.root?.displayLabel||a.label,intro:'Для цели нужны все условия. Способы внутри столбца проверяются по отдельности или в сочетании.',content:(!count?emptyState({title:'Текущие проверки ещё не записаны',description:'Сохранённые условия и способы доступны ниже. Рабочие состояния проверок ещё не указаны.'}):'')+hypothesisBoard({label:'Способы выполнения условий',content:conditions.map(p=>{
  const tracks=workingTracks(a,p),other=checks(a,p.id).filter(h=>!h.track);
  return hypothesisLane({id:'condition-'+p.id,title:p.displayLabel||p.label,criterion:p.criterion&&p.criterion!==(p.displayLabel||p.label)?p.criterion:'',assessment:assessmentBar({value:p.confidence?.percent,showLabel:false,explanation:`<p>${esc(p.label)}</p>${assessment(p.confidence)}`,attributes:{'data-evidence-key':p.id+':confidence','data-hypothesis-estimate':p.id}}),actions:conditionAction(a,p),content:conditionFeedback(a,p)+tracks.map(h=>trackCard(a,p,h)).join('')+(other.length?`${tracks.length?'<h3 class="os-hypothesis-lane-options-title">Другие способы</h3>':''}<div class="os-hypothesis-lane-tracks" data-hypothesis-alternatives-for="${esc(p.id)}">${other.map(h=>alternativeCard(a,p,h)).join('')}</div>`:!tracks.length&&count?'<p class="os-hypothesis-lane-empty">Способы ещё не записаны.</p>':''),attributes:{'data-hypothesis-condition':p.id}})
 }).join('')})});
}
function audienceSelector(a){
 if(model.audiences.length===1&&a.scope==='product')return '';
 return hypothesisChoices({label:'Аудитории и общие пути к цели',variant:'audience',content:model.audiences.map(item=>hypothesisChoice({label:item.root?.displayLabel||item.label,variant:'audience',estimateContent:item.scope==='product'?'':assessmentBar({value:item.confidence,label:'Уверенность в пути',showLabel:false,explanation:calculation(item),attributes:{'data-evidence-key':item.segmentId+':audience','data-hypothesis-audience-estimate':item.segmentId}}),selected:audienceKey(item)===audienceKey(a),attributes:{'data-hypothesis-audience':audienceKey(item),'aria-label':item.label}})).join('')});
}
function renderOverview(focusSelector=''){
 const a=audience();if(!a)return;
 root.innerHTML=collectionLayout({header:pageHeader({title:'Карта гипотез',level:2}),content:`<div data-hypothesis-overview>${goal()}${knowledge()}${a.scope==='product'?audienceSelector(a):readingSection({title:'Сегменты',content:audienceSelector(a)})}${board(a)}</div>`});
 if(focusSelector)root.querySelector(focusSelector)?.focus({preventScroll:true});
}
export function openHypothesis(id,origin,cardMap=model){
 const a=cardMap.audiences.find(a=>[...a.hypotheses,...(a.methods||[])].some(h=>h.id===id));if(!a)return;const h=[...a.hypotheses,...(a.methods||[])].find(h=>h.id===id);const e=h.experiment||(h.level==='foundation'?h.criterionProtocol:null),children=checks(a,id).filter(child=>!child.track),measurement=h.criterionProtocol?[]:methods(a,id).filter(m=>!m.track);
 panel?.close({restoreFocus:false});
 const parent=h.parentId&&a.hypotheses.find(n=>n.id===h.parentId);
 panel=evidencePanel({title:h.label,trigger:origin,content:(a!==audience()&&a.scope!=='product'?readingSection({content:`<p>Сегмент: ${esc(a.root?.displayLabel||a.label)}</p>`}):'')+(parent?.level==='test'?readingSection({title:'Родительский способ',content:`<p>${note(parent.label,parent.source)}</p>`}):'')+(h.level==='foundation'?readingSection({title:'Условие',content:`<p>${note(h.label,h.source)}</p>${h.criterion&&h.criterion!==h.label?`<p>${esc(h.criterion)}</p>`:''}`}):'')+(e?readingSection({title:'Проверка',content:`${e.learning?`<p><strong>Что узнаем:</strong> ${esc(e.learning)}</p>`:''}<p>${note(e.method,e.source)}</p><dl class="hypothesis-facts">${[['Измеряем',e.metric],['Продолжаем',e.pass],['Меняем или останавливаем',e.fail],['Данных недостаточно',e.inconclusive],['Срок',e.deadline],['Бюджет',e.budget]].map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`}):h.level==='foundation'?'':'<p>Способ проверки ещё не определён.</p>')+(e?.result?readingSection({title:'Результат проверки',content:`<p>${note(e.result.summary,e.result.source)}</p><p>${esc(formatDate(e.result.measuredAt))}</p>`}):'')+(h.track?readingSection({title:'Текущий трек',content:`<p>${note(trackStates[h.track.state]||trackStates.unknown,h.track.source)}</p>${h.track.currentTest?`<p>${esc(h.track.currentTest)}</p>`:''}<p>${note(h.track.nextStep,h.track.source)}</p>${h.track.reason?`<p>${esc(h.track.reason)}</p>`:''}${h.track.observedAt?`<p>Зафиксировано ${esc(formatDate(h.track.observedAt))}</p>`:''}${h.track.dueAt?`<p>До ${esc(formatDate(h.track.dueAt))}</p>`:''}${h.track.waitingFor?`<p>Ждём: ${esc(h.track.waitingFor)}</p>`:''}${h.track.uncertainties?.length?`<ul>${h.track.uncertainties.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:''}`}):'')+(h.contribution?.combinations?.length?readingSection({title:'Сочетания способов',content:h.contribution.combinations.map(c=>`<h3>${esc(c.label)}</h3>${combinationContent(a,c)}`).join('')}):'')+(h.moves?.length?readingSection({title:'Задачи в общем плане',content:h.moves.map(m=>`<p>${note(m.label,m.source)} · ${esc(m.status)}</p>`).join('')+`<a href="#skills">Открыть сохранённые задачи</a>`}):'')+(measurement.length?readingSection({title:'Как измерим условие',content:measurement.map(measurementPreview).join('')}):'')+(h.level!=='foundation'&&children.length?readingSection({title:'Дочерние гипотезы',content:hypothesisList({content:children.map(h=>preview(h)).join('')})}):'')});
 panel.element.dataset.hypothesisDialog='';panel.element.addEventListener('click',event=>{const b=event.target.closest('[data-hypothesis-open]');if(b)openHypothesis(b.dataset.hypothesisOpen,origin,cardMap)});
 return panel;
}
function bind(){if(root.dataset.bound)return;root.dataset.bound='true';root.addEventListener('change',event=>{if(event.target.hasAttribute('data-hypothesis-map')){model.map={id:event.target.value};knowledgeId='';hypothesisId='';remember();mount({force:true})}});root.addEventListener('click',event=>{
 const b=event.target.closest('button');if(!b)return;
 if(b.dataset.knowledgeSelect){knowledgeId=b.dataset.knowledgeSelect;hypothesisId='';remember();renderOverview(`[data-knowledge-select="${CSS.escape(knowledgeId)}"]`);return}
 if(b.dataset.hypothesisSelect){hypothesisId=b.dataset.hypothesisSelect;remember();renderOverview(`[data-hypothesis-select="${CSS.escape(hypothesisId)}"]`);return}
 if(b.hasAttribute('data-hypothesis-retry')){mount({force:true});return}
 if(b.dataset.hypothesisAudience){audienceId=b.dataset.hypothesisAudience;hypothesisId='';remember();renderOverview(`[data-hypothesis-audience="${CSS.escape(audienceId)}"]`);return}
 if(b.dataset.hypothesisOpen)openHypothesis(b.dataset.hypothesisOpen,b);
 });
}
async function mount({force=false}={}){
 root=document.querySelector('#view-hypotheses');if(!root)return;bind();const seq=++requestId;root.setAttribute('aria-busy','true');
 if(!model||force)root.innerHTML=collectionLayout({header:pageHeader({title:'Карта гипотез',level:2}),content:loadingState({label:'Загружаю карту гипотез…'})});
 try{
  let stored={};try{stored=JSON.parse(sessionStorage.getItem(`hypotheses:${location.origin}`)||'{}')}catch{}
  const response=await fetch('/api/hypotheses'+(stored.mapId?'?mapId='+encodeURIComponent(stored.mapId):''));if(!response.ok)throw Error('Данные недоступны');const next=await response.json();if(seq!==requestId)return;
  if(next.issue)throw Error(next.issue);
  if(model?.revision===next.revision&&!force&&root.firstElementChild)return;
  if(next.missing&&next.maps.length){sessionStorage.removeItem(`hypotheses:${location.origin}`);return mount({force:true})}
  model=next;audienceId=stored.audienceId||audienceId;knowledgeId=stored.knowledgeId||knowledgeId;hypothesisId=stored.hypothesisId||hypothesisId;
  if(!next.map||!next.audiences.length){root.innerHTML=collectionLayout({header:pageHeader({title:'Карта гипотез',level:2}),content:(next.map?goal():'')+emptyState({title:'Карта ещё не заполнена',description:(next.map?'':'Начните с цели и срока. ')+'Для каждой выбранной аудитории запишите ключевые гипотезы и конкретные проверки. Поручите агенту заполнить карту по правилам Product OS; он сохранит её в общей памяти продукта.'})});return}
  renderOverview();
 }catch(error){if(seq!==requestId)return;model=null;root.innerHTML=collectionLayout({header:pageHeader({title:'Карта гипотез',level:2}),content:emptyState({kind:'unavailable',title:'Не удалось загрузить гипотезы',description:error.message,actions:button({label:'Повторить',variant:'primary',attributes:{'data-hypothesis-retry':''}})})})}finally{if(seq===requestId)root.setAttribute('aria-busy','false')}
}
window.ProductHypotheses={mount};
