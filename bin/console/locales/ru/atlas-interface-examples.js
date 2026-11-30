import * as UI from './ui-components.js'
import {downloadRoadmap,renderRoadmapSection} from './assets/atlas-overview.js'

const sampleNote='Команда сохраняет решения после встречи.'
const paragraph=text=>`<p>${UI.escapeHTML(text)}</p>`
const exampleLink=(label,anchor)=>UI.textLink({label,href:'/design-system#'+anchor})
const operation=(label,command,options={})=>UI.button({label,...options,attributes:{'data-interface-action':command}})
const body=content=>UI.paperSurface({content})
const selectItems=['Проверка первого результата','Исследование выбора','Обзор рабочих задач']
const sampleImage='/assets/reference-example.png'
const sourceExample=()=>UI.sourceNote({text:sampleNote,title:'Запись встречи',content:UI.sourceList({entries:[{title:'Запись встречи',meta:'Пример источника для проверки компонента',quote:'Команда договорилась сохранить решения после встречи.'}]})})
const attributes={ 'data-interface-input':true }

export const variantsFor = {
  pagination:[['1','Страница 1'],['2','Страница 2'],['3','Страница 3']],
  buttons:[['default','Доступна'],['disabled','Недоступна']],
  field:[['default','Обычное'],['error','Ошибка'],['disabled','Недоступно']],
  selection:[['menu','В меню'],['reports','В отчётах'],['observations','В наблюдениях']],
  status:[['loading','Загрузка'],['empty','Пока пусто'],['no-results','Нет совпадений'],['error','Ошибка']],
  editor:[['default','Форма'],['error','Ошибка сохранения']],
  roadmap:[['ready','Есть этапы'],['empty','Этапов нет'],['error','Ошибка']],
  image:[['default','Доступно'],['error','Файл недоступен']],
}
export function examplesFor(component) {return variantsFor[component.example]||[['default','Пример']]}

function selection(variant) {
  const items=variant==='menu'?['Обзор','Продукт','Отчёты']:variant==='observations'?['Запрос помощи','Возврат к заданию','Ответ без продолжения']:selectItems
  const mechanism=variant==='menu'?'Открыт раздел':variant==='observations'?'Выбрано наблюдение':'Предпросмотр'
  const rows=items.map((label,index)=>{
    const selected=index===0?'aria-current="page"':''
    const text=UI.escapeHTML(label)
    if(variant==='observations')return `<a href="/atlas#behavior" class="os-selection-item" data-interface-action="select" ${selected}>${text}</a>`
    return `<button type="button" class="os-selection-item" data-interface-action="select" ${variant==='menu'?selected:`aria-pressed="${index===0}"`}>${text}</button>`
  }).join('')
  return `<div data-interface-selection-list>
    <div role="group" aria-label="${UI.escapeHTML(mechanism)}" class="os-ruled-selection-list">${rows}</div>
    <p role="status" data-interface-output>${UI.escapeHTML(mechanism)}: ${UI.escapeHTML(items[0])}</p>
    ${variant==='menu'?'':UI.button({label:variant==='observations'?'Открыть историю':'Открыть полный отчёт',href:variant==='observations'?'/atlas#behavior':'/atlas#reports',attributes:{'data-interface-action':'open-selection'}})}
    </div><div id="interface-selection-detail" hidden></div>`
}

function roadmapData(variant) {
  const populated=['ready','partial','no-goal','editing'].includes(variant)
  return {
    goal:variant==='no-goal'?'':'Участники находят принятые решения.',
    outcomes:populated?[{id:'first',title:'Первое решение сохранено',status:'Фокус',signal:'Участник находит решение без повторного вопроса.',fact:'Основание — запись встречи.'}]:[],
    focusOutcome:'first',
  }
}

function roadmap(variant) {
  const data=roadmapData(variant)
  return renderRoadmapSection({roadmap:data,goal:data.goal,
    error:variant==='error'?{message:'Не удалось прочитать роадмап.'}:undefined})
}

export function componentExample(component,variant,{surface=true}={}) {
  const key=component.example
  let content
  switch(key){
    case 'buttons':
      content=operation('Сохранить','save',{variant:'primary',disabled:variant==='disabled'})+' '+operation('Отменить','cancel')
      break
    case 'links': content=UI.recordLinks({items:[{label:'Обзор продукта',href:'#overview'},{label:'Отчёты',href:'#reports'}]}); break
    case 'field':
      content=UI.field({label:'Название',value:variant==='error'?'':'Проверка первого результата',error:variant==='error'?'Введите название.':'',disabled:variant==='disabled',attributes})
      break
    case 'filter':
      content=UI.filterBar({open:true,content:UI.field({label:'Вид отчёта',type:'select',optionsHtml:'<option>Все отчёты</option><option>Проверки</option>',attributes:{'data-interface-filter':true}})})+'<p role="status" data-interface-output>Показаны все отчёты</p>'
      break
    case 'pagination':
      content=UI.pagination({total:24,pages:3,page:Number(variant),size:8,href:page=>`#library/atlas-components?item=pagination&case=${page}`})
      break
    case 'disclosure': content=UI.disclosure({title:'Источник материала',content:paragraph('Запись рабочей встречи 12 ноября.')}); break
    case 'dialog': content=operation('Открыть диалог','dialog',{variant:'primary'}); break
    case 'popover': content=operation('Посмотреть основание','popover'); break
    case 'selection': content=selection(variant); break
    case 'header':
      content=UI.pageHeader({title:'План проверки',level:2,description:'Команда проверяет, где теряются решения.',actions:operation('Открыть проверку','dialog')}); break
    case 'topics':
      content=UI.topicNav({label:'Пример тем профиля',active:'overview',items:[{id:'overview',label:'Профиль',href:'#map'},{id:'reports',label:'Отчёты',href:'#reports'}]}); break
    case 'layout':
      content=UI.collectionLayout({header:UI.pageHeader({title:'Сегменты',level:2}),content:UI.summaryCard({title:'Команды с согласованием',content:paragraph(sampleNote)})}); break
    case 'reading':
      content=UI.readingSection({title:'Что узнали',content:paragraph(sampleNote)+paragraph('Запись встречи связана с рабочей задачей.')}); break
    case 'surface': content=body(paragraph(sampleNote)); break
    case 'facts':
      content=UI.proseFacts({items:[{label:'Период',value:paragraph('11–17 ноября')},{label:'Договорённость',value:paragraph(sampleNote)}]}); break
    case 'card':
      content=UI.summaryCard({title:'Команды с согласованием',href:'#map',content:paragraph(sampleNote)}); break
    case 'badge': content=UI.badge({label:'Есть результат',tone:'positive'})+' '+UI.segmentMarker({label:'Команды',colorIndex:0}); break
    case 'image':
      content=(variant==='error'?'':`<img src="${sampleImage}" alt="Пример исходного экрана" width="320" height="200">`)+operation('Увеличить изображение',variant==='error'?'missing-image':'image'); break
    case 'source': content=paragraph('Основание доступно из фразы: ') + `<p>${sourceExample()}</p>`; break
    case 'status':
      content=variant==='loading'?UI.loadingState({label:'Загружаем список…'}):UI.emptyState({kind:variant==='error'?'unavailable':variant==='no-results'?'no-results':'first-use',title:variant==='error'?'Не удалось загрузить список':variant==='no-results'?'Совпадений нет':'Записей пока нет',description:variant==='error'?'Повторите загрузку.':variant==='no-results'?'Измените условия отбора.':'Сохранённые записи появятся здесь.',actions:variant==='error'?operation('Повторить','component-retry'):''})
      break
    case 'editor':
      content=UI.editorLayout({content:UI.field({label:'Название гипотезы',value:'Доступ к решениям после встречи',error:variant==='error'?'Сохранение недоступно. Проверьте соединение.':'',attributes}),actions:operation('Сохранить','save',{variant:'primary'})+' '+operation('Отменить','cancel')})
      break
    case 'comparison':
      content=UI.comparisonRows({leftLabel:'Команды',rightLabel:'Все участники',rows:[{label:'Поиск после встречи',left:paragraph('Доступно основание.'),right:paragraph('Сведения уточняются.')}]}); break
    case 'hypothesis':
      content=UI.hypothesisRow({title:'Запись ускоряет поиск решений',method:'Найти одно решение без уточнений',metric:'Время поиска',context:sampleNote,actions:operation('Открыть гипотезу','dialog')}); break
    case 'knowledge':
      content=UI.knowledgeQuestion({question:'Где участники ищут решения?',known:paragraph('Ответ ещё уточняется.'),nextStep:'Сверить запись встречи с участником.'}); break
    case 'roadmap': content=roadmap(variant); break
    case 'job-graph': content=paragraph('Согласовать решение → сохранить его → найти при следующей встрече.')+exampleLink('Открыть пример графа','catalog-job-graph'); break
    case 'signals': content=UI.summaryCard({title:'Просьба показать ответ',content:paragraph('4 из 17 разобранных разговоров.'),actions:UI.textLink({label:'К наблюдениям',href:'#behavior'})}); break
    case 'conversation': content='<blockquote>'+UI.escapeHTML('Покажи последнюю реплику текстом.')+'</blockquote>'+operation('Открыть историю','dialog'); break
    case 'reference': content=UI.summaryCard({title:'Выбор отчёта',content:paragraph('Строка обновляет предпросмотр. Открытие документа доступно отдельно.'),actions:exampleLink('Открыть пример референса','catalog-product-references')}); break
    case 'identity': content=UI.brandCanvas({content:UI.brandTypography({family:'Onest',sample:'Запись встречи'})})+exampleLink('Открыть пример айдентики','catalog-product-library'); break
    case 'landing': content=paragraph('Сохраните договорённости после встречи.')+exampleLink('Открыть разметку','catalog-landing'); break
    case 'research': content=UI.readingSection({title:'Условия выбора',content:'<p>'+sourceExample()+'</p>'})+exampleLink('Открыть пример досье','catalog-customer-reading'); break
    case 'report': content=selection('reports'); break
    case 'tasks': content=UI.summaryCard({title:'Проверка первого результата',content:paragraph('Контекст и действия готовы к просмотру.'),actions:operation('Подготовить запуск','dialog')}); break
    default: throw Error('Unknown interface example: '+key)
  }
  const example=content+'<p data-interface-feedback role="status" hidden></p>'
  return surface?body(example):example
}

export function screenExample(screen,entry,{surface=true}={}) {
  const wrap=surface?body:content=>content
  if(screen.id==='overview'&&entry.id!=='loading')return wrap(roadmap(entry.id)+
    (entry.id==='partial'?UI.notice({kind:'error',message:'Карта гипотез недоступна.',actions:operation('Повторить','screen-retry')}):'')+
    (entry.id==='editing'?UI.editorLayout({content:UI.field({label:'Гипотеза',value:'Запись встречи помогает найти решение'}),actions:operation('Закрыть','cancel')}):''))
  if(entry.id==='loading')return wrap(UI.loadingState({label:`Загрузка: ${screen.title}`}))
  if(entry.id==='empty'||entry.id==='error'){
    return wrap(UI.emptyState({kind:entry.id==='error'?'unavailable':'first-use',title:entry.title,description:entry.condition,
      actions:entry.actions.includes('Повторить')||entry.actions.includes('Повторить загрузку')?operation('Повторить','screen-retry',{variant:'primary'}):''}))
  }
  const elements=`<ul>${entry.content.map(item=>`<li>${UI.escapeHTML(item)}</li>`).join('')}</ul>`
  return wrap(UI.readingSection({title:screen.title,content:elements+
    (entry.id==='partial'?UI.notice({kind:'warning',message:entry.condition}):'')}))
}

export function mountExample(root,{setCase,variant}) {
  const abort=new AbortController()
  let overlay
  root.addEventListener('click',event=>{
    const opener=event.target.closest('[data-interface-action],[data-overview-retry],[data-download-roadmap]')
    if(!opener)return
    const action=opener.dataset.interfaceAction
    if(opener.matches('a')){event.preventDefault();event.stopPropagation()}
    if(opener.hasAttribute('data-overview-retry')){
      setCase('ready')
      return
    }
    if(opener.hasAttribute('data-download-roadmap')){
      downloadRoadmap(roadmapData(variant),{filename:'пример-роадмапа.md'})
      return
    }
    if(action==='screen-retry'||action==='component-retry'){
      setCase(action==='screen-retry'?'ready':'loading')
      return
    }
    if(action==='select'){
      event.preventDefault()
      const menu=variant==='menu'
      const currentPage=menu||variant==='observations'
      for(const row of root.querySelectorAll('[data-interface-action="select"]')){
        if(currentPage){
          if(row===opener)row.setAttribute('aria-current','page')
          else row.removeAttribute('aria-current')
        }else row.setAttribute('aria-pressed',String(row===opener))
      }
      root.querySelector('[data-interface-output]').textContent=
        (menu?'Открыт раздел: ':variant==='observations'?'Выбрано наблюдение: ':'Предпросмотр: ')+opener.textContent
      return
    }
    if(action==='image'||action==='missing-image'){
      overlay=UI.imageFocus({src:action==='image'?sampleImage:'/assets/interface-example-unavailable.png',title:'Изображение',alt:'Пример исходного экрана',trigger:opener})
      return
    }
    if(action==='popover'){
      const element=document.createElement('div')
      element.setAttribute('popover','manual')
      element.className='os-popover'
      document.body.append(element)
      const popover=UI.popover({element,trigger:opener,content:body(paragraph(sampleNote)+UI.button({label:'Закрыть'})),onClose:()=>element.remove()})
      element.querySelector('button').addEventListener('click',()=>popover.close())
      overlay={close(){popover.close(false)}}
      return
    }
    if(action==='open-selection'){
      event.preventDefault()
      const current=root.querySelector('[data-interface-action="select"]:is([aria-pressed="true"],[aria-current="page"])')
      const detail=root.querySelector('#interface-selection-detail')
      detail.innerHTML=UI.detailLayout({
        back:UI.textLink({label:variant==='observations'?'К наблюдению':'К списку отчётов',href:'/atlas#library/atlas-components?item=selection',attributes:{'data-interface-action':'selection-back'}}),
        header:UI.pageHeader({title:current.textContent,level:2}),
        content:paragraph(variant==='observations'?'Опорная реплика: «Покажи последнюю реплику текстом».':sampleNote),
      })
      root.querySelector('[data-interface-selection-list]').hidden=true
      detail.hidden=false
      const heading=detail.querySelector('h2')
      heading.tabIndex=-1
      heading.focus()
      return
    }
    if(action==='selection-back'){
      event.preventDefault()
      root.querySelector('#interface-selection-detail').hidden=true
      root.querySelector('[data-interface-selection-list]').hidden=false
      root.querySelector('[data-interface-action="open-selection"]').focus()
      return
    }
    if(action==='dialog'){
      const title=opener.textContent
      const element=document.createElement('dialog')
      element.className='os-dialog'
      element.setAttribute('aria-label',title)
      element.innerHTML=UI.pageHeader({title,level:2,actions:UI.button({label:'Закрыть',attributes:{'data-os-close':true}})})+paragraph(sampleNote)
      document.body.append(element)
      const dialog=UI.dialog(element)
      element.addEventListener('close',()=>{dialog.destroy();element.remove()},{once:true})
      overlay=dialog.open(opener)
      return
    }
    const feedback=root.querySelector('[data-interface-feedback]')
    if(feedback){feedback.textContent=action==='save'?'Пример сохранён.':'Действие отменено.';feedback.hidden=false}
  },{signal:abort.signal})
  root.addEventListener('change',event=>{
    if(event.target.matches('[data-interface-filter]'))
      root.querySelector('[data-interface-output]').textContent=event.target.value==='Проверки'?'Показаны проверки':'Показаны все отчёты'
  },{signal:abort.signal})
  root.addEventListener('submit',event=>event.preventDefault(),{signal:abort.signal})
  return ()=>{abort.abort();overlay?.close({restoreFocus:false})}
}
