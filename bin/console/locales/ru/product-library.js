import {topicNav,collectionLayout,loadingState,emptyState,button} from './ui-components.js'
import {mountIdentity} from './identity-reading.js'
export {renderIdentity,mountIdentity} from './identity-reading.js'
import {ProductTabs} from './product-tabs.js'
import {mountReferences} from './product-references.js'
import {designElementRoute,mountElements} from './product-elements.js'

export const libraryTopics=[['design','Дизайн'],['references','Референсы конкурентов']]
const designDetails={identity:'Айдентика','atlas-components':'Компоненты','atlas-screens':'Экраны и состояния'}
export function libraryNav(active,{library=''}={}){return topicNav({label:'Библиотека продукта',className:'library-tabs',active:designDetails[active]?'design':active,items:libraryTopics.map(([id,label])=>({id,label,href:'#library/'+id+(library&&['references','documents'].includes(id)?'?'+new URLSearchParams({library}):'')}))})}
export function mountLibrary(root,{productId,versionKey='',product={},workspaceName='',topic='design',state={},navigate=route=>window.AtlasNavigation?.navigate(route)}={}){
 const board=topic==='design'
 const identity=topic==='identity'
 const interfaceCatalog=['atlas-components','atlas-screens'].includes(topic)
 const title=topic==='documents'?'Документы':board?'Библиотека продукта':interfaceCatalog?designDetails[topic]+' Атласа':designDetails[topic]||libraryTopics.find(([id])=>id===topic)?.[1]||'Библиотека продукта'
 const options={productId,versionKey,state,navigate,product,workspaceName}
 const nav=libraryNav(topic,state)
 if(board&&state.designElementView)return mountElements(root,{...options,nav,routeFor:designElementRoute,state:state.designElements})
 root.innerHTML=collectionLayout({
  header:interfaceCatalog&&state.interfaceItem?'':ProductTabs.header(product,topic,{title,workspaceName}),
  nav:interfaceCatalog?'':nav,
  content:board?'<div data-product-design-board></div>':identity?'<section data-product-identity></section>':interfaceCatalog?'<section data-interface-catalog></section>':'<section data-product-references></section>'
 })
 if(board||interfaceCatalog){
  const content=root.querySelector(board?'[data-product-design-board]':'[data-interface-catalog]')
  let catalog,alive=true
  content.innerHTML=loadingState({label:board?'Загрузка доски…':'Загружаем каталог…'})
  const load=board?import('./product-design-board.js'):import('./atlas-interface-catalog.js')
  const ready=load.then(module=>{
   if(!alive)return
   catalog=board?module.mountDesignBoard(content,options):module.mountInterfaceCatalog(content,{topic:topic.slice('atlas-'.length),state,navigate})
   return catalog.ready
  }).catch(()=>{
   if(alive)content.innerHTML=emptyState({kind:'unavailable',title:board?'Доска не загрузилась':'Каталог не загрузился',actions:button({label:'Перезагрузить страницу',attributes:{'data-library-reload':true}})})
  })
  return {ready,destroy(){alive=false;catalog?.destroy()}}
 }
 if(identity)return mountIdentity(root.querySelector('[data-product-identity]'),options)
 return mountReferences(root.querySelector('[data-product-references]'),{...options,view:topic==='documents'?'materials':'references'})
}
