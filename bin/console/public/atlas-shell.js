import './atlas-route.js'
import {mountAtlasSidebar} from './assets/atlas-sidebar.js'

const sidebar=mountAtlasSidebar(document.querySelector('.atlas-navigation'))
const viewport=document.querySelector('#galaxyViewport')

/* The full router owns outlet visibility. The sidebar only presents navigation. */
function apply(route=window.AtlasRouteState.read()){
 document.body.classList.add('atlas-console')
 viewport.classList.add('atlas-enabled')
 for(const view of document.querySelectorAll('.view')){
  const active=view.dataset.view===route.contentTab
  view.hidden=!active
  view.inert=!active
 }
 sidebar.activate(item=>item.id===route.navigationId,({communications:'Каналы коммуникации',channel:'Канал',material:'Материал'}[route.kind])||'Product')
}
window.AtlasAppShell={apply}
apply()
