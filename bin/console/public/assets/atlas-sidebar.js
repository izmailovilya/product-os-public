import {brandSignature} from '../ui-components.js'

export function mountAtlasSidebar(nav) {
 const brand=nav.querySelector('.atlas-nav-brand .os-brand')
 brand.outerHTML=brandSignature({workspace:brand.querySelector('#productName')?.textContent||''})
 const toggle=nav.querySelector('#atlasMenuToggle')
 const menu=nav.querySelector('#atlasNavigationItems')
 const title=nav.querySelector('#atlasCurrentSection')
 let compact=false,menuOpen=false

 function syncMenu(){
  const next=toggle.getClientRects().length>0
  if(next!==compact)menuOpen=false
  compact=next
  nav.dataset.menuOpen=String(menuOpen)
  toggle.setAttribute('aria-expanded',String(compact&&menuOpen))
  const hidden=compact&&!menuOpen
  menu.inert=hidden
  if(hidden)menu.setAttribute('aria-hidden','true')
  else menu.removeAttribute('aria-hidden')
 }
 function reveal(){
  const active=nav.querySelector('.atlas-nav-button[aria-current="page"]')
  if(!active||compact)return
  const item=active.getBoundingClientRect(),box=nav.getBoundingClientRect()
  if(item.top<box.top)nav.scrollTop+=item.top-box.top
  else if(item.bottom>box.bottom)nav.scrollTop+=item.bottom-box.bottom
 }
 function activate(match,fallback){
  let label=fallback
  for(const item of nav.querySelectorAll('.atlas-nav-button')){
   const active=match(item)
   item.classList.toggle('atlas-nav-active',active)
   if(active){item.setAttribute('aria-current','page');label=item.textContent.trim()}
   else item.removeAttribute('aria-current')
   if(item.hasAttribute('aria-pressed'))item.setAttribute('aria-pressed',String(active))
  }
  title.textContent=label
  if(compact)menuOpen=false
  syncMenu()
  reveal()
 }
 toggle.addEventListener('click',()=>{menuOpen=!menuOpen;syncMenu();reveal()})
 nav.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!compact||!menuOpen)return
  event.preventDefault()
  event.stopPropagation()
  menuOpen=false
  syncMenu()
  toggle.focus()
 })
 const observer=new ResizeObserver(()=>{
  syncMenu()
  document.body.style.setProperty('--atlas-mobile-nav-height',`${nav.getBoundingClientRect().height}px`)
  reveal()
 })
 observer.observe(nav)
 window.addEventListener('pagehide',()=>observer.disconnect())
 window.addEventListener('pageshow',()=>observer.observe(nav))
 syncMenu()
 return {activate}
}
