/* Route-derived shell state must be available before workspace data loads. */
(() => {
 const roots={
  'research-brief':'tab-skills',product:'atlasProductToggle',library:'atlasLibraryToggle','product-jobs':'atlasProductJobsToggle',signals:'atlasSignalsToggle',behavior:'atlasSignalsToggle',jobs:'atlasJobsToggle',attribution:'atlasAttributionToggle',map:'galaxyMapToggle',job:'galaxyMapToggle',segment:'galaxyMapToggle',
  people:'galaxyMapToggle',person:'galaxyMapToggle',competitor:'galaxyFleetToggle',hangar:'galaxyFleetToggle','search-optimization':'atlasSearchOptimizationToggle',
  overview:'tab-overview',reports:'tab-reports',skills:'tab-skills'
 };
 const decode=value=>{try{return decodeURIComponent(value)}catch{return value}};
 function read(hash=location.hash){
  let route=String(hash||'').replace(/^#/,'')||'overview';
  if (/^(?:next|product\/actions)(?:\?|$)/.test(route)) {
    const search = route.includes('?') ? route.slice(route.indexOf('?')) : '';
    route = (new URLSearchParams(search).has('work-report') ? 'reports' : 'skills') + search;
  }
  if(route.split('?')[0]==='product/jobs')route='jobs'+(route.includes('?')?'?'+route.split('?')[1]:'');
  const [legacyPath,legacyQuery='']=route.split('?');
  if(/^product\/references(\/|$)/.test(legacyPath))route=legacyPath.replace(/^product\//,'library/')+(legacyQuery?'?'+legacyQuery:'');
  if(['library/components','library/screens'].includes(legacyPath)){
    const params=new URLSearchParams({view:'elements',role:legacyPath==='library/screens'?'screen':'component'});
    const item=new URLSearchParams(legacyQuery).get('item');
    if(item)params.set('element',item);
    route='library/design?'+params;
  }
  const elementsBookmark=/^(?:product|library)\/elements(?:\/|$)/.test(legacyPath);
  if(legacyPath==='product/materials'||elementsBookmark){
    const query=new URLSearchParams(legacyQuery),library=query.get('library');
    route=legacyPath==='product/materials'||query.get('documents')==='1'
      ? 'library/documents'+(library?'?'+new URLSearchParams({library}):'')
      : 'product-jobs';
  }
  if(/^library\/?(\?|$)/.test(route))route='library/design'+(route.includes('?')?'?'+route.split('?')[1]:'');
  if (route.split('?')[0] === 'hypotheses') route = 'overview?board=1';
  if (route.split('?')[0] === 'product/goals') route = 'product';
  if(route==='comms')route='communications';
  if(route.startsWith('product-detail/'))route='product';
  if(route.startsWith('segment-detail/')){const [path,search]=route.split('?');route='segment/'+path.split('/')[1]+'/checks'+(search?'?'+search:'')}
  const kind=decode(route.split('?')[0].split('/')[0]||'product');
  const contentTab=['overview','reports','skills'].includes(kind)?kind:'map';
  return{
   route,kind,contentTab,
   navigationId:kind==='communications'&&new URLSearchParams(route.split('?')[1]).get('tab')==='feedback'?'atlasSignalsToggle':
    ['communications','channel','material'].includes(kind)?null:roots[kind]||'galaxyMapToggle',
   mode:kind==='hangar'?'fleet':['communications','channel','material'].includes(kind)?'communications':'map',
   mapView:kind==='product'?'product':'map'
  };
 }
 // Transient history belongs to the route owner. Its callbacks contain no feature state.
 const layers=new Map();let serial=0,pending=false,queued=[];
 const layerIds=()=>Array.isArray(history.state?.atlasLayers)?history.state.atlasLayers:[];
 function cleanState(state=history.state){const next={...state};delete next.atlasLayers;return next}
 function later(action){if(pending)queued.push(action);else action()}
 function traverse(count,after){if(after)queued.push(after);if(pending)return;pending=true;history.go(-count)}
 // popstate runs before the browser restores fragment focus. Consumers that
 // return focus wait for our queue and those rendering turns, including Back.
 function whenSettled(){return new Promise(resolve=>{
  const check=()=>later(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(pending)check();else resolve()
  })));check()
 })}
 function dismiss(ids,reason){for(const id of [...ids].reverse()){const layer=layers.get(id);if(layer){layers.delete(id);layer.dismiss(reason)}}}
 const overlays={
  open(dismissLayer){const id=`layer-${++serial}`;layers.set(id,{dismiss:dismissLayer,url:location.href});later(()=>{if(layers.has(id))history.pushState({...history.state,atlasLayers:[...layerIds(),id]},'')});return id},
  close(id){if(!layers.has(id))return;layers.delete(id);later(()=>{const ids=layerIds(),index=ids.indexOf(id);if(index<0)return;dismiss(ids.slice(index+1),'parent');traverse(ids.length-index)})},
  whenSettled,
  get active(){return layers.size>0}
 };
 // The pending traversal is our own dismissal, not page navigation. Queue a new
 // route until it completes so close-and-navigate cannot race history.back().
 window.addEventListener('popstate',event=>{
  if(pending){event.stopImmediatePropagation();pending=false;const actions=queued;queued=[];for(const action of actions)later(action);return}
  const allowed=new Set(layerIds());dismiss([...layers.keys()].filter(id=>!allowed.has(id)||layers.get(id).url!==location.href),'history');
  const live=layerIds().filter(id=>layers.has(id));if(live.length!==layerIds().length)history.replaceState({...cleanState(),...(live.length?{atlasLayers:live}:{})},'');
 },true);
 window.addEventListener('hashchange',()=>dismiss([...layers.keys()].filter(id=>layers.get(id).url!==location.href),'route'),true);
 function write(route,{replace=false,state={}}={}){
  const next=read('#'+route);let committed;
  next.committed=new Promise(resolve=>committed=resolve);
  const commit=()=>{history[replace?'replaceState':'pushState'](cleanState(state),'','#'+next.route);publishRoute();committed()};
  dismiss([...layers.keys()],'route');
  later(()=>{const ids=layerIds();if(ids.length)traverse(ids.length,commit);else commit()});return next
 }
 function remember(value){history.replaceState({...history.state,...value},'')}
 function subscribe(listener){const change=()=>{const state=read();if(location.hash!=='#'+state.route)write(state.route,{replace:true,state:history.state||{}});listener(state)};window.addEventListener('popstate',change);window.addEventListener('hashchange',change);return()=>{window.removeEventListener('popstate',change);window.removeEventListener('hashchange',change)}}

 // BB embeds Atlas on a separate loopback origin. Share only its fragment
 // with the specific parent so it can restore this product after remounting.
 const bbOrigin=new URLSearchParams(location.search).get('bb-atlas-origin');
 const bbRouteMessage='bb:atlas-route';
 const embeddedInBb=window.parent!==window&&/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(bbOrigin||'');
 let lastPublishedHash='';
 function publishRoute(){
  if(!embeddedInBb||!location.hash||location.hash===lastPublishedHash)return;
  lastPublishedHash=location.hash;
  window.parent.postMessage({type:bbRouteMessage,hash:lastPublishedHash},bbOrigin);
 }
 if(embeddedInBb){
  window.navigation?.addEventListener('currententrychange',publishRoute);
  window.addEventListener('hashchange',publishRoute);
  window.addEventListener('popstate',publishRoute);
  publishRoute();
 }
 window.AtlasRouteState={read,write,remember,subscribe,overlays};
})();
