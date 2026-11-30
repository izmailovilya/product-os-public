import {ProductTabs} from './product-tabs.js'
import {escapeHTML as e,button,textLink,collectionLayout,detailLayout,emptyState,notice,loadingState,sourceNote,sourceList,readingSection,paperSurface,field,filterBar,disclosure,imageFocus,pagination,filterLink,topicNav} from './ui-components.js'
import {createReadCache} from './read-resource.js'
const elementsCache=createReadCache({accept:value=>value?.state==='ready'&&value.elements?.length>0})

const list=v=>Array.isArray(v)?v:[]
const countWords=(number,one,few,many)=>{const mod10=number%10,mod100=number%100;return mod10===1&&mod100!==11?one:mod10>=2&&mod10<=4&&(mod100<10||mod100>=20)?few:many}
const roles={screen:{title:'Screen',plural:'Screens and states',purpose:'',listPurpose:'Saved screen states and sequences.'},component:{title:'Component',plural:'Components',purpose:'An individual interface part.',listPurpose:'Individual interface parts.'},composition:{title:'Composition',plural:'Compositions',purpose:'A combination of components used in a screen or flow.',listPurpose:'Combinations of components used in screens and flows.'},rule:{title:'Rule',plural:'Rules',purpose:'A rule for copy, layout, or interaction.',listPurpose:'Rules for copy, layout, and interaction.'}}
const roleGroup=row=>row.role==null?'unclassified':Object.hasOwn(roles,row.role)?row.role:'unknown'
// Older catalogues record real screen sequences without assigning a component role.
const inView=(row,view)=>!view||roleGroup(row)===view||
  (view==='screen'&&row.format==='screen-flow'&&list(row.steps).length>0)
const roleText=row=>row.role==null?'Role not specified':roles[row.role]?.title||'Unknown role: '+row.role
const rolePurpose=role=>roles[role]?.listPurpose||(role==='unclassified'?'These entries have no saved role.':role==='unknown'?'These entries have roles this catalogue cannot yet recognise.':'Components are individual parts. Compositions combine them. Rules describe copy, layout, and behaviour.')
const statuses={proposed:'Proposal',selected:'Selected by owner',implemented:'Implemented'}
function elementQuery(state,query=new URLSearchParams()) {
 for(const key of ['category','status','role','page','step','library','documents'])if(state[key]&&!(key==='page'&&Number(state[key])===1))query.set(key,key==='documents'?'1':String(state[key]))
 return query
}
export function elementRoute(state={}) {
 const query=elementQuery(state)
 return 'library/elements'+(state.element?'/'+encodeURIComponent(state.element):'')+(query.size?'?'+query:'')
}
export function designElementRoute(state={}) {
 const query=new URLSearchParams({view:'elements'})
 if(state.element)query.set('element',state.element)
 return 'library/design?'+elementQuery(state,query)
}
const prose=text=>typeof text==='string'?text.split(/\n\s*\n/).map(p=>`<p>${e(p).replaceAll('\n','<br>')}</p>`).join(''):''
const imageURL=(data,row,media,step='')=>media.previewURL||'/api/product-elements/image?'+new URLSearchParams({productId:data.productId,element:row.id,...(step?{step}:{})})
function picture(data,row,media,step='') {
 if(!media)return ''
 const url=imageURL(data,row,media,step),title=list(row.steps).find(s=>s.id===step)?.title||row.title
   // The enlargement is an auxiliary action next to the image, not a framed control that interrupts it.
  return `<div class="product-element-media"><div class="os-actions">${button({label:'Enlarge',variant:'link',attributes:{'data-element-image-focus':row.id,'data-element-image-step':step,'aria-label':'Enlarge image: '+title,'aria-haspopup':'dialog'}})}</div><figure class="product-element-picture"><div data-element-image-loading>${loadingState({label:'Loading image…'})}</div><img data-element-raster src="${e(url)}" alt="${e(media.alt)}" ${media.width?`width="${e(media.width)}"`:''} ${media.height?`height="${e(media.height)}"`:''}><div data-element-image-error hidden>${notice({kind:'warning',message:'Image unavailable. The description and sources are available below.'})}</div></figure></div>`
}
function sourceAction(row) {
 return sourceNote({text:'Element sources',title:'Sources',variant:'link',content:sourceList({entries:list(row.sources).map(s=>({title:s.label,href:s.available===false?'':'/source?path='+encodeURIComponent(s.path),relation:s.available===false?'The saved source file is unavailable.':'',meta:s.path}))})})
}
function statePage(data) {
 return emptyState({kind:['error','unsupported'].includes(data.state)?'unavailable':'first-use',title:data.state==='awaiting'?'Materials pending':data.state==='unregistered'?'No product elements yet':'Catalogue unavailable',description:data.message,actions:button({label:'Reload catalogue',variant:'primary',attributes:{'data-elements-retry':true}})})
}
function renderCards(data,rows,state,link) {
 const categories=new Map(list(data.categories).map(category=>[category.id,category.title]))
 const hasRoles=list(data.elements).some(row=>row.role!=null)
 const cards=rows.map(row=>{
  const meta=[hasRoles?roleText(row):'',categories.get(row.category),statuses[row.status]].filter(Boolean).map(e).join(' · ')
  return `<article class="product-element-card">
    <p class="product-element-meta">${meta}</p>
    <h3>${link(row.title,{...state,element:row.id})}</h3>
    <p>${e(row.summary)}</p>${picture(data,row,row.preview)}
  </article>`
 })
 return `<div class="product-element-grid">${cards.join('')}</div>`
}
function renderBoardGroup(data,group,routeFor) {
 const link=(label,state)=>textLink({label,href:'#'+routeFor(state)})
 const rows=list(data.elements),overview=group==='elements'
 const issues=overview&&list(data.issues).length?notice({kind:'warning',message:data.issues.join('\n')}):''
 if(!['ready','unregistered'].includes(data.state))return issues+statePage(data)
 const matches=rows.filter(row=>overview
   ? !inView(row,'component')&&!inView(row,'screen')
   : inView(row,group))
 const emptyTitle=overview?'No product elements yet':group==='component'?'No components documented yet':'No screen states documented yet'
 const cards=matches.length?renderCards(data,matches.slice(0,6),{},link):''
 const empty=!cards&&(!overview||!rows.length)?emptyState({title:emptyTitle}):''
 const more=overview&&rows.length>6?link('All product elements',{}):matches.length>6?link(group==='component'?'All components':'All screens',{role:group}):''
 return issues+cards+empty+(more?`<div class="design-board-more">${more}</div>`:'')
}
export function renderElements(data,state={},{product={},workspaceName='',nav='',library=false,routeFor=elementRoute}={}) {
 const link=(label,state)=>textLink({label,href:'#'+routeFor(state)})
 const rows=list(data.elements),issues=list(data.issues).length?notice({kind:'warning',message:data.issues.join('\n')}):''
 const header=title=>ProductTabs.header(product,'elements',{title:library&&title==='Product elements'?'Product elements':title,workspaceName})
 if(data.state!=='ready')return collectionLayout({header:header('Product elements'),nav,content:statePage(data)})
 // The legacy generic catalog label names this same product topic, not a separate collection.
 const productName=product.displayLabel||product.displayName||product.label||workspaceName
 const catalogTitle=data.title&&data.title!=='Product elements'&&data.title!==`Reusable elements for ${productName}`?data.title:''
 const categories=list(data.categories),hasRoles=rows.some(r=>r.role!=null),parent={...state,element:'',step:''}
 if(state.element){
  const row=rows.find(r=>r.id===state.element)
  if(!row)return detailLayout({header:header('Element not found'),nav,back:link('← Back to product elements',parent),content:emptyState({kind:'unavailable',description:'The saved link is outdated or the element has not been added.'})})
  const steps=list(row.steps),requested=steps.findIndex(s=>s.id===state.step),index=requested>=0?requested:0,step=steps[index]
  const category=categories.find(c=>c.id===row.category)?.title||''
   // One link per direction: the previous screen sits above the step, the next one below it.
   const previousControl=steps.length>1&&index>0?`<nav class="os-actions" aria-label="Previous screen in this element">${link('← Previous screen',{...state,step:steps[index-1].id})}</nav>`:''
   const nextControl=steps.length>1&&index<steps.length-1?`<nav class="os-actions" aria-label="Next screen in this element">${link('Next screen →',{...state,step:steps[index+1].id})}</nav>`:''
   const screenStates=row.role==='screen'&&step
   const stateContent=screenStates?readingSection({title:'Screen states',content:topicNav({
     label:'Screen state',active:step.id,items:steps.map(item=>({
       id:item.id,label:item.title,href:'#'+routeFor({...state,step:item.id}),
     })),
   })+picture(data,row,step.media,step.id)+prose(step.description)}):''
   const stepContent=screenStates?stateContent:step?readingSection({title:step.title,intro:steps.length>1?`Screen ${index+1} of ${steps.length}`:'',content:`${previousControl}<div class="product-element-step">${picture(data,row,step.media,step.id)}<div class="product-element-step-note">${prose(step.description)}</div></div>${nextControl}`}):''
  const persona=row.persona?readingSection({title:'About this character',content:prose(row.persona)}):''
  const speech=row.speech?readingSection({title:'How they speak',content:`<blockquote>${e(row.speech)}</blockquote>`}):''
  const table=row.table?`<div class="product-element-table" role="region" aria-label="${e(row.title)} table" tabindex="0"><table><thead><tr>${list(row.table.columns).map(c=>`<th scope="col">${e(c)}</th>`).join('')}</tr></thead><tbody>${list(row.table.rows).map(r=>`<tr>${list(r).map(c=>`<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:''
  const related=list(row.relatedIds).map(id=>rows.find(r=>r.id===id)).filter(Boolean)
  const relatedTitle=row.role==='screen'&&related.every(r=>r.role==='component')?'Components on this screen':related.every(r=>r.role==='screen')?'Screens using this element':'Related elements'
  const relatedLink=r=>link(r.title,{...state,element:r.id,step:'',...(state.role&&(row.role==='screen'||r.role==='screen')?{role:r.role,page:1}:{})})
  const relatedSection=related.length?readingSection({title:relatedTitle,content:`<ul>${related.map(r=>`<li>${relatedLink(r)}</li>`).join('')}</ul>`}):''
   // The source control names its own content, so no abstract "basis of the element" heading repeats it.
   return detailLayout({className:'product-element-detail',back:link('← Back to product elements',parent),header:header(row.title),nav,notice:issues+(state.step&&requested<0?notice({kind:'warning',message:'The linked screen was not found. The first screen of this element is shown.'}):''),content:paperSurface({className:'product-element-surface',content:`<p class="product-element-meta">${[hasRoles||row.role!=null?roleText(row):'',category,statuses[row.status]].filter(Boolean).map(e).join(' · ')}</p>${row.role!=null&&row.role!=='screen'?`<p>${e(roles[row.role]?.purpose||'The saved role is not recognised.')}</p>`:''}${prose(row.summary)}${prose(row.context)}${!step?picture(data,row,row.preview):''}${persona}${speech}${stepContent}${prose(row.body)}${row.text!==row.body?prose(row.text):''}${table}${relatedSection}${readingSection({content:sourceAction(row)+(row.dataRef?disclosure({title:'Data for AI',content:`<p>${e(row.dataRef)}</p>`}):'')})}`})})
 }
 const unknownCategory=state.category&&!categories.some(c=>c.id===state.category),unknownStatus=state.status&&!Object.hasOwn(statuses,state.status),unknownRole=state.role&&!Object.hasOwn(roles,state.role)&&!['unclassified','unknown'].includes(state.role),unknown=unknownCategory||unknownStatus||unknownRole
 const filtered=rows.filter(r=>(!state.category||r.category===state.category)&&(!state.status||r.status===state.status)&&inView(r,state.role)),size=12,total=Math.max(1,Math.ceil(filtered.length/size)),requested=Number(state.page),page=Math.min(total,Math.max(1,Number.isSafeInteger(requested)?requested:1)),normalized={...parent,page}
 const count=category=>rows.filter(r=>(!category||r.category===category)&&(!state.status||r.status===state.status)&&inView(r,state.role)).length
 const options=(items,value)=>items.map(([id,label])=>`<option value="${e(id)}"${id===(value||'')?' selected':''}>${e(label)}</option>`).join('')
 const roleRows=rows.filter(r=>(!state.category||r.category===state.category)&&(!state.status||r.status===state.status))
 const roleOptions=[['','All'],...Object.entries(roles).map(([id,r])=>[id,r.plural]),...(rows.some(r=>roleGroup(r)==='unclassified')?[['unclassified','No role specified']]:[]),...(rows.some(r=>roleGroup(r)==='unknown')?[['unknown','Unknown roles']]:[])]
 const roleNav=hasRoles||state.role?`<nav class="os-actions" aria-label="Element roles">${roleOptions.map(([role,label])=>filterLink({label:label+' · '+roleRows.filter(r=>inView(r,role)).length,href:'#'+routeFor({...parent,role,page:1}),active:role===(state.role||'')})).join('')}</nav><p>${e(rolePurpose(state.role))} The diagrams illustrate the saved entries.</p>`:''
 const filters=roleNav+filterBar({label:'Element filters',open:state.filtersOpen,active:Boolean(state.category||state.status),content:field({name:'category',label:'Category',type:'select',attributes:{id:'product-elements-category','data-element-filter':'category'},optionsHtml:(unknownCategory?`<option value="${e(state.category)}" selected disabled>Linked category unavailable</option>`:'')+options([['',`All categories · ${count('')}`],...categories.map(c=>[c.id,`${c.title} · ${count(c.id)}`])],state.category)})+field({name:'status',label:'Element status',type:'select',attributes:{id:'product-elements-status','data-element-filter':'status'},optionsHtml:(unknownStatus?`<option value="${e(state.status)}" selected disabled>Linked status unavailable</option>`:'')+options([['','All statuses'],...Object.entries(statuses)],state.status)})+(state.category||state.status?button({label:'Clear filters',href:'#'+routeFor({library:state.library,documents:state.documents})}):'')})
 const cards=filtered.length?renderCards(data,filtered.slice((page-1)*size,page*size),normalized,link):''
 const title=state.category?categories.find(c=>c.id===state.category)?.title||'Category unavailable':state.role?(roles[state.role]?.plural||roleOptions.find(([id])=>id===state.role)?.[1]||'Role unavailable'):'All elements'
 const resultContext=[state.role?(roles[state.role]?.plural||roleOptions.find(([id])=>id===state.role)?.[1]||'Role unavailable'):'',state.status&&!unknownStatus?`Status: ${statuses[state.status]}`:''].filter(Boolean).join(' · ')
 const pages=()=>pagination({page,pages:total,total:filtered.length,size,label:'Element pages',context:resultContext,href:p=>'#'+routeFor({...parent,page:p})})
 const missingView=['component','screen'].includes(state.role)&&!rows.some(row=>inView(row,state.role))
 const emptyTitle=missingView?(state.role==='screen'?'No screen states documented yet':'No components documented yet'):(rows.length?'No elements match these filters':'The catalogue is empty')
 return collectionLayout({className:'product-elements',header:header('Product elements'),nav,filters,notice:issues+(unknown?notice({kind:'warning',message:'This link contains an unavailable filter. Select an available filter or clear all filters.'}):''),content:(catalogTitle||!hasRoles?`<p>${catalogTitle?`Catalogue: ${e(catalogTitle)}. `:''}${!hasRoles?'Saved parts and the rules that describe how they work together. The diagrams illustrate the saved entries.':''}</p>`:'')+readingSection({title,content:pages()+(cards||emptyState({kind:rows.length?'no-results':'first-use',title:emptyTitle,description:missingView?'Other saved elements are available in the full list.':hasRoles?'Change the role or filters, or open all elements.':'Choose another category or open all elements.',actions:link('All elements',{library:state.library,documents:state.documents})}))+(total>1?pages():'')})})
}
export function mountElements(root,{productId,versionKey='',product={},workspaceName='',nav='',state={},data,library=false,routeFor=elementRoute,preview=false,navigate=route=>window.AtlasNavigation?.navigate(route)}={}) {
 const abort=new AbortController();let disposed=false,panel
 function closeImage(){panel?.close({restoreFocus:false});panel?.destroy();panel=null}
 const groups=preview?[...root.querySelectorAll('[data-board-group]')]:[]
 function render(value){
  if(disposed)return
  closeImage()
  data={...value,productId}
  if(preview){
   for(const group of groups)group.innerHTML=renderBoardGroup(data,group.dataset.boardGroup,routeFor)
  }else{
   root.innerHTML=renderElements(data,state,{product,workspaceName,nav,library,routeFor})
  }
  root.removeAttribute('aria-busy')
  for(const img of root.querySelectorAll('[data-element-raster]')){const figure=img.closest('figure'),loading=figure.querySelector('[data-element-image-loading]'),error=figure.querySelector('[data-element-image-error]'),loaded=()=>{loading.hidden=true},failed=()=>{img.hidden=true;loading.hidden=true;error.hidden=false};img.addEventListener('load',loaded,{signal:abort.signal});img.addEventListener('error',failed,{signal:abort.signal});if(img.complete)img.naturalWidth?loaded():failed()}}
 async function load(refresh=false){
  const url='/api/product-elements?'+new URLSearchParams({productId})
  const cached=!refresh&&elementsCache.peek(url,{version:versionKey})
  if(cached){render(cached);return}
  root.setAttribute('aria-busy','true')
  const pending=loadingState({label:'Loading product elements…'})
  if(preview){
   for(const group of groups)group.innerHTML=pending
  }else root.innerHTML=collectionLayout({
   header:ProductTabs.header(product,'elements',{title:library?'Product elements':'Product elements',workspaceName}),nav,content:pending,
  })
  try{render(await elementsCache.load(url,{version:versionKey,refresh}))}
  catch{render({state:'error',message:'Could not load the catalogue. Try again.'})}
 }
 root.addEventListener('change',event=>{const control=event.target.closest('[data-element-filter]');if(control&&navigate)navigate(routeFor({...state,element:'',step:'',page:1,[control.dataset.elementFilter]:control.value}))},{signal:abort.signal})
 root.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-element-image-focus]')
  if(trigger){
   const row=list(data?.elements).find(r=>r.id===trigger.dataset.elementImageFocus),step=list(row?.steps).find(s=>s.id===trigger.dataset.elementImageStep),media=step?step.media:row?.preview
   if(!media)return
    closeImage();panel=imageFocus({src:imageURL(data,row,media,step?.id),alt:media.alt,title:'Element image',trigger,context:`<p>${e(row.title)}</p>${step?`<p>Screen «${e(step.title)}»</p>`:''}${step?prose(step.description):prose(row.summary)}${sourceAction(row)}`});return
  }
  if(event.target.closest('[data-elements-retry]'))load(true);const anchor=event.target.closest('a[href^="#library/elements"]');if(anchor&&navigate&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){event.preventDefault();event.stopPropagation();navigate(anchor.hash.slice(1))}
 },{signal:abort.signal})
 const ready=data?(render(data),Promise.resolve()):load()
 return {ready,destroy(){disposed=true;closeImage();abort.abort()}}
}
