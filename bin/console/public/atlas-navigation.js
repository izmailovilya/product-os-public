import './atlas-shell.js';
import {mountOverview} from './assets/atlas-overview.js';
import './atlas.js';
import {isFeedbackChannel} from './feedback-loops.js';
/* Reading-console routes. Objects have one address; previews never own another page. */
(() => {
 if(!['/','/atlas'].includes(location.pathname))return;
 const $=s=>document.querySelector(s),reader=$('#atlasReadingPage'),viewport=$('#galaxyViewport');
 const host=document.createElement('section');host.id='atlasObjectPage';host.hidden=true;host.setAttribute('aria-label','Страница объекта');viewport.append(host);
 const back=document.createElement('div');back.id='atlasRouteContext';back.hidden=true;viewport.append(back);
 const contextSize=new ResizeObserver(()=>viewport.style.setProperty('--atlas-context-height',`${back.getBoundingClientRect().height}px`));contextSize.observe(back);window.addEventListener('pagehide',()=>contextSize.disconnect(),{once:true});
 const pendingPage=$('#atlasRouteLoading');
 function clearPendingPage(){pendingPage.hidden=true;pendingPage.replaceChildren()}
 const nativePanel=$('#galaxyPanel');
 function mountAttributionPage(element){
  element.innerHTML=window.OSUI.detailLayout({fill:true,header:window.OSUI.pageHeader({title:'Карта атрибуции'}),content:'<div data-attribution-mount></div>'});
  const unmount=window.JobFlow.mountAttribution(element.querySelector('[data-attribution-mount]'));
  return()=>{unmount();element.replaceChildren()};
 }

 let featureUnmount=null;
 let interactionVersion=0, pointerNavigation=false;
 document.addEventListener('pointerdown',()=>{pointerNavigation=true},true);
 document.addEventListener('keydown',()=>{pointerNavigation=false},true);
 for(const event of ['pointerdown','keydown','focusin'])document.addEventListener(event,()=>interactionVersion++,true);
 const cache=new Map();let current=window.AtlasRouteState.read().route,applying=false,sequence=0,lastPerson='',ready=false;
 const enc=encodeURIComponent,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const parts=route=>route.split('?')[0].split('/').map(value=>{try{return decodeURIComponent(value)}catch{return value}});
 const query=route=>new URLSearchParams(route.split('?')[1]||'');
 function label(route){const [kind,id,tab]=parts(route),g=window.__productGalaxySnapshot?.galaxy;if(kind==='job'||kind==='person'&&tab==='job')return 'Работа';if(kind==='person'){const p=g?.segments.flatMap(s=>s.participants||[]).find(p=>p.id===id);if(p)return p.displayName}return kind==='segment'?g?.segments.find(s=>s.id===id)?.displayLabel||'Сегмент':kind==='person'?'Досье респондента':kind==='competitor'?'Конкурент':kind==='channel'?'Канал':({overview:'Overview','research-brief':'Бриф исследования',product:'Product',library:'Product library','product-jobs':'Работы продукта',signals:'Сигналы пользователей',behavior:'Поведение пользователей',jobs:'Job map',attribution:'Карта атрибуции','search-optimization':'Поисковая оптимизация',map:'Segments',people:'Все респонденты',hangar:'Competitors',communications:'Коммуникации',material:'Материал',hypotheses:'Гипотезы',reports:'Отчёты',skills:'Скиллы'}[kind]||'Предыдущая страница')}
 const storageKey=()=>`product-os:navigation:${window.__productGalaxySnapshot?.workspace||location.origin}`;
 function loadCache(){try{for(const [key,value] of JSON.parse(sessionStorage.getItem(storageKey())||'[]')){if(value.reading)delete value.reading.filtersOpen;cache.set(key,value)}}catch{}}
 function capture(persist=true){const focused=document.activeElement;const data={scroll:host.scrollTop,windowScroll:window.scrollY,hangarScroll:$('#galaxyHangar').scrollTop,commScroll:$('#communicationsCenter').scrollTop,comm:window.ProductCommunications?.navigationState(),reading:window.AtlasContent?.capture(),focus:focused?.id?'#'+CSS.escape(focused.id):focused?.getAttribute('href')?'a[href='+JSON.stringify(focused.getAttribute('href'))+']':focused?.matches('[data-job-open]')?'[data-job-open='+JSON.stringify(focused.dataset.jobOpen)+']':null};cache.set(current,data);if(persist){window.AtlasRouteState.remember({atlasView:data});try{sessionStorage.setItem(storageKey(),JSON.stringify([...cache]))}catch{}}return data}
 function navMark(){
  const route=window.AtlasRouteState.read('#'+current);
  if(route.kind==='channel'){
   const [,id]=parts(current);
   const channel=window.__productGalaxySnapshot?.communications?.nodes?.find(node=>node.id===id);
   if(isFeedbackChannel(channel))route.navigationId='atlasSignalsToggle';
  }
  window.AtlasAppShell.apply(route);
 }
 function fallback(route){
  const [kind,id,tab]=parts(route);
  if(kind==='job'){
   const segment=query(route).get('segment'),galaxy=window.__productGalaxySnapshot?.galaxy;
   if(segment&&[...(galaxy?.segments||[]),...(galaxy?.subSegments||[])].some(item=>item.id===segment))return 'segment/'+enc(segment)+'/graph';
  }
  return kind==='library'?'library/'+(id||'design'):kind==='product'&&['development','brief'].includes(id)?'product/'+id:kind==='product'?'product':kind==='research-brief'?(id?'research-brief':'skills'):kind==='person'&&tab==='job'?`person/${enc(id)}/1`:kind==='person'?'people':kind==='competitor'?'hangar':kind==='channel'||kind==='material'?'communications':'map';
 }
 function context(){
  const [kind]=parts(current),from=history.state?.atlasFrom,destination=from||fallback(current);
  const [previousKind,,previousTopic]=parts(destination);
  const graphReturn=kind==='job'&&previousKind==='segment'&&previousTopic==='graph';
  const action=kind==='competitor'&&previousKind==='hangar'?'Back to competitors':graphReturn?'Back to the segment graph':from?'Вернуться: '+label(from):label(destination);
  back.hidden=['overview','segment','product','library','product-jobs','behavior','signals','jobs','attribution','search-optimization','map','hangar','communications','channel','material','hypotheses','reports','skills','people'].includes(kind);
  back.innerHTML=`<button type="button" data-atlas-back>← ${esc(action)}</button>${['job','competitor'].includes(kind)?'':`<span>${esc(label(current))}</span>`}`;
  viewport.classList.toggle('atlas-has-context',!back.hidden);
 }
 function storeRoute(route,replace=false,captureOld=true){const previous=captureOld?capture():null;const filters=reader.querySelector('.os-filter-disclosure');if(previous&&filters&&route.split('?')[0]===current.split('?')[0]){const saved=cache.get(route)||{};cache.set(route,{...saved,focus:previous.focus,reading:{...saved.reading,filtersOpen:filters.open}})}const identity=r=>{const p=parts(r);return p[0]==='person'&&p[2]==='job'?p.slice(0,4).join('/'):p.slice(0,2).join('/')};const sameObject=identity(route)===identity(current);const state={atlas:true,atlasFrom:replace||sameObject?history.state?.atlasFrom:current};const transition=window.AtlasRouteState.write(route,{replace,state});current=transition.route;context();navMark();return transition}
 function canLeave(){return window.ProductCommunications?.canLeave?.()!==false&&window.ProductResearchBrief?.canLeave?.()!==false}
 function readingRoute(route){const [kind,id]=parts(route),q=query(route);if(['communications','channel','material','hangar'].includes(kind)||kind==='product'&&id==='development'){q.delete('segment');return route.split('?')[0]+(q.size?'?'+q:'')}return route}
 async function navigate(route,{replace=false}={}){const actual=window.AtlasRouteState.read();if(parts(current)[0]==='hangar'&&actual.kind==='hangar')current=actual.route;route=window.AtlasRouteState.read('#'+readingRoute(route)).route;if(route?.startsWith('product-detail/'))route='product';if(!route||route===current)return;if(!canLeave())return;const path=route.split('?')[0],from=current.split('?')[0],fresh=['reports','library/references','library/documents'].includes(path)&&from!==path&&!from.startsWith(path+'/');const previous=current;const transition=storeRoute(route,replace);if(fresh){const saved=cache.get(route);if(saved?.reading)cache.set(route,{...saved,reading:{...saved.reading,filtersOpen:false}});const persistent=path==='reports'?$('#reportFilters'):null;const filters=persistent?.querySelector('.os-filter-disclosure');if(filters)filters.open=false}await transition.committed;if(current===transition.route)return apply(previous)}
 function notFound(title='Страница не найдена'){
  window.ProductGalaxy.setMode('map');reader.hidden=true;host.hidden=false;
  host.innerHTML=window.OSUI.emptyState({kind:'unavailable',title,description:title==='Страница не найдена'?'Такой страницы в консоли нет. Проверьте адрес.':'Возможно, запись удалена или ссылка устарела.',actions:window.OSUI.textLink({label:'← '+label(fallback(current)),href:'#'+fallback(current)})});
 }
 function routeError(kind,id,tab,q){
  const snapshot=window.__productGalaxySnapshot,galaxy=snapshot.galaxy;
  if(kind==='competitor'&&!galaxy.competitors?.some(item=>item.id===id))return 'Competitor not found';
  if(kind==='segment-detail'&&!galaxy.segments?.some(item=>item.id===id))return 'Segment not found';
  if(kind==='channel'&&!snapshot.communications?.nodes?.some(item=>item.id===id&&item.type==='channel'))return 'Канал не найден';
  if(kind==='material'&&!snapshot.communications?.nodes?.some(item=>item.id===id&&item.type==='artifact'&&item.data?.kind==='communication_material')&&!snapshot.communications?.legacy?.documents?.some(item=>item.id===id))return 'Материал не найден';
  if(kind==='product'&&id&&!['overview','goals','terms','positioning','development','actions','references','materials','brief'].includes(id))return 'Раздел продукта не найден';
  if(kind==='library'&&(!['design','identity','documents','references','atlas-components','atlas-screens'].includes(id)||tab&&id!=='references'))return 'Раздел библиотеки не найден';
  if(kind==='communications'&&q.get('tab')&&!['channels','feedback','paths','materials','research'].includes(q.get('tab')))return 'Раздел коммуникаций не найден';
  if(!['overview','reports','skills','product','library','product-jobs','behavior','signals','jobs','attribution','search-optimization','map','segment','segment-detail','people','person','job','competitor','hangar','channel','material','communications','research-brief'].includes(kind))return 'Страница не найдена';
 }

 function click(el){if(el)el.click()}
 function withinBehaviorQuestion(from,to){
  if(!from||reader.hidden||!reader.querySelector('.bh-workbench'))return false;
  const path=from.split('?')[0];
  if(!/^behavior\/[^/]+$/.test(path)||path!==to.split('?')[0])return false;
  const selectedWeek=reader.querySelector('[data-behavior-week]')?.value;
  const fromWeek=query(from).get('week'),toWeek=query(to).get('week');
  return fromWeek===toWeek||(!fromWeek&&toWeek&&selectedWeek&&query(selectedWeek).get('week')===toWeek);
 }
 async function apply(previousRoute,historyTraversal=false){
   if(!ready)return;const canonical=readingRoute(current);if(canonical!==current){const transition=storeRoute(canonical,true,false);await transition.committed;}const seq=++sequence,focusVersion=interactionVersion;applying=true;
  const [kind,id,tab,jobId,jobTab]=parts(current),q=query(current),saved=cache.get(current),research=window.ResearchPages;
  clearPendingPage();
  if(withinBehaviorQuestion(previousRoute,current)){
   try{
    await window.AtlasContent.render(null,{withinQuestion:true});
    if(seq===sequence&&historyTraversal&&saved?.reading){
     window.AtlasContent.restore(saved.reading);
     const focus=saved.focus&&document.querySelector(saved.focus);
     if(focus?.getClientRects().length)focus.focus({preventScroll:true});
    }
   }finally{if(seq===sequence)applying=false}
   return;
  }
  featureUnmount?.();featureUnmount=null;research?.hide();window.AtlasContent.unmount();nativePanel.hidden=true;viewport.append(nativePanel);host.hidden=true;host.replaceChildren();
  click($('[data-tab="'+(['overview','reports','skills'].includes(kind)?kind:'map')+'"]'));
  try{
   window.restoreConsoleRouteData();
   if(window.consoleRouteNeedsData()){
    reader.hidden=true;pendingPage.innerHTML=window.OSUI.loadingState({fill:true,label:'Загрузка данных раздела…'});pendingPage.hidden=false;
    try{await window.ensureConsoleRouteData()}finally{if(seq===sequence)clearPendingPage()}
    if(seq!==sequence)return;
   }
   const invalid=routeError(kind,id,tab,q);if(invalid){notFound(invalid);return}
   if(kind==='signals'){
    window.ProductGalaxy.setMode('map');reader.hidden=true;host.hidden=false;
    const root=document.createElement('div');host.replaceChildren(root);
    const {mountSignals}=await import('./assets/user-signals.js');
    if(seq===sequence){
      const dispose=await mountSignals(root,q,window.__productGalaxySnapshot.communications?.nodes||[]);
      if(seq===sequence)featureUnmount=dispose;else dispose?.();
    }
    return;
   }
   if(kind==='search-optimization'){
    window.ProductGalaxy.setMode('map');reader.hidden=true;host.hidden=false;
    const {mountSearchOptimization}=await import('./search-optimization.js');
    if(seq===sequence)featureUnmount=mountSearchOptimization(host);
    return;
   }
   if(kind==='attribution'){window.ProductGalaxy.setMode('map');reader.hidden=true;host.hidden=false;featureUnmount=mountAttributionPage(host);return}
   if(kind==='overview'){await mountOverview(q);return}
   if(kind==='reports'){
    const reportPath=q.get('work-report');
    if(reportPath)window.ProductWork.edit('',reportPath);
    return;
   }
   if(kind==='skills')return;
   window.ProductGalaxy.setMode(kind==='hangar'?'fleet':['communications','channel','material'].includes(kind)?'communications':'map');
   if(kind==='product'&&['goals','positioning','development','actions'].includes(id)){
    reader.hidden=true;host.hidden=false;window.ProductGalaxy.selectEntity('product',window.__productGalaxySnapshot.galaxy.product.id,{presentation:'page',topic:id,ideaId:id==='development'?tab||'':'',developmentSegment:''});
    host.append(nativePanel);nativePanel.classList.add('atlas-dossier-page');
   }else if(['person','people'].includes(kind)){
    reader.hidden=true;host.hidden=false;host.innerHTML='<p role="status">Открываю досье…</p>';
    if(kind==='people'){await research.registry();lastPerson=''}else if(lastPerson!==id){const loaded=await research.person(id);if(seq!==sequence||loaded===false)return;lastPerson=id}
    if(seq!==sequence)return;
    host.replaceChildren();host.append(research.dialog,research.jobDialog);research.showPerson();
    if(kind==='person'){research.section(tab==='job'?'1':tab||'0');if(tab==='job'){research.openJob(jobId);research.jobTab(jobTab||'context')}}
   }else if(kind==='competitor'||kind==='product-detail'||kind==='segment-detail'){
    reader.hidden=true;host.hidden=false;const type=kind.split('-')[0];window.ProductGalaxy.selectEntity(type,id||window.__productGalaxySnapshot.galaxy.product.id,{presentation:'page',topic:tab||'overview'});host.append(nativePanel);nativePanel.classList.add('atlas-dossier-page')
   }else if(['communications','channel','material'].includes(kind)){
    reader.hidden=true;
    const value=saved?.comm||{tab:'channels',segment:'',channel:'',channelOpen:false,material:'',contentEditor:''};
    if(!saved&&kind==='channel')Object.assign(value,{channel:id,channelOpen:true,channelView:q.get('view')||'overview'});
    if(!saved&&kind==='material')Object.assign(value,{tab:q.get('channel')?'channels':'materials',channel:q.get('channel')||'',channelOpen:!!q.get('channel'),channelView:'content',material:id,contentEditor:q.get('channel')?id:''});
    if(kind==='communications'&&!saved)value.tab=q.get('tab')||'channels';
    window.ProductCommunications.restoreNavigation(value);
   }else if(kind!=='hangar'){
    reader.hidden=false;await window.AtlasContent.render(saved?.reading);if(seq!==sequence)return;if(saved?.reading)window.AtlasContent.restore(saved.reading);
   }
  }catch(error){if(seq!==sequence)return;host.hidden=false;reader.hidden=true;console.error('Не удалось открыть страницу',error);host.innerHTML=window.OSUI.emptyState({kind:'unavailable',title:'Не удалось открыть страницу',description:'Проверьте подключение и повторите загрузку.',actions:window.OSUI.button({label:'Repeat',variant:'primary',attributes:{'data-route-retry':''}})+window.OSUI.textLink({label:'← '+label(fallback(current)),href:'#'+fallback(current)})})}
  finally {
   if(seq===sequence){
    applying=false;context();navMark();
    requestAnimationFrame(()=>{
     if(seq!==sequence||focusVersion!==interactionVersion)return;
     host.scrollTop=saved?.scroll||0;
     $('#communicationsCenter').scrollTop=saved?.commScroll||0;
     $('#galaxyHangar').scrollTop=saved?.hangarScroll||0;
     window.scrollTo(0,saved?.windowScroll||0);
     const restored=saved?.focus&&document.querySelector(saved.focus);
     if(restored&&restored.getClientRects().length){restored.focus({preventScroll:true});return}
     const section=kind==='competitor'&&!saved&&host.querySelector('[data-competitor-entry]');
     if(section){section.scrollIntoView({block:'start'});if(seq!==1&&!pointerNavigation){section.tabIndex=-1;section.focus({preventScroll:true})}return}
     // Keep the browser's initial tab order, including the skip link.
     if(seq===1||pointerNavigation)return;
     const view=document.querySelector('.view:not([hidden])');
     const title=[...(view?.querySelectorAll('h1,h2')||[])].find(el=>el.getClientRects().length);
     if(title){title.tabIndex=-1;title.focus({preventScroll:true})}
    });
   }
  }
 }
 // Keep the existing native modules and their write actions; intercept navigation only.
 function syncCommunicationRoute(){const s=window.ProductCommunications.navigationState();const suffix='';const route=s.contentEditor&&s.contentEditor!=='new'?`material/${enc(s.contentEditor)}?channel=${enc(s.channel)}&${suffix}`:s.material&&s.tab==='materials'?`material/${enc(s.material)}?${suffix}`:s.channelOpen&&s.tab==='channels'?`channel/${enc(s.channel)}?view=${enc(s.channelView)}&${suffix}`:`communications?tab=${enc(s.tab)}&${suffix}`;if(route!==current){storeRoute(route,false,false);cache.set(route,{comm:s,commScroll:0});context();navMark()}}
 document.addEventListener('change',event=>{if(event.target.hasAttribute('data-development-segment')&&parts(current).slice(0,2).join('/')==='product/development'){event.stopImmediatePropagation();navigate('product/development'+(event.target.value?'?segment='+enc(event.target.value):''));return}if(event.target.id==='commSegment'){capture();setTimeout(syncCommunicationRoute)}},true);
 document.addEventListener('click',event=>{
  if(applying&&!event.isTrusted)return;const anchor=event.target.closest('a[href^="#"]');if(anchor&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&anchor.hash!=='#atlasPageOutlet'){event.preventDefault();event.stopImmediatePropagation();let route=anchor.hash.slice(1);navigate(route);return}const b=event.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-route-retry')){apply();return}
  if(b.hasAttribute('data-manage-products')){event.preventDefault();$('#manageProducts').click();return}
  const routes={atlasProductToggle:'product',atlasLibraryToggle:'library/design',atlasProductJobsToggle:'product-jobs',atlasJobsToggle:'jobs',atlasAttributionToggle:'attribution',galaxyMapToggle:'map',galaxyFleetToggle:'hangar','tab-overview':'overview','tab-reports':'reports','tab-skills':'skills'};
  let route=b.dataset.productRoute||(b.dataset.productTab?'product/'+b.dataset.productTab:b.dataset.atlasRoute||routes[b.id]);
  if(b.hasAttribute('data-atlas-back')||(b.hasAttribute('data-research-close')&&b.closest('.research-page'))||b.hasAttribute('data-galaxy-close')){event.preventDefault();event.stopImmediatePropagation();if(history.state?.atlasFrom)navigate(history.state.atlasFrom);else navigate(fallback(current));return}
  if(b.dataset.person)route=`person/${enc(b.dataset.person)}`;
  if(b.hasAttribute('data-research-all'))route='people';
  if(b.dataset.jobOpen)route=`person/${enc(window.ResearchPages.personId)}/job/${enc(b.dataset.jobOpen)}/context`;
  if(b.hasAttribute('data-research-section'))route=`person/${enc(window.ResearchPages.personId)}/${b.dataset.researchSection}`;
  if(b.dataset.jobTab){const p=parts(current);route=`person/${enc(p[1])}/job/${enc(p[3])}/${b.dataset.jobTab}`}
  if(b.dataset.hangarAction==='segment')route='segment/'+enc(b.dataset.segmentId);
  if(b.dataset.hangarAction==='mentioned-solution')route='competitor/'+enc(b.dataset.solutionId);
  if(b.dataset.hangarAction==='dossier')route=`competitor/${enc(b.closest('[data-hangar-card]')?.dataset.hangarCard)}`;
  if(b.dataset.galaxySelect){const [type,id]=b.dataset.galaxySelect.split(':');route=type==='segment'?`segment/${enc(id)}`:type==='competitor'?`competitor/${enc(id)}`:null}
  const ideaId=b.dataset.galaxyValue||b.dataset.galaxyValueSelect||b.dataset.galaxyDependency;
  if(ideaId){const segment=parts(current)[0]==='segment'?parts(current)[1]:query(current).get('segment');route='product/development/'+enc(ideaId)+(segment?'?segment='+enc(segment):'')}
  if(route){event.preventDefault();event.stopImmediatePropagation();navigate(route);return}
  if(b.dataset.commAction&&['channel','graph-channel','tab','material','edit-channel-material','channel-view','channels-home','materials-home','close-channel-material'].includes(b.dataset.commAction)){
   capture();setTimeout(syncCommunicationRoute)
  }
 },true);
 window.addEventListener('atlas:action',event=>{
  const d=event.detail;if(d.action==='presentation')return;
  const route=d.action==='navigate'?d.route:d.action==='person'?`person/${enc(d.id)}`:d.action==='people'?'people':d.action==='full'?(d.kind==='segment'?`segment/${enc(d.id)}/checks`:`${d.kind==='competitor'?'competitor':d.kind+'-detail'}/${enc(d.id)}`):d.action==='communications'?'communications':null;
  if(route)navigate(route);
 });
 window.AtlasRouteState.subscribe(state=>{if(state.route===current)return;if(!canLeave()){window.AtlasRouteState.write(current,{replace:true,state:history.state||{}});return}capture(false);const previous=current;current=state.route;context();navMark();if(history.state?.atlasView)cache.set(current,history.state.atlasView);apply(previous,true)});
 // Mount once both runtime data and the reading renderer are initialized.
 function initialize(){if(ready||!window.AtlasContent.ready||!window.__productGalaxySnapshot||!window.ProductGalaxy)return;ready=true;loadCache();window.AtlasRouteState.write(current,{replace:true,state:{...history.state,atlas:true}});apply()}
 window.addEventListener('product-galaxy:ready',initialize);
 window.addEventListener('atlas:ready',initialize);
 window.AtlasNavigation={navigate,get route(){return current}};
 initialize();
})();
