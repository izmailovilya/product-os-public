import * as UI from './ui-components.js'
import {components} from './atlas-interface-components.js'
import {screens} from './atlas-interface-screens.js'
import {componentExample,examplesFor,mountExample,screenExample} from './atlas-interface-examples.js'

const e=UI.escapeHTML
const libraryRoute=(topic,{item='',sample='',group=''}={})=>{
  const query=new URLSearchParams()
  if(item)query.set('item',item)
  if(sample)query.set('case',sample)
  if(group)query.set('group',group)
  return 'library/atlas-'+topic+(query.size?'?'+query:'')
}
const catalogLink=(topic,item,label)=>UI.textLink({label,href:'#'+libraryRoute(topic,{item})})
const list=items=>`<ul>${items.map(item=>`<li>${item}</li>`).join('')}</ul>`
const textList=items=>list(items.map(e))
const section=(title,content,intro='')=>UI.readingSection({title,content,intro})
const paths=files=>textList(files)
const facts=items=>UI.proseFacts({items:items.map(([label,value])=>({label,value:`<p>${e(value)}</p>`}))})
const linkToScreen=screen=>UI.textLink({label:screen.live===screen.route?'Открыть экран':'Открыть раздел',href:'#'+screen.live})

function renderIndex(topic,entries,group) {
  const groups=[...new Set(entries.map(entry=>entry.group))]
  return (UI.field({
    label:'Раздел',type:'select',attributes:{'data-interface-group-select':true},
    optionsHtml:'<option value="">Все разделы</option>'+groups.map(name=>`<option value="${e(name)}"${group===name?' selected':''}>${e(name)}</option>`).join('')
  }))+groups.map(name=>`<div data-interface-group="${e(name)}"${group&&group!==name?' hidden':''}>${section(name,list(entries
    .filter(entry=>entry.group===name).map(entry=>UI.textLink({label:entry.title,href:'#'+libraryRoute(topic,{item:entry.id,group})}))))}</div>`).join('')
}

function renderComponent(component,variant){
  const usedIn=screens.filter(screen=>screen.componentIds.includes(component.id))
  return {
    preview:componentExample(component,variant),
    details:section('Правила',textList(component.rules),component.when)+
      (usedIn.length?section('На экранах',list(usedIn.map(screen=>catalogLink('screens',screen.id,screen.title)))):''),
  }
}
function renderScreen(screen,entry){
  const used=screen.componentIds.map(id=>components.find(component=>component.id===id))
  return {
    preview:screenExample(screen,entry),
    details:(screen.id==='overview'?section('Что видит человек',textList(entry.content)):'')+
      section('Действия',entry.actions.length?textList(entry.actions):'<p>В этом состоянии действия не доступны.</p>')+
      section('Проверка',facts([['Условие',entry.condition],['Результат',entry.check]]))+
      section('Компоненты',list(used.map(component=>catalogLink('components',component.id,component.title)))),
  }
}
function renderEntry(topic,entry,variant,group) {
  const isComponent=topic==='components'
  const available=isComponent?examplesFor(entry):entry.states.map(state=>[state.id,state.title])
  const requested=available.find(([id])=>id===variant)
  const selected=requested?.[0]||available[0][0]
  const result=isComponent?renderComponent(entry,selected):renderScreen(entry,entry.states.find(state=>state.id===selected))
  const chooser=available.length>1?UI.topicNav({label:isComponent?'Варианты примера':'Состояния экрана',active:selected,
    items:available.map(([id,label])=>({id,label,href:'#'+libraryRoute(topic,{item:entry.id,sample:id,group})}))}):''
  const back=UI.textLink({label:isComponent?'← Компоненты':'← Экраны и состояния',href:'#'+libraryRoute(topic,{group})})
  const sources=UI.disclosure({title:'Реализация и проверки',content:section('Код',paths(entry.sources))+
    (entry.exports?.length?section('Интерфейс',paths(entry.exports)):'')+section('Проверки',paths(entry.tests))})
  const note=variant&&!requested?UI.notice({kind:'warning',message:'Состояние по ссылке отсутствует. Открыто первое доступное.'}):''
  const previewName=isComponent||entry.id==='overview'?'Пример':'Пример состава'
  return {selected,html:UI.detailLayout({
    back,
    header:UI.pageHeader({title:entry.title,actions:isComponent?'':linkToScreen(entry)}),
    nav:chooser,notice:note,
    content:section(previewName,`<div data-interface-preview>${result.preview}</div>`)+result.details+sources,
  })}
}

export function mountInterfaceCatalog(root,{topic,state={},navigate}){
  const entries=topic==='components'?components:screens
  const entry=entries.find(record=>record.id===state.interfaceItem)
  const group=entries.some(record=>record.group===state.interfaceGroup)?state.interfaceGroup:''
  const abort=new AbortController()
  let freeExample
  if(entry){
    const {selected,html}=renderEntry(topic,entry,state.interfaceCase,group)
    root.innerHTML=html
    freeExample=mountExample(root.querySelector('[data-interface-preview]'),{
      variant:selected,
      setCase:sample=>navigate(libraryRoute(topic,{item:entry.id,sample,group}))
    })
  }else if(state.interfaceItem){
    root.innerHTML=UI.pageHeader({title:'Запись не найдена'})+UI.emptyState({kind:'unavailable',
      actions:UI.textLink({label:topic==='components'?'К компонентам':'К экранам и состояниям',href:'#'+libraryRoute(topic,{group})})})
  }else{
    root.innerHTML=UI.collectionLayout({content:renderIndex(topic,entries,group)})
    root.addEventListener('change',event=>{
      if(!event.target.matches('[data-interface-group-select]'))return
      navigate(libraryRoute(topic,{group:event.target.value}),{replace:true})
    },{signal:abort.signal})
  }
  return {ready:Promise.resolve(),destroy(){abort.abort();freeExample?.()}}
}
