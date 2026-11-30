import { signalNavigation } from './assets/signal-navigation.js'
import * as UI from './ui-components.js'
const text=value=>typeof value==='string'?value:''
const esc=UI.escapeHTML
export const isFeedbackChannel=node=>node?.type==='channel'&&Object.prototype.hasOwnProperty.call(node.data||{},'feedbackLoop')
const loopOf=node=>{const value=node?.data?.feedbackLoop;return value&&typeof value==='object'&&!Array.isArray(value)&&value.version===1?value:null}
const unsupported='Консоль пока не умеет открывать эту версию сценария.'
const sendingState=loop=>text(loop.state)||(loop.automatic?'Пока неизвестно, включена ли отправка.':'')
export function renderFeedbackList(nodes=[]) {
  const rows=nodes.filter(isFeedbackChannel)
  if(!rows.length)return UI.emptyState({kind:'first-use',title:'Сценариев пока нет',description:'Здесь будут вопросы пользователям и условия, когда их задать.'})
  return `<div class="comm-channel-grid" data-feedback-list>${rows.map(node=>{
   const loop=loopOf(node)
   const platform=text(node.data?.platform)
   const meta=platform?`<p>${esc(platform)}</p>`:''
   const href='#channel/'+encodeURIComponent(node.id)
   if(!loop)return UI.summaryCard({title:node.label,href,className:'comm-channel-entry',meta,content:UI.notice({kind:'warning',message:unsupported})})
   const state=sendingState(loop)
   return UI.summaryCard({title:node.label,href,className:'comm-channel-entry',meta,content:UI.proseFacts({items:[
    {label:'Кого спрашиваем',value:esc(text(loop.audience))||'Пока не описано'},
    {label:'Когда спрашиваем',value:esc(text(loop.moment))||'Пока не описано'},
    {label:'Что хотим узнать',value:esc(text(loop.learning))||'Пока не описано'},
    {label:'Проверяемая гипотеза',value:esc(text(loop.hypothesis))||'Пока не записана'},
    {label:'Как спрашиваем',value:esc(loop.automatic?'Автоматически':'Вручную')}
   ]})+(state?`<p>${esc(state)}</p>`:'')})
  }).join('')}</div>`
}
export function renderFeedbackDetail(node,{source=''}={}) {
  const loop=loopOf(node)
  const platform=text(node.data?.platform)
  const header=UI.pageHeader({title:node.label,back:UI.textLink({label:'← Фидбэк-лупы',href:'#communications?tab=feedback'}),context:platform?`<p class="os-secondary-text">Площадка: ${esc(platform)}</p>`:''})
  if(!loop)return header+signalNavigation('feedback')+UI.emptyState({kind:'unavailable',title:'Описание сценария недоступно',description:unsupported})+source
  const paragraph=value=>text(value)?`<p>${esc(value)}</p>`:''
  const questions=Array.isArray(loop.questions)?loop.questions.filter(q=>typeof q==='string'&&q.trim()):[]
  const sections=[
   {id:'feedback-audience',title:'Кого и когда спрашиваем',content:paragraph(loop.audience)+paragraph(loop.moment)},
   {id:'feedback-learning',title:'Что хотим узнать',content:paragraph(loop.learning)||'<p>Пока не указано, что хотим узнать.</p>'},
   {id:'feedback-questions',title:'Что спросить',content:paragraph(loop.questionNote)+(questions.length?`<ol>${questions.map(q=>`<li>${esc(q)}</li>`).join('')}</ol>`:paragraph(loop.noQuestions)||'<p>Вопросы пока не записаны.</p>')},
   {id:'feedback-trigger',title:loop.automatic?'Когда уходит сообщение':'Как связаться с пользователем',content:paragraph(loop.rule)+paragraph(loop.contactPolicy)+paragraph(sendingState(loop))},
   {id:'feedback-decision',title:'Гипотеза и решение',content:paragraph(loop.hypothesis)+paragraph(loop.decision)},
   ...(source?[{id:'feedback-source',title:'Основания',content:source}]:[])
  ]
  return `<div class="comm-channel-detail" data-feedback-detail>${header}${signalNavigation('feedback')}${sections.map(section=>UI.readingSection(section)).join('')}</div>`
}
