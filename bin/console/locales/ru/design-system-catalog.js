import {activateConversation,behaviorNextAction,conversationTimeline,questionRow,sessionList,sessionPage} from './user-behavior.js'
import {renderCollection,signalBoard} from './assets/user-signals.js'
import {renderFeedbackList,renderFeedbackDetail} from './feedback-loops.js'
import {mountIdentity,libraryNav} from './product-library.js'
import {identityExample} from './identity-example.js'
import {renderResearchBriefReading,resultView} from './research-brief.js';
import {jobGraphExample} from './job-graph-example.js'
import {mountElements} from './product-elements.js'
import {productElementExample} from './product-element-example.js'
import {mountReferences} from './product-references.js'
import {referenceExample} from './reference-example.js'
import {ProductTabs} from './product-tabs.js'
import {productAssumption,renderProductCapability,renderProductAdvantages,renderSegmentChecks,renderCompetitorDossier,renderProductDossier} from './dossier-content.js'
import {renderCustomerProfile,renderCustomerReading,mountCustomerProfiles} from './segment-collection.js'
import {renderAudienceIdeas} from './audience-ideas.js'
import * as UI from './ui-components.js'
import './annotation-popover.js'
import { landingPageContext, landingAnalysisIntro } from './landing-panel-context.js'
import {segmentSupportSummary} from './segment-support.js'
import {renderSegmentHierarchy} from './segment-collection.js'
import {SEGMENT_TOPICS,segmentTopicNav,segmentReading} from './segment-collection.js'
import {renderLandingBlock,renderPromiseMap} from './competitor-landing.js'
import {competitorPreview} from './competitor-preview.js'
const long='Команда с длительным согласованием документов и несколькими независимыми участниками принятия решения'
const actions=UI.textLink({label:'Открыть сегмент →',href:'#map'})+UI.textLink({label:'Открыть конкурента →',href:'#hangar'})+UI.button({label:'Основное действие',variant:'primary'})+UI.button({label:'Дополнительное'})+UI.button({label:'Недоступно',disabled:true})+UI.button({label:'Опасное действие',variant:'danger'})
const nav=UI.topicNav({label:'Пример тем',active:'overview',items:[{id:'overview',label:'Обзор'},{id:'sources',label:'Источники и расхождения'},{id:'history',label:'История исправлений'}]})
document.addEventListener('change',event=>{if(event.target.matches('[data-catalog-list-filter]'))UI.setFilterActive(event.target.closest('.os-filter-disclosure'),event.target.selectedIndex>0)})
const filter=UI.filterBar({content:UI.field({label:'Тип решения',type:'select',attributes:{'data-catalog-list-filter':true},optionsHtml:'<option>Все типы</option><option>Альтернатива с длинным названием</option>'})})
const sourceExamples={
 'dense':{title:'Основания утверждения',entries:[{title:'Интервью участника А',relation:'Основание рядом с утверждением',author:'Участник А · вымышленные данные',quote:'Согласование проходит через руководителя.',context:'<p>Ответ на открытый вопрос о порядке работы.</p>',href:'https://example.org/interview-a'}]},
 'doc-only':{title:'Документ без точной цитаты',entries:[{title:'Исследовательская заметка',relation:'К утверждению привязан документ целиком. Точная цитата не связана.',author:'Автор в записи не указан',meta:'Вымышленный пример документа',href:'https://example.org/research-note'}]},
 'quote':{title:'Ответ с контекстом',entries:[{title:'Интервью участника А',author:'Участник А',meta:'Открытый вопрос · цитата проверена',quote:'Встречу согласовывали несколько дней.',context:'<p><strong>Вопрос:</strong> Как организовали последнюю встречу?</p><p>Описание относится к одному эпизоду, а не ко всем встречам команды.</p>',href:'https://example.org/interview-context'}]},
 'conflict':{title:'Источники расходятся',entries:[{title:'Источник А',relation:'Срок расходится с источником Б',author:'Участник А',quote:'Заявка согласована за один день.',href:'https://example.org/source-a'},{title:'Источник Б',relation:'Срок расходится с источником А',author:'Участник Б',quote:'Мы ждали согласования пять рабочих дней.',href:'https://example.org/source-b'}]},
 'reference':{title:'Референс для материала',entries:[{title:'Пример руководства по совместной работе',relation:'Референс формата; результат применения в продукте не измерен',meta:'Внешний пример · вымышленные данные',href:'https://example.org/team-guide',linkLabel:'Открыть референс'}]},
 'long':{title:'Длинное происхождение вывода',entries:[{title:long,relation:'Предположение исследователя после подсказки; требует проверки',author:'Исследователь',quote:'Нам важно понимать, кто согласует документ и сколько времени это занимает.',meta:'Цитата проверена · связь интерпретации с полями ещё не проверена',context:'<p>Вывод относится к описанному рабочему эпизоду.</p>',details:'<p>Исследователь предположил, что трудность связана с несколькими согласующими. Ответ получен после подсказки, поэтому его нельзя считать спонтанным упоминанием.</p><p>'+UI.escapeHTML(long)+'. Сохраняются формулировка ответа, автор интерпретации и статус проверки каждого основания.</p><p>Следующая проверка: сопоставить этот эпизод с независимыми ответами о том же процессе.</p>',href:'https://example.org/provenance'}]}
}
const sourceExampleTrigger=(key,text=sourceExamples[key].title)=>UI.sourceNote({text,title:sourceExamples[key].title,content:UI.sourceList({entries:sourceExamples[key].entries}),attributes:{'data-catalog-source':key}})
const sourceExamplesMarkup=`<section class="sample" id="catalog-sources"><h2>Источники</h2><p>Вымышленные примеры. Подчёркнутый текст открывает основания по наведению, с клавиатуры или нажатием.</p><div id="catalog-source-dense"><h3>Основание у самого утверждения</h3><p>${sourceExampleTrigger('dense','Согласование зависит от руководителя.')}</p><p>${sourceExampleTrigger('conflict','Сроки в двух ответах различаются.')}</p><p>${sourceExampleTrigger('reference','Пример поддерживает структуру материала.')}</p></div>${['doc-only','quote','conflict','reference','long'].map(key=>`<div id="catalog-source-${key}"><h3>${UI.escapeHTML(sourceExamples[key].title)}</h3><p>${sourceExampleTrigger(key)}</p></div>`).join('')}</section>`
// Fictional landing observation: long headline, conflicting line, unknown strength, foreign and stale rows.
const landingEvidence=(row,key,text=row.quote)=>sourceExampleTrigger('dense',text)
const landingRival={id:'catalog-rival',label:'Демо Альфа',url:'https://alpha.example/',researchSections:{messaging:{findings:[]}},
 landing:{status:'captured',observedAt:'2026-03-01',lang:'ru',url:'https://alpha.example/',snapshotHref:'/source?path=sources%2Fcompetitors%2F2026-03-01_alpha-example-landing-text.json',screenshotHref:null,
  h1:long+' — заголовок первого экрана, который не помещается в одну строку',subtitle:'Общий контекст для команды без лишних встреч',cta:'Попробовать бесплатно',proof:'4,8 · 6 000 оценок (со страницы)',fires:'Репетитор по расписанию',fearHandling:'',errorHandling:'Поправляет каждое сообщение сразу',scenarios:'Собеседование, созвон с клиентом',
  lines:[{quote:long,formulaLabel:'Большая цель прожита',strength:'strong',jobId:'catalog-job-1',job:'Согласовать работу за одну встречу',segmentLabel:'Команда с согласованием',main:true,against:''},
   {quote:'Поправляем каждую ошибку сразу',formulaLabel:'Работа + ценность',strength:'moderate',jobId:'catalog-job-1',job:'Согласовать работу за одну встречу',segmentLabel:'Команда с согласованием',criterionLabel:'Не страшно ошибиться',against:'Согласование без созвонов'},
   {quote:'Фраза без оценки силы и без работы',formulaLabel:null,strength:null,jobId:null,job:null}],
  previous:[{observedAt:'2025-12-01',status:'captured',h1:'Прежний заголовок',lines:[{quote:'Прежнее обещание',formulaLabel:'Микро-работа',strength:'weak',job:'Согласовать работу за одну встречу'}]}]},
 messaging:[{quote:'Фраза с другого сайта, попавшая в карточку',formulaKey:'micro',formulaLabel:'Микро-работа',strength:'weak',foreign:true,source:'https://beta.example/'},
  {quote:'Связь с работой отложенного сегмента',formulaKey:'core_value',formulaLabel:'Работа + ценность',strength:'moderate',stale:true,job:'Отложенная работа'}]}
const landingNone={id:'catalog-none',label:'Демо Бета',url:'https://beta.example/',landingBigJob:'«фраза из записи основателя»',landing:null,messaging:[]}
const promiseExample=(()=>{const names=['Альфа','Бета','Гамма','Дельта','Эпсилон','Дзета','Эта','Тета','Йота'];const competitors=names.map((name,i)=>({id:'catalog-comp-'+i,label:'Демо '+name+(i===2?' с очень длинным названием решения':''),observedAt:i<7?'2026-0'+(1+i%3)+'-1'+i:null,status:i===6?'legacy':i<7?'captured':'none',mixed:i===1}))
 const jobs=[{id:'catalog-job-1',label:'Согласовать работу за одну встречу',segmentId:'s1',segmentLabel:'Команда с согласованием',criteria:[{id:'catalog-crit-1',label:'Не страшно ошибиться'},{id:'catalog-crit-2',label:long}]},{id:'catalog-job-2',label:long,segmentId:'s2',segmentLabel:'Распределённая команда',criteria:[]}]
 const cells={'catalog-job-1':{'catalog-comp-0':{strength:'strong',quote:long,formulaLabel:'Большая цель прожита',against:false},'catalog-comp-1':{strength:'moderate',quote:'Поправляем каждую ошибку сразу',formulaLabel:'Работа + ценность',against:true},'catalog-comp-3':{strength:null,quote:'Обещание, у которого сила ещё не оценена',formulaLabel:null,against:false}},'catalog-crit-1':{'catalog-comp-0':{strength:'weak',quote:'Без страха ошибиться',formulaLabel:'Микро-работа',against:false}}}
 jobs.push({id:'catalog-job-step',label:'Подготовить общий документ для согласования',level:'micro',segmentId:'s1',segmentLabel:'Команда с согласованием',criteria:[]})
 cells['catalog-job-step']={'catalog-comp-2':{strength:'moderate',quote:'Соберите замечания к документу до встречи',formulaLabel:'Микро-работа',against:false}}
 return {jobs,competitors,cells,openings:[{rowId:'catalog-job-2',kind:'job',label:long,claimedBy:0},{rowId:'catalog-crit-2',kind:'criterion',label:long,claimedBy:0}]}})()
const landingExamples=`<section class="sample" id="catalog-landing"><h2>Что обещает сайт</h2><p>Вымышленный снимок сайта конкурента: длинный заголовок, строка против нашего отличия, чужая и устаревшая фразы.</p>${renderLandingBlock(landingRival,{evidence:landingEvidence,actions:UI.button({label:'Обновить снимок'})})}<h3>Сайт ещё не разобран</h3>${renderLandingBlock(landingNone,{gapAction:UI.button({label:'Снять сайт и разобрать обещания',variant:'primary'})})}</section>
<section class="sample" id="catalog-promise-map">${renderPromiseMap(promiseExample)}</section>`
const main=document.querySelector('main')
const reviewedReadingExample={status:'completed',question:'Можно ли перенести результат одной команды на весь сегмент?',readingReviews:[{claimId:'demo-reading-claim',text:'Описан один рабочий эпизод. '+long+'. Для других команд результат неизвестен; готовность платить не проверялась.',source:'reports/reading-review-demo.md',sourceRefs:[{source:'sources/unavailable-reading-demo.md',available:false}]}],result:{research:{summary:'Сборщик обобщил один случай.',limitations:'Выборка мала.'},evidenceLedger:{claims:[{id:'demo-reading-claim',status:'supported'}]},findings:[{statement:'Все команды согласуют решение за день.',claimIds:['demo-reading-claim'],supportStatus:'supported',sources:[{title:'Первоначальный неполный источник',source:'unmapped:demo'}]}]}}
main.innerHTML=UI.pageHeader({title:'Компоненты Product OS',back:'<a href="/atlas">← Консоль</a>'})+`
<section class="sample" id="catalog-research-reading-review"><h2>Уточнение сохранённого результата</h2><p>Вымышленный пример: поздний разбор ограничивает обобщение одного эпизода. Первоначальные формулировка, проверка и пробел источника сохранены.</p>${resultView(reviewedReadingExample)}</section>
<section class="sample"><h2>Коллекция</h2>${UI.collectionLayout({header:UI.pageHeader({title:'Каналы коммуникации',level:2,actions:UI.button({label:'Добавить канал',variant:'primary'})}),nav:UI.topicNav({label:'Фильтруемая коллекция',active:'list',items:[{id:'list',label:'Список'},{id:'map',label:'Карта обещаний'}]}),filters:filter,content:UI.emptyState({kind:'first-use',title:'Добавьте первый канал',description:long,actions:UI.button({label:'Создать канал',variant:'primary',attributes:{'data-catalog-editor':true}})})})}</section>
<section class="sample" id="catalog-segment-support"><h2>Основания гипотез сегментов</h2>${[
 {id:'catalog-desk',participantCount:0,interviewSupport:{state:'hypothesis'}},
 {id:'catalog-interview',participantCount:3,interviewSupport:{state:'supported',personCount:2,conflicting:true,evidenceRefs:[{sourceUnitId:'catalog-answer'}]}},
 {id:'catalog-stale',participantCount:2,interviewSupport:{state:'hypothesis',stale:true}}
].map(segment=>segmentSupportSummary(segment)).join('')}</section>
<section class="sample" id="catalog-segment-hierarchy"><h2>Сегменты и подсегменты</h2>${renderSegmentHierarchy([
 {id:'catalog-parent',label:'Команды с несколькими независимыми участниками согласования',description:'Участники совместно принимают решения.',subSegmentIds:['catalog-child'],researchSummary:{materialCount:2,kinds:{survey:2},includesSubsegments:true}},
 {id:'catalog-empty',label:'Организации без исследованных подразделений',description:'Интервью, анкеты и истории клиентов пока не связаны.'}
],[{id:'catalog-child',parentId:'catalog-parent',parameterView:{baseSegmentId:'catalog-parent',selection:{coordination:'distributed'}},parameterConditions:[{label:'Как устроено согласование',value:'Несколько удалённых подразделений'}],label:'С согласованием документов между удалёнными подразделениями в нескольких часовых поясах',description:'Одинаковый документ проверяют несколько участников.',participantCount:2,interviewSupport:{state:'hypothesis',conflicting:true,stale:true},researchSummary:{materialCount:2,kinds:{survey:2}}}])}</section>
<section class="sample" id="catalog-loading"><h2>Загрузка</h2>${UI.loadingState({kind:'page',title:'Исследование продукта',label:'Загружаем страницы исследования…'})}${UI.loadingState({kind:'section',label:'Загружаем историю источников…'})}</section>
<section class="sample"><h2>Состояния списка</h2>${UI.emptyState({kind:'no-results',title:'Ничего не найдено',description:'Измените запрос или сбросьте фильтры.',actions:UI.button({label:'Сбросить фильтры'})})}${UI.emptyState({kind:'unavailable',title:'Не удалось загрузить записи',description:'Проверьте подключение и повторите загрузку.',actions:UI.button({label:'Повторить',variant:'primary'})})}${UI.notice({message:'Загрузка записей…'})}</section>
<section class="sample"><h2>Карточка объекта</h2>${UI.detailLayout({back:'<a href="#">← Все объекты</a>',header:UI.pageHeader({title:long,level:2}),nav,content:'<p>Сумма неизвестна. Отрицательный ответ сохранён отдельно. Источники противоречат друг другу; интерпретация требует проверки.</p>'+sourceExampleTrigger('conflict','Источники расходятся.')})}</section>
<div class="examples"><section class="sample" id="catalog-action-roles"><h2>Действия и состояния</h2><p>Терракотовая кнопка выделяет главное действие, светлая — вспомогательную команду. Ссылка открывает экран, строка со знаком «+» раскрывает подробности на месте. Фильтр меняет список под ним.</p><div class="actions">${actions}</div><p><span class="os-badge">Рабочая гипотеза</span></p>${UI.notice({message:'Изменения сохранены. Доступна предыдущая версия.'})}${UI.notice({kind:'warning',message:'Часть источников ещё не обработана.'})}${UI.notice({kind:'error',message:'Не удалось сохранить. Исправьте указанное поле и повторите.'})}</section>
<section class="sample"><h2>Редактор</h2>${UI.editorLayout({attributes:{'data-catalog-form':true},content:UI.field({label:'Включить часть исследования',type:'checkbox',attributes:{checked:true}})+UI.field({name:'title',label:'Название',value:long,required:true})+UI.field({name:'body',label:'Контекст',type:'textarea',value:long+'\n'+long})+UI.field({label:'Адрес',type:'url',value:'invalid',error:'Введите полный адрес, например https://example.org.'})+UI.field({label:'Недоступное поле',disabled:true,hint:'Станет доступно после выбора объекта.'}),actions:UI.button({label:'Сохранить пример',type:'submit',variant:'primary'})+UI.button({label:'Отмена',attributes:{'data-catalog-cancel':true}})})}</section></div>
${sourceExamplesMarkup}
<section class="sample" id="catalog-product-advantages">${renderProductAdvantages({advantages:[{id:'shared-context',title:'Сохранить общий контекст команды',description:long+'. '+long+'.',qualification:'Заявление команды; сравнительное преимущество не проверено.',evidenceStatus:'source_only',evidence:[{source:'https://example.org/product-brief',title:'Вымышленный бриф',quote:'Мы собираем договорённости в одном месте.',kind:'source'}]},{id:'unknown',title:'Ускорить согласование',qualification:'Эффект пока неизвестен; источники расходятся.',evidenceStatus:'mixed',evidence:sourceExamples.conflict.entries.map(e=>({...e,source:e.href}))}]},'catalog-product')}</section>
<section class="sample" id="catalog-product-memory"><h2>Память продукта: тарифы, возможности и бриф</h2><p>Вымышленные примеры сохранённых данных продукта: планы тарифов, возможности с раскрытием, рабочий бриф доставки и утверждения для проверки. Формулировки и оговорки приходят из сохранённых полей; интерфейс не придумывает их заново.</p>
 <div class="capability-list">
  <article class="capability"><div><div class="capability-heading"><p class="capability-statement">${UI.sourceNote({text:'Сохраняет договорённости команды.',title:'Основание возможности',content:UI.sourceList({entries:[{title:'Вымышленный бриф',author:'Демо-автор',meta:'reports/…_demo.md',quote:'Возможность описана автором демо-данных.',href:'https://example.org/product-brief'}]}),notes:'<h3>Что уточняет источник</h3><p>'+UI.escapeHTML(long)+'</p>',attributes:{'data-catalog-source':'capability'}})}</p></div><details class="capability-detail"><summary>Как работает и ограничения</summary><p><strong>Работа клиента:</strong> ${UI.escapeHTML('Держать договорённости под рукой.')}</p><p><strong>Как работает и ограничения:</strong> ${UI.escapeHTML(long+'. Доступ извне рабочей группы не описан.')}</p><p><strong>Сообщённый результат:</strong> Участники находят прошлые решения.</p><p><strong>Доступность:</strong> Описано поставщиком; в аккаунте не проверялось</p></details></div></article>
  <article class="capability"><div class="capability-heading"><p class="capability-statement">${UI.sourceNote({text:'Напомнит о неготовых решениях.',title:'Основание возможности',content:UI.sourceList({entries:[{title:'Вымышленный бриф',meta:'reports/…_demo.md'}]}),notes:'<p>Границы возможности не уточнены.</p>',attributes:{'data-catalog-source':'capability-planned'}})}</p><p class="muted">План; механика не описана — интерфейс не выдумывает её.</p></div></article>
 </div>
 ${UI.readingSection({level:3,title:'Демо-предложение для студий',className:'product-capabilities product-child-offering',content:`<div class="os-section-stack">${UI.proseFacts({items:[{label:'Цены и оплата',value:`<p>${UI.sourceNote({text:'Студия — 1 470 ₽/мес. за 25 участников. Вымышленные условия.',title:'Основания цены и условия оплаты',content:UI.sourceList({entries:[{title:'Вымышленный бриф',meta:'reports/…_demo.md',quote:'Демо-цена дочернего предложения.'}]})})}</p>${UI.notice({kind:'warning',message:'В источниках цены есть расхождения. Сопоставьте условия перед решением.'})}`},{label:'Возможности',value:`<div class="capability-list"><article class="capability"><div><div class="capability-heading"><p class="capability-statement">${UI.sourceNote({text:'Общая доска студии.',title:'Основание возможности',content:UI.sourceList({entries:[{title:'Вымышленный бриф',meta:'reports/…_demo.md'}]}),notes:'<p>Отдельное предложение; условия не входят в тарифы основного продукта.</p>'})}</p></div><details class="capability-detail"><summary>Как работает и ограничения</summary><p><strong>Как работает и ограничения:</strong> Доска доступна всем сотрудникам студии; личные кабинеты не смешиваются.</p></details></div></article></div>`}]})}</div>`})}
 <section class="galaxy-panel-section" data-dossier-section="delivery-brief"><h3>Рабочий бриф доставки</h3>${UI.notice({kind:'warning',message:'В источниках есть расхождение об объёме поручения; оно не разрешено.'})}<dl class="dossier-fields"><div><dt>Аудитория первой страницы</dt><dd>Руководители небольших демо-команд</dd></div><div><dt>Сообщение</dt><dd>Договорённости всей команды в одном месте.</dd></div><div><dt>Первая версия</dt><dd>2026-01-05</dd></div><div><dt>Оплата поручения</dt><dd>В прочитанной переписке подтверждение оплаты не найдено</dd></div></dl><h4>Обязательные элементы</h4><ul><li>Вымышленная палитра и маскот</li><li>Заметное видео о работе демо-продукта</li></ul><h4>Материалы для работы</h4><p>Демо-логотип — Готов <a class="dossier-touchpoint-link" href="https://example.org/logo.png" target="_blank" rel="noopener noreferrer">Открыть ↗</a></p></section>
 <section class="galaxy-panel-section" data-dossier-section="verification-questions"><h3>Утверждения для проверки</h3><article class="galaxy-fact dossier-claim"><div class="dossier-claim-head"><strong>${UI.sourceNote({text:'Демо-продукт сокращает согласование',title:'Основания утверждения',content:UI.sourceList({entries:[{title:'Вымышленный бриф',meta:'reports/…_demo.md',quote:'Команды быстрее находят договорённости.'}]})})}</strong></div><p class="dossier-note">Заявление команды; сравнительное преимущество не проверено.</p><p class="dossier-prose-paragraph">Команды подтверждают экономию времени на согласовании. Демо-данные; измерения нет.</p></article><article class="galaxy-fact dossier-claim"><div class="dossier-claim-head"><strong>${UI.sourceNote({text:'Готовность платить за демо-тариф',title:'Основания утверждения',content:'<p>Источник не связан.</p>'})}</strong></div><p class="dossier-note">Не исследовано.</p></article></section>
 <aside class="notes" data-competitor-review><h3>Границы обзора</h3><p>Демо-инструменты согласования. Вымышленная граница для проверки аннотации.</p><p class="muted">Не полный рынок; вымышленные данные.</p><p class="muted">Границы проверены на 2026-01-01.</p></aside>
</section>
${landingExamples}
<section class="sample" id="catalog-communication-markers"><h2>Разбор смысла коммуникации</h2><p>Вымышленный пример автоматической разметки. Выбор сегмента до анализа не требуется.</p>${UI.annotationLegend({title:'Цвета смыслов',segments:[{label:'Работа / желаемый результат',colorIndex:0},{label:'Ситуация пользователя',colorIndex:1},{label:'Критерий успеха',colorIndex:3},{label:'Другое решение',colorIndex:4}],uncertainty:'Предположение',uncertaintyDetail:'пунктир обозначает предполагаемый смысл.',neutral:'Нейтральный / неразмеченный текст',neutralDetail:'точный тип указан в карточке.',detail:'Ситуация, критерий, решение и другие элементы одной фразы показаны отдельно. Предположения не становятся фактами исследования.'})}<p>${UI.segmentMarker({label:'Вместо таблиц согласуйте решения в общем каталоге.',colorIndex:4})}</p><p><strong>Другое решение:</strong> таблицы — указано в тексте.</p><p><strong>Работа:</strong> согласовать решения — указано в тексте.</p><p><strong>Ситуация пользователя:</strong> ${UI.segmentMarker({label:long,colorIndex:1,basis:'interpretation'})} — предположение модели.</p></section>
<section class="sample" id="catalog-markers"><h2>Подсветка по сегментам</h2><p>Вымышленная палитра лендинга. Цвет обозначает сегмент, пунктир — вероятную связь; тип фразы указан словами.</p>${UI.annotationLegend({segments:Array.from({length:12},(_,i)=>({id:`marker-demo-${i}`,colorIndex:i,label:i===4?long:`Демо-сегмент ${i+1}`}))})}<p>${UI.segmentMarker({label:'Согласуйте решения команды.',colorIndex:0})} — результат работы.</p><p>${UI.segmentMarker({label:'История изменений остаётся доступной.',colorIndex:0,basis:'interpretation'})} — характеристика с вероятной связью.</p><p>${UI.segmentMarker({label:'Демо-продукт работает с 2020 года.'})} — о компании, связь не найдена.</p></section>
<section class="sample"><h2>Диалог</h2>${UI.button({label:'Открыть диалог',attributes:{'data-catalog-editor':true}})}<dialog class="os-dialog" aria-label="Пример редактора"><header class="os-dialog-titlebar"><h2>Разобрать позиционирование продукта</h2>${UI.button({label:'Закрыть',attributes:{'data-os-close':true}})}</header>${UI.notice({message:'Сопоставление текущих сообщений с задачами клиентов. Непроверенные предложения отмечены отдельно.'})}<details class="prompt-details"><summary>Инструкция агенту</summary><pre>Прочитайте сохранённые исследования. Сохраните основания и расхождения.</pre></details>${UI.button({label:'Пример отмены',attributes:{'data-os-close':true}})}</dialog></section>`
main.insertAdjacentHTML('afterbegin',`<section class="sample" id="catalog-brand">${UI.brandSignature({workspace:'Вымышленная рабочая область'})}<h2>Опора: знак и типографика</h2><p>Source Serif 4 — заголовки. Onest — основной текст, метаданные и управление. Ссылки и подписи на бумаге набраны чернильным. У основной кнопки белая подпись на терракотовом фоне.</p><p>В консоли знак, Product OS и рабочая область образуют одну компактную пару. Основной заголовок называет экран или открытый объект.</p></section><section class="sample" id="catalog-selection-roles"><h2>Выбор, подпись и поверхность</h2><p>Вымышленный пример общих семантических ролей. Выбор работает с клавиатуры; светлая строка, полоса и начертание обозначают текущий объект.</p><div class="os-section-stack" data-catalog-section-stack>${UI.paperSurface({className:'os-content-surface',content:`<nav class="os-ruled-selection-list" aria-label="Пример выбора в коллекции"><button type="button" class="os-selection-item" aria-current="true" data-catalog-selection>Рабочая гипотеза</button><button type="button" class="os-selection-item" data-catalog-selection>Длинный сохранённый вариант с дополнительным пояснением</button><button type="button" class="os-selection-item" data-catalog-selection>Отложенная идея</button></nav><p class="os-secondary-text">Второстепенная подпись уточняет выбор, не становясь отключённым текстом.</p>`})}${UI.paperSurface({content:'<p>Следующая секция отделена общим семантическим интервалом. Собственная поверхность использует общий токен фона.</p>'})}</div></section>`)
// Nested evidence and long task errors exercise production lifecycle and footer layout.
main.querySelector('dialog .prompt-details').insertAdjacentHTML('afterend',sourceExampleTrigger('conflict'))
main.insertAdjacentHTML('beforeend',`<section class="sample"><h2>Уведомление</h2><div class="toast"><span>Не удалось обновить данные. Последняя сохранённая версия остаётся доступна.</span><button type="button">Обновить</button></div></section>`)
const editor=UI.dialog(main.querySelector('dialog'))
main.addEventListener('click',event=>{const b=event.target.closest('button');if(!b)return;if(b.hasAttribute('data-catalog-editor'))editor.open(b);if(b.hasAttribute('data-catalog-cancel'))b.closest('form').reset();if(b.hasAttribute('data-catalog-selection')){for(const item of b.parentElement.children)item.removeAttribute('aria-current');b.setAttribute('aria-current','true')}if(b.closest('.os-topic-nav')){for(const item of b.parentElement.children){item.setAttribute('aria-pressed',String(item===b));item.removeAttribute('aria-current')}b.setAttribute('aria-current','page')}})
main.addEventListener('submit',event=>{event.preventDefault();const f=event.target;UI.setFieldError(f.querySelector('input[name=title]'),'Пример ошибки: уточните название. Введённый текст сохранён.');f.querySelector('[role=alert]')?.remove();f.insertAdjacentHTML('afterbegin',UI.notice({kind:'error',message:'Пример ошибки сохранения. Введённый текст сохранён в редакторе.'}))})

document.addEventListener('click',event=>{if(event.target.closest('[data-research-source="catalog-answer"]'))event.target.closest('.os-source-preview').querySelector('.os-source-preview-content').innerHTML=UI.sourceEntry({title:'Вымышленное интервью',quote:'Мы согласуем задачи каждую неделю, но часть договорённостей теряется.',meta:'Пример для проверки компонента, не данные исследования.'})})

const customerFact=(text,basis='hypothesis')=>({text,basis,sourceRefs:[]})
const customerExample={confidence:'ai',id:'catalog-customer',label:'Руководители распределённых проектных команд',customerProfile:{version:1,group:{id:'teams',label:'Команды'},summary:customerFact('Координируют работу специалистов из разных подразделений.'),context:customerFact('Работают в разных часовых поясах.'),recognition:customerFact('Отвечает за согласование решений между участниками проекта.'),whySeparate:customerFact('Разные графики и ответственность меняют порядок согласования.'),primaryJob:customerFact('Получить общее решение по проекту'),successCriteria:[customerFact('Сохранить договорённости всех участников'),customerFact('Порог времени согласования пока не известен.','unknown')],otherJobs:[customerFact('Передать новому участнику историю решений')],productFit:customerFact('Покрытие задачи продуктом нужно проверить.','unknown'),alternatives:customerFact('Используют переписку и документы.'),roles:{user:customerFact('Руководитель проекта'),decisionMaker:customerFact('Полномочия не установлены.','unknown'),payer:customerFact('Плательщик неизвестен.','unknown')},journey:Object.fromEntries(['trigger','discovery','firstUse','purchase','retention'].map(key=>[key,customerFact('Для этого этапа пока нет сведений.','unknown')])),unknowns:['Как согласуют покупку и внедрение?']}}
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-customer-profile"><h2>Группы и профили клиентов</h2>${renderSegmentHierarchy([customerExample])}<details><summary>Полный профиль</summary>${renderCustomerProfile(customerExample)}</details></section>`)
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-audience-ideas"><h2>Отложенные идеи аудитории</h2>${renderAudienceIdeas([{id:'fiction-lab',title:'Руководители учебных лабораторий с несколькими площадками',benefit:'Сопоставлять запросы преподавателей с доступными занятиями и оборудованием.',deferredReason:'Нужно проверить, какие изменения расписания разрешены на каждой площадке.',href:'/report?path=reports%2Ffictional-lab.md'},{id:'fiction-missing',title:'Организаторы совместных учебных мастерских',benefit:'Польза ещё требует проверки.',deferredReason:'Рабочие материалы пока не получены.',href:null}])}</section>`)
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-customer-reading"><h2>Чтение профиля с содержанием</h2><p>Вымышленный профиль; сохранены неизвестные поля, длинные формулировки и источники. Оглавление без повторной подписи подсвечивает текущий раздел при прокрутке; нажатие перемещает чтение и фокус без смены страницы.</p>${renderCustomerReading(customerExample)}</section>`)
const segmentTopicExample={...customerExample,researchSummary:{materialCount:3,kinds:{interview:2,survey:1}},interviewSupport:{state:'supported',personCount:2,stale:true,conflicting:true},verification:{percent:25,blockers:[{reason:'Источники расходятся о порядке согласования'}]},researchProgress:{steps:[{label:long,status:'partial',detail:'Известен один эпизод. Порядок для остальных клиентов не установлен.'}]},risks:[{id:'unknown-buying',label:'Кто оплачивает совместное решение — пока неизвестно',status:'hypothesis'}]}
const segmentTopicContents={
 overview:segmentReading([{id:'catalog-segment-clients',title:'Клиенты',content:'<p>'+UI.escapeHTML(long)+'.</p>'},{id:'catalog-segment-gaps',title:'Что проверить',content:'<p>Кто оплачивает решение — пока неизвестно. Источники расходятся о порядке согласования.</p>'}],{contentsTitle:'В профиле'}),
 graph:UI.emptyState({title:'Связи работ ещё не записаны',description:'Граф работ — отдельный раздел. Пустота не означает, что у клиентов нет задач.'}),
 competitors:UI.emptyState({title:'Связанные альтернативы ещё не описаны'}),
 people:segmentReading([{id:'catalog-segment-basis',title:'На чём основан профиль',content:segmentSupportSummary(segmentTopicExample,{explain:true})},{id:'catalog-segment-materials',title:'Материалы о клиентах',content:'<p>Вымышленные материалы используются только для проверки композиции.</p>'}],{contentsTitle:'В исследовании'}),
 channels:UI.readingLayout({content:[
  UI.readingSection({id:'catalog-segment-search',title:'Поиск решений в интервью',content:'<p>Места поиска пока не установлены.</p>'}),
  UI.readingSection({id:'catalog-segment-planned',title:'Каналы, запланированные для продукта',content:'<p>Гипотезы продвижения отделены от истории клиента.</p>'})
 ].join('')}),
 checks:renderSegmentChecks(segmentTopicExample,{reading:true})
}
const segmentExampleNav=active=>segmentTopicNav({segmentId:customerExample.id,active,hrefFor:id=>'#catalog-segment-topic-'+id})
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-segment-navigation"><h2>Одна навигация разделов сегмента</h2><p>Верхние вкладки переключают разделы; справа только оглавление открытого документа. Вымышленные длинные, неизвестные и противоречивые сведения.</p><div data-catalog-segment-nav>${segmentExampleNav('overview')}</div>${SEGMENT_TOPICS.map(topic=>`<section id="catalog-segment-topic-${topic.id}" data-catalog-segment-panel="${topic.id}" ${topic.id==='overview'?'':'hidden'}><h3 tabindex="-1">${UI.escapeHTML(topic.label)}</h3>${segmentTopicContents[topic.id]}</section>`).join('')}</section>`)
main.querySelector('#catalog-segment-navigation').addEventListener('click',event=>{
 const link=event.target.closest('[data-catalog-segment-nav] a');if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
 event.preventDefault();const id=link.hash.replace('#catalog-segment-topic-',''),root=event.currentTarget
 root.querySelector('[data-catalog-segment-nav]').innerHTML=segmentExampleNav(id)
 for(const panel of root.querySelectorAll('[data-catalog-segment-panel]')){panel.hidden=panel.dataset.catalogSegmentPanel!==id;if(!panel.hidden)panel.querySelector('h3').focus({preventScroll:true})}
})
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-research-meaning"><h2>Материалы и подтверждение профиля</h2><p>Вымышленные состояния. Количество материалов не означает подтверждение; устаревание и противоречия остаются видимыми.</p>${[
 {id:'catalog-no-material',title:'Материалов нет',researchSummary:{materialCount:0,kinds:{}},interviewSupport:{state:'hypothesis'}},
 {id:'catalog-survey-only',title:'Анкета без интервью-оснований',researchSummary:{materialCount:1,kinds:{survey:1}},interviewSupport:{state:'hypothesis'}},
 {id:'catalog-conflicting',title:'Основания требуют сверки',researchSummary:{materialCount:3,kinds:{interview:2,case_story:1},includesSubsegments:true},interviewSupport:{state:'supported',stale:true,conflicting:true,personCount:2}},
 {id:'catalog-current',title:'Текущие интервью-основания',researchSummary:{materialCount:2,kinds:{interview:2}},interviewSupport:{state:'supported',personCount:2}}
].map(s=>UI.readingSection({id:s.id,title:s.title,level:3,content:segmentSupportSummary(s,{explain:true})})).join('')}</section>`)
mountCustomerProfiles(main)

// Production annotation view: brief hover contents, then a bounded, scrollable detail.
main.insertAdjacentHTML('beforeend','<section class="sample" id="catalog-annotation-popover"><h2>Краткий и подробный разбор фразы</h2><p>При наведении видны тип и цитата. Кнопка раскрывает пояснения; подробная карточка сохраняет выбранную фразу.</p><section id="catalog-annotation-card"></section></section>')
const annotationExample={title:'Работа / желаемый результат + ценность',shortTitle:'Работа пользователя',quote:'Согласуйте решения команды в общем каталоге, чтобы не искать договорённости в разных переписках.',basis:'inferred',signals:[{label:'Работа / желаемый результат',text:'Согласовать решение команды',colorIndex:0,basis:'explicit'},{label:'Ценность',text:'Договорённости доступны в одном месте',colorIndex:3,basis:'inferred'}],pattern:'Работа + ценность',explanation:'Вымышленный пример. Фраза связывает желаемый результат с сокращением поиска.',links:Array.from({length:5},(_,i)=>({label:i===0?long:`Предполагаемый адресат ${i+1}`,jobLabel:'Согласовать решение с участниками команды',basis:'interpretation',colorIndex:i,explanation:'Гипотеза по формулировке; критерии результата и ситуация реальных клиентов требуют отдельной проверки.'}))}
const annotationCard=main.querySelector('#catalog-annotation-card')
function renderAnnotationExample(expanded=false){globalThis.productOsAnnotationPopover.render(annotationCard,annotationExample,{expanded,onExpand:()=>renderAnnotationExample(true),onClose:()=>renderAnnotationExample()})}
renderAnnotationExample()

main.insertAdjacentHTML('beforeend', `<section class="sample" id="catalog-landing-entry"><h2>Новая страница в расширении</h2><p>Страница и подключённый продукт показаны отдельно. Пример не запускает ИИ.</p>${landingPageContext({page:'landing.example/new-page',product:long})}${landingAnalysisIntro()}${UI.button({label:'Разобрать эту страницу',variant:'primary',disabled:true})}<p>Исследование подключённого продукта в этот разбор не входит. Отчёт сохранится в его Product OS.</p><div id="catalog-landing-connection" hidden>${UI.field({label:'Адрес локального Product OS',type:'url',value:'http://127.0.0.1:4175',hint:'Адрес показан при запуске Product OS.'})}${UI.button({label:'Вернуться к странице',attributes:{id:'catalog-landing-return'}})}</div></section>`)
const landingEntry = main.querySelector('#catalog-landing-entry')
landingEntry.querySelector('#change-product').addEventListener('click', () => { const form = landingEntry.querySelector('#catalog-landing-connection'); form.hidden = false; form.querySelector('input').focus() })
landingEntry.querySelector('#catalog-landing-return').addEventListener('click', () => { landingEntry.querySelector('#catalog-landing-connection').hidden = true; landingEntry.querySelector('#change-product').focus() })

// Production topics separate our materials from competitor examples; no nested navigation.
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-product-references"><h2>Референсы · вымышленные данные</h2><p>Вымышленные карточки проверяют закрытые при входе фильтры, их раскрытие, источники и изображения. Документы к своим элементам доступны по ссылке; отдельной вкладки материалов в библиотеке нет.</p><div class="os-actions">${[['list','Список'],['filters','Длинные фильтры'],['awaiting','Ожидание'],['empty','Пусто'],['error','Ошибка'],['unsupported','Неизвестная версия']].map(([id,label])=>UI.button({label,attributes:{'data-reference-example-state':id}})).join('')}</div><div id="catalogReferenceBody"></div></section>`)
const referenceRoot=main.querySelector('#catalogReferenceBody');let referenceMount,referenceKind='list',referenceState={}
function renderReferenceExample(state={},kind=referenceKind){
 referenceKind=kind;referenceState=state;referenceMount?.destroy();let data=referenceExample()
 if(kind==='empty'){data.cards=[];data.library.designMaterials=[]}
 if(kind==='filters'){
  const title='Длинное направление: варианты последовательности с неизвестными условиями и противоречивыми сведениями'
  data.library.tracks.push({key:'fiction-long',title});data.cards[0]={...data.cards[0],trackKey:'fiction-long',trackTitle:title,card:{...data.cards[0].card,product:{...data.cards[0].card.product,name:'Вымышленный продукт с длинным названием и неподтверждённым результатом'}}}
 }
 if(['awaiting','error','unsupported'].includes(kind)){data.state=kind;data.message=kind==='awaiting'?'Материалы собираются. Манифест ещё не сохранён.':kind==='unsupported'?'Версия манифеста не поддерживается.':'Не удалось прочитать пакет.'}
 const view=state.view==='materials'?'materials':'references'
 referenceRoot.innerHTML=UI.pageHeader({title:view==='materials'?'Документы':'Референсы конкурентов'})+libraryNav(view==='materials'?'documents':'references',state)+UI.textLink({label:'Документы',href:'#library/documents'})+'<div data-catalog-reference-content></div>'
 referenceMount=mountReferences(referenceRoot.querySelector('[data-catalog-reference-content]'),{data,productId:'demo-product',state,view,navigate:referenceNavigate})
}
function referenceNavigate(route){const [url,query]=route.split('?'),q=new URLSearchParams(query||'');renderReferenceExample({view:url==='library/documents'?'materials':url.split('/')[1],card:decodeURIComponent(url.split('/')[2]||''),filtersOpen:url.split('/')[1]===(referenceState.view||'references')?(referenceRoot.querySelector('.os-filter-disclosure')?.open??referenceState.filtersOpen):false,library:q.get('library')||'',q:q.get('q')||'',track:q.get('track')||'',competitor:q.get('competitor')||'',page:Number(q.get('page'))||1})}
renderReferenceExample()
main.addEventListener('click',event=>{
 const control=event.target.closest('[data-reference-example-state]');if(control)renderReferenceExample({},control.dataset.referenceExampleState)
 if(!referenceRoot.contains(event.target))return
 const tab=event.target.closest('[data-product-tab]'),a=event.target.closest('a[href^="#library/"]')
 if(tab){event.preventDefault();if(['references','materials'].includes(tab.dataset.productTab))referenceNavigate(tab.dataset.productRoute||'product/'+tab.dataset.productTab);else location.href='/atlas#product/'+encodeURIComponent(tab.dataset.productTab)}
 if(a){event.preventDefault();referenceNavigate(a.hash.slice(1))}
})

// Executable composition contract: open section rhythm, paper surface padding, link filters.
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-reading-composition"><h2>Композиция чтения</h2><p>Вымышленные данные. Открытая секция задаёт ритм страницы; бумажная поверхность владеет фоном и внутренними отступами; фильтр-ссылка — общий контрол направления.</p>
<div class="os-page-content">
${UI.readingSection({title:'Как отобраны примеры',intro:'Секция без фона: расстояние до предыдущего блока больше, чем под её заголовком. Общее число примеров в вымышленной библиотеке неизвестно.',content:UI.filterBar({label:'Пример фильтров-ссылок',content:`<nav class="os-actions" aria-label="Пример фильтров-ссылок">${UI.filterLink({label:'Все направления · неизвестно',href:'#catalog-reading-composition',active:true})}${UI.filterLink({label:'Упражнения · 4',href:'#catalog-reading-composition'})}${UI.filterLink({label:'Направление с длинным названием · '+long,href:'#catalog-reading-composition'})}</nav>`})})}
${UI.readingSection({title:'Поверхность с собственным фоном',level:3,content:UI.paperSurface({content:`<p>Основное чтение лежит на отдельной поверхности: внутри 24px на десктопе и 16px на узком экране.</p><p>Сумма неизвестна. Отрицательный ответ сохранён отдельно. ${sourceExampleTrigger('conflict','Два источника расходятся.')}</p>`})})}
${UI.readingSection({title:'Что делать с неизвестным',level:3,intro:'Неизвестное остаётся в данных и источниках. В основном тексте — только ограничения, влияющие на чтение примера.'})}
</div></section>`)

// Prose reading roles: tight parent return in the header, prose fact groups, compact fact
// lines and native disclosures with a «+/−» summary. Fictional long/unknown/conflict data.
const proseArchive=UI.disclosure({title:'Технический архив примера',content:UI.proseFacts({items:[{label:'Служебный ключ',value:'<code>rawMachineKey</code>'},{label:'Дата версии',value:'2026-05-01'}]})+'<p>Исходный вид полей, включая неизвестные значения, остаётся здесь.</p>'})
const proseBody=UI.proseFacts({items:[
 {label:'Что делает человек',value:UI.escapeHTML('Произносит готовую фразу и отправляет ответ на проверку.')},
 {label:'Условия примера',value:UI.factLine({label:'Язык практики',value:'Японский'})+UI.factLine({label:'Длительность сеанса',value:'не наблюдалось'})},
 {label:'Что известно о результате',value:'Сумма проверок в этом примере неизвестна. '+sourceExampleTrigger('conflict','Два источника расходятся.')},
 {label:long,value:UI.escapeHTML(long+'. '+long+'.')},
]})+UI.disclosure({title:'Источники, отчёт и данные',content:UI.sourceList({entries:sourceExamples['dense'].entries})+proseArchive})
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-prose-reading"><h2>Prose-чтение фактов</h2><p>Вымышленные данные. Метка стоит над значением, компактный факт — одной строкой, архивы раскрываются нативным disclosure с «+/−»; возврат к списку — рядом с заголовком.</p>
${UI.detailLayout({header:UI.pageHeader({title:long,level:2,back:UI.filterLink({label:'← К вымышленному списку',href:'#catalog-reading-composition'}),backTight:true}),content:UI.paperSurface({content:proseBody})})}
</section>`)

// The own-product catalogue consumes the same renderer as the addressable product topic.
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-product-elements"><h2>Элементы продукта · вымышленные данные</h2><p>Персонажи, задания и правила созданы только для проверки интерфейса. Категория и состояние ограничивают один список; общий сброс возвращает все элементы. Действие перед изображением открывает полный растр в общей панели; закрытие возвращает фокус к этому действию.</p><div class="os-actions">${UI.button({label:'Все элементы',attributes:{'data-element-example':'ready'}})}${UI.button({label:'Длинные фильтры',attributes:{'data-element-example':'filters'}})}${UI.button({label:'Пустой каталог',attributes:{'data-element-example':'empty'}})}${UI.button({label:'Ошибка каталога',attributes:{'data-element-example':'error'}})}</div><div id="catalogElementBody"></div></section>`)
const elementRoot=main.querySelector('#catalogElementBody');let elementMount
function renderElementExample(state={},kind='ready'){
 elementMount?.destroy();const data=productElementExample()
 if(kind==='empty')data.elements=[]
 if(kind==='error'){data.state='error';data.message='Не удалось прочитать вымышленный каталог.'}
 if(kind==='filters'){data.categories[0].title='Персонажи для длинных рабочих разговоров с несколькими участниками';data.categories[1].title='Упражнения для обсуждения неизвестных и противоречивых договорённостей';data.issues=['Вымышленные материалы расходятся в условиях завершения упражнения. Фильтр состояния не означает доказанного результата.']}
 elementMount=mountElements(elementRoot,{data,productId:'demo-product',state,navigate(route){const [url,query]=route.split('?'),q=new URLSearchParams(query||'');renderElementExample({filtersOpen:elementRoot.querySelector('.os-filter-disclosure')?.open??state.filtersOpen,element:decodeURIComponent(url.split('/')[2]||''),category:q.get('category')||'',status:q.get('status')||'',role:q.get('role')||'',page:Number(q.get('page'))||1,step:q.get('step')||''},kind)}})
}
renderElementExample()
main.addEventListener('click',event=>{const control=event.target.closest('[data-element-example]');if(control)renderElementExample(control.dataset.elementExample==='filters'?{category:'missing-category',status:'proposed'}:{},control.dataset.elementExample)})

main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-job-graph"><h2>Единый граф задач</h2><p>Вымышленные данные. Один холст показывает сохранённые уровни и порядок; индивидуальные кейсы остаются отдельными вариантами. Список сохраняет доступ к условиям и источникам.</p>${window.JobFlow.segmentMarkup("catalog-segment",jobGraphExample())}</section>`)

// Same entry shell and document composition used by product, customer and competitor pages.
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-shared-pages"><h2>Общие списки и документы · вымышленные данные</h2><p>Длинные сведения, неизвестность и расхождение сохраняются в общей композиции.</p>${UI.summaryCard({title:'Команда с несколькими параллельными проектами',content:UI.proseFacts({items:[{label:'Задача',value:'Согласовать приоритеты и получить выполнимый план на неделю.'},{label:'Что известно',value:'Есть описание одного случая; распространённость ещё не проверена.'}]}),actions:UI.button({label:'Читать пример',href:'#catalog-shared-document'})})}${UI.detailLayout({header:UI.pageHeader({title:'Сведения о вымышленном проекте'}),content:UI.readingSections({sections:[{id:'catalog-shared-document',title:'Контекст и задача',content:UI.proseFacts({items:[{label:'Контекст',value:'Несколько отделов планируют работу вместе. В длинном объяснении сохраняется ситуация клиента, кто участвует в решении и какие ограничения мешают согласовать ближайший план. Само описание ещё не доказывает готовность платить.'},{label:'Основание',value:UI.sourceNote({text:'Один вымышленный случай.',content:'<p>Демонстрационный источник для проверки общего интерфейса.</p>'})}]})},{id:'catalog-shared-gaps',title:'Что ещё неизвестно',content:'<p>Стоимость и повторное использование пока не исследованы. Неизвестное не равно нулю.</p>'},{id:'catalog-shared-conflict',title:'Расхождение материалов',content:UI.notice({kind:'warning',message:'В вымышленных материалах расходятся условия доступа. Сопоставьте основания.'})}]})})}</section>`)

main.insertAdjacentHTML('beforeend',`<section class="sample"><h2>Карточка решения с показателями</h2>${UI.summaryCard({title:'Демо-планировщик',meta:'<p>Собирает задачи команды в общий план.</p>',content:UI.proseFacts({className:'hangar-card-facts',items:[{label:'Аудитория',value:'<div class="catalog-metric"><div class="catalog-audience-line"><strong>Android</strong> · 10 000+ скачиваний<small class="os-secondary-text">Google Play</small></div><div class="catalog-audience-line"><strong>Chrome</strong> · 750 пользователей<small class="os-secondary-text">Chrome Web Store</small></div></div>'},{label:'Цена',value:'Бесплатный план и подписка'}]})})}</section>`)
// Fictional competitor document uses the same production presenter as actual dossiers.
const readableRival={id:'catalog-readable-rival',label:'Вымышленный голосовой помощник для команды с несколькими рабочими языками',description:'General assistant; voice mode for conversation (no pronunciation-specific promise)',category:{id:'voice',label:'Universal voice AI assistants'},kind:'direct',status:'hypothesis',url:'https://example.org/assistant',source:'reports/fictional-research.md',classification:{kind:'direct',rationale:'Связь с задачей обсуждается. Использование командой ещё не подтверждено.',evidenceStatus:'unverified'},jobCoverage:[{jobId:'fiction-job',job:long,coverage:'unknown',explanation:'Связь записана в исследовании; выполнение задачи сервисом ещё не проверено.',evidenceStatus:'source_only',evidence:[]}],priceDetails:[{summary:'В записи от сентября — 10 условных единиц в месяц. Условия различаются между рынками; текущие тарифы не проверены.',evidenceStatus:'source_only'}],hiredFacts:[],failures:[],channels:[],messaging:[],segmentIds:[],researchSections:{},moves:[]}
const competitorReadingCards=[readableRival,
 {label:'Вымышленное решение с частичным результатом',hiredFacts:[{whyHired:'Нужно сохранить контекст совместной работы.',segmentLabel:'Вымышленная рабочая группа',evidenceStatus:'mixed'}],jobCoverage:[{job:long,coverage:'partial',evidenceStatus:'mixed'}]},
 {label:'Вымышленное решение с отрицательными сведениями',jobCoverage:[{job:long,coverage:'none',evidenceStatus:'contradicted'}]},
].map(rival=>{
 const preview=competitorPreview(rival)
 return UI.summaryCard({title:rival.label,href:rival===readableRival?'#catalog-competitor-document':undefined,className:'hangar-reading-card',attributes:{role:'listitem'},
  meta:preview.category?`<p>${UI.escapeHTML(preview.category)}</p>`:'',
  content:(preview.summary?`<p>${UI.escapeHTML(preview.summary)}</p>`:'')+(preview.summaryNote?`<div class="hangar-research-note"><span>Комментарий исследования</span><p>${UI.escapeHTML(preview.summaryNote)}</p></div>`:'')+UI.proseFacts({className:'hangar-card-facts',items:preview.facts.map(f=>({label:f.label,value:UI.escapeHTML(f.text)+(f.context?`<p class="hangar-preview-context">${UI.escapeHTML(f.context)}</p>`:'')}))})+(rival===readableRival?UI.recordLinks({label:'Сегмент',items:[{label:'Вымышленная рабочая группа',href:'#catalog-customer-profile'}]}):''),
 })
}).join('')
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-competitor-reading"><h2>Чтение конкурента · вымышленные данные</h2><p>Заголовок основной карточки открывает документ; две другие показывают частичные и отрицательные сведения. Конкретные ограничения остаются у утверждения, подробные основания — в документе.</p><div class="hangar-reading-list" role="list">${competitorReadingCards}</div><div id="catalog-competitor-document">${renderCompetitorDossier(readableRival,{topic:'overview',segment:()=>null,values:[],communications:{nodes:[]}})}</div></section>`)


// Development list and document are the production presenter; no bespoke idea card.
const developmentExample={id:'catalog-development-product',label:'Вымышленный продукт',development:{nodes:[
 {id:'catalog-development-idea',label:'Сохранить договорённости нескольких рабочих групп без потери контекста и истории принятия решений',kind:'feature',status:'hypothesis',description:long+'. Участники описывают разный порядок согласования; требуется проверить, к какому случаю относится каждый ответ.',expectedOutcome:'Команда видит согласованный следующий шаг. Польза и готовность платить пока не проверены.',steps:['Уточнить ситуацию и критерий результата.','Проверить предложение в одном рабочем эпизоде.'],riskiestPart:'Неизвестно, готова ли команда менять привычный процесс.',segmentIds:['catalog-team'],dependsOn:['catalog-foundation'],unresolvedDependencies:['fictional-missing-link'],dependencyIssues:['В двух вымышленных материалах указан разный порядок подготовки.'],evidenceStatus:'mixed',evidence:[{title:'Вымышленный материал А',quote:'Сначала согласуем результат.',source:'https://example.org/fiction-a'},{title:'Вымышленный материал Б',quote:'Сначала распределяем задачи.',source:'https://example.org/fiction-b'}]},
 {id:'catalog-foundation',label:'Уточнить общий контекст рабочей группы',kind:'communication',status:'hypothesis',segmentIds:[],dependsOn:[],evidence:[]}
]}}
const developmentContext={topic:'development',segments:[{id:'catalog-team',label:'Вымышленная рабочая группа'},{id:'catalog-empty-team',label:'Сегмент без записанных идей'}],segment:id=>developmentContext.segments.find(item=>item.id===id),communications:{nodes:[]},values:[]}
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-development-reading"><h2>Идеи развития · вымышленные данные</h2><p>Та же карточка списка открывает документ с оглавлением. Неизвестные сведения и расхождения остаются видимыми; связанные идеи открываются отдельно. Другие верхние вкладки открывают разделы рабочей консоли.</p><div data-catalog-development></div></section>`)
const developmentRoot=main.querySelector('[data-catalog-development]');let developmentState={}
const renderDevelopmentExample=()=>developmentRoot.innerHTML=renderProductDossier(developmentExample,{...developmentContext,...developmentState})
renderDevelopmentExample()
developmentRoot.addEventListener('click',event=>{
 const anchor=event.target.closest('a[href^="#product/development"]'),tab=event.target.closest('[data-product-tab]')
 if(!anchor&&!tab)return
 event.preventDefault();event.stopPropagation()
 if(tab&&tab.dataset.productTab!=='development'){location.href='/atlas#product/'+encodeURIComponent(tab.dataset.productTab);return}
 if(anchor){const [path,query]=anchor.hash.slice(1).split('?');developmentState={ideaId:decodeURIComponent(path.split('/')[2]||''),developmentSegment:new URLSearchParams(query||'').get('segment')||''}}
 else developmentState={developmentSegment:developmentState.developmentSegment||''}
 renderDevelopmentExample();developmentRoot.querySelector('h1')?.scrollIntoView({block:'start'})
})
developmentRoot.addEventListener('change',event=>{if(event.target.hasAttribute('data-development-segment')){developmentState={developmentSegment:event.target.value};renderDevelopmentExample()}})

main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-collection-controls"><h2>Пагинация общего списка</h2>${UI.readingSection({content:UI.pagination({page:2,pages:3,total:30,label:'Длинный контекст пагинации',context:'Состояние: Предложение для согласования неизвестных и противоречивых условий',href:p=>'#catalog-collection-controls?page='+p})})}${UI.readingSection({content:UI.pagination({page:1,pages:1,total:4,label:'Короткий список'})})}</section>`)

const briefReadingExample=[{id:'catalog-brief',title:'Проверить, как несколько команд принимают решение о смене способа согласования',frame:{businessGoal:'Выяснить, стоит ли проверять платное предложение.',productContext:'Рабочая гипотеза; переноса в оплату ещё не наблюдали.',constraints:'Не считать предложенные ответы спонтанными.',targetMarkets:['Вымышленный рынок']},jobs:[{id:'core',name:'Согласовать следующий шаг'}],directions:[{id:'direction',name:long,coreJobId:'core',context:'Несколько людей согласуют общий документ.',unknowns:['Кто принимает решение об оплате?'],criteria:[{criterion:'Срок согласования',threshold:null,priority:null}]}],items:[],runs:[{status:'completed',needsReview:true,items:[{result:{research:{summary:'Описан один эпизод.',limitations:'Выборка мала; спрос не доказан.'},findings:[{statement:'Согласование занимает разное время.',supportStatus:'mixed',sources:[]}]}}]}]}];
const readOnlyExample=document.createElement('section');readOnlyExample.id='catalog-read-only-navigation';readOnlyExample.innerHTML=UI.readingSection({title:'Чтение без запуска задач',content:'<div class="capability-list">'+renderProductCapability({statement:long,mechanism:'Раскрывается само утверждение; сведения о границах остаются внутри.',customerJob:'Согласовать следующий шаг между несколькими командами.',reportedOutcome:'В одном описанном случае участники нашли прошлое решение.',scopeNote:'Источники расходятся; результат за пределами одной команды неизвестен.',availability:'documented_vendor_claim',attribution:'Описание поставщика и сохранённый отчёт о вымышленном эпизоде.',source:'https://example.org/fiction-capability'})+renderProductCapability({statement:'Найти прошлое решение.',mechanism:'Открыть сохранённые договорённости.',scopeNote:'Результат пока неизвестен.'})+'</div>'+renderResearchBriefReading(briefReadingExample,{id:'catalog-brief'})});document.querySelector('main').append(readOnlyExample);

// Ordinary product documents use the actual topic renderer, with all saved prose open.
const readingRuleParagraph = 'Команда проверяет одну рабочую задачу. Наличие описания ещё не доказывает спрос, оплату или повторное использование. '.repeat(7)
const readingRuleProduct = {id:'catalog-reading-product',label:'Вымышленный продукт для согласования решений',businessGoal:readingRuleParagraph+'Конец сохранённой цели.\n\nВторой абзац цели виден сразу.',goalRead:'Проверить результат в одном рабочем эпизоде; условия продолжения ещё не согласованы.',constraints:readingRuleParagraph+'Конец сохранённых ограничений.\n\nНеизвестные расходы не равны нулю.',stage:'has_users',positioning:{summary:'Помочь рабочей группе согласовать следующий шаг.\n\nПеренос в другие команды ещё не проверен.',status:'founder_claim',jobs:[{label:'Согласовать общий план.'}],segments:[{id:'catalog-team',label:'Вымышленная рабочая группа'}],advantages:[{id:'shared-context',title:'Сохранить контекст принятого решения',description:readingRuleParagraph+'Конец описания преимущества.',qualification:'Заявление команды; сравнение с альтернативами не проведено.',evidenceStatus:'mixed',evidence:[{title:'Вымышленный материал А',source:'https://example.org/reading-a',quote:'В одной группе нашли прошлое решение.'},{title:'Вымышленный материал Б',source:'https://example.org/reading-b',quote:'В другой группе контекст остался неизвестен.',relation:'contradicted_by'}]},{id:'unknown',title:'Ускорить согласование',qualification:'Эффект пока неизвестен.',evidence:[]}],touchpoints:[{channel:'Вымышленная страница',message:readingRuleParagraph+'Конец сохранённого сообщения.',status:'draft',qualification:'Готовность платить пока не проверена.',url:'https://example.org/reading-message'}],evidenceStatus:'source_only',evidence:[{source:'https://example.org/reading-brief',title:'Вымышленный бриф'}]}}
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-product-reading-rules"><h2>Открытое чтение продукта · вымышленные данные</h2><p>Цели, ограничения и позиционирование используют открытые разделы. Сохранённые абзацы видны полностью; карточки остаются переходами к объектам.</p><div data-catalog-product-reading></div></section>`)
const readingRuleRoot=main.querySelector('[data-catalog-product-reading]')
const renderReadingRuleTopic=topic=>readingRuleRoot.innerHTML=UI.topicNav({label:'Пример документа',active:topic,items:[
 {id:'goals',label:'Цели и ограничения',attributes:{'data-product-tab':'goals'}},
 {id:'positioning',label:'Позиционирование',attributes:{'data-product-tab':'positioning'}}
]})+renderProductDossier(readingRuleProduct,{topic,communications:{nodes:[]},values:[]})
renderReadingRuleTopic('goals')
readingRuleRoot.addEventListener('click',event=>{
 const tab=event.target.closest('[data-product-tab]');if(!tab)return
 event.preventDefault();event.stopPropagation()
 if(['goals','positioning'].includes(tab.dataset.productTab))renderReadingRuleTopic(tab.dataset.productTab)
 else location.href='/atlas#product/'+encodeURIComponent(tab.dataset.productTab)
})

const strategicSample=document.createElement('section');strategicSample.className='sample';strategicSample.id='catalog-strategic-jobs';strategicSample.innerHTML='<h2>Стратегическая карта работ</h2><p>Вымышленный пример: краткое описание графа и работы слева, данные выбранного сегмента справа. Полные описания доступны в основаниях; условия связей — в работе. Переходы сохраняют положение карты.</p>'+UI.button({label:'Открыть пример карты'});main.append(strategicSample);
strategicSample.querySelector('button').addEventListener('click',async event=>{event.currentTarget.disabled=true;try{const response=await fetch('/assets/strategic-job-example.json');if(!response.ok)throw Error();const map=await response.json();map.jobs=Object.fromEntries(Object.entries(map.jobs).map(([id,{criteria,...job}])=>[id,job]));map.contexts=map.contexts.map((c,i)=>({...c,available:true,href:'#segment/'+c.segmentId,situation:i?'Решение утверждает руководитель.':'Документ выбирают вместе.',profileCriteria:[{text:i?'Руководитель видит разногласия.':'Участники сравнивают варианты.',basis:'hypothesis'}],basis:'Вымышленная гипотеза.'}));strategicSample.insertAdjacentHTML('beforeend',window.JobFlow.strategicMarkup('demo-product',{state:'ready',id:'catalog-strategic',workspaceKey:'catalog',digest:'1',map}));event.target.closest('button').remove()}catch{event.target.closest('button').disabled=false;strategicSample.insertAdjacentHTML('beforeend',UI.notice({kind:'error',message:'Не удалось загрузить вымышленный пример карты.'}))}})

main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-product-library"><h2>Айдентика · вымышленные данные</h2><p>${UI.textLink({label:'Открыть доску дизайна в Библиотеке продукта',href:'/atlas#library/design'})}</p><div class="os-actions">${['ready','proposed','choice','empty','error','missing-file'].map(id=>UI.button({label:({ready:'Принятая версия',proposed:'Предложение',choice:'Конфликт версий',empty:'Нет профиля',error:'Ошибка', 'missing-file':'Недоступный файл'})[id],attributes:{'data-identity-example':id}})).join('')}</div><div data-catalog-identity></div></section>`)
let identityMount
function renderIdentityExample(kind='ready'){
 identityMount?.destroy();const data=identityExample()
 if(kind==='proposed')data.profile.decision='proposed'
 if(kind==='choice'){data.state='choice';data.versions.push({id:'branch',title:'Независимая принятая версия',version:2,decision:'accepted'});data.message='Сохранены независимые версии. Общая принятая версия не определена.'}
 if(kind==='empty'){data.state='unregistered';data.message='Айдентика продукта пока не добавлена.'}
 if(kind==='error'){data.state='error';data.message='Не удалось загрузить сохранённый профиль.'}
 if(kind==='missing-file'){data.profile.files[0].available=false;data.profile.files[0].preview=false}
 identityMount=mountIdentity(main.querySelector('[data-catalog-identity]'),{productId:'demo-product',data})
}
renderIdentityExample()
main.addEventListener('click',event=>{const button=event.target.closest('[data-identity-example]');if(button)renderIdentityExample(button.dataset.identityExample)})

const hypothesisExample=document.createElement('section');hypothesisExample.innerHTML=window.OSUI.readingSection({title:'Гипотезы: выбор и оценка',content:window.OSUI.hypothesisChoices({label:'Пример выбора гипотезы',content:window.OSUI.hypothesisChoice({label:'Привлечём выбранную аудиторию в пределах бюджета',estimateContent:window.OSUI.sourceNote({text:'30%',title:'Почему такая оценка',content:'<p>Вымышленная экспертная оценка. Доступность канала ещё проверяется.</p>'}),selected:true})+window.OSUI.hypothesisChoice({label:'Большинство активированных пользователей будут возвращаться ежедневно',value:'Не оценена'})})});document.querySelector('main').append(hypothesisExample);

const compactHypothesesExample=document.createElement('section');compactHypothesesExample.id='catalog-hypothesis-reading';compactHypothesesExample.innerHTML=UI.readingSection({title:'Гипотезы: утверждение, метод и оценка',content:UI.hypothesisChoices({label:'Уверенность: низкая, нулевая, неизвестная',content:UI.hypothesisChoice({label:'Первая неделя',description:'60% активированных команд возвращаются каждый день в D1–D7',selected:true,estimateContent:UI.assessmentBar({value:20,explanation:'<p>Вымышленная экспертная оценка. Возвращения ещё не измерены.</p>'})})+UI.hypothesisChoice({label:'Необходимое условие с реальной нулевой оценкой',estimateContent:UI.assessmentBar({value:0})})+UI.hypothesisChoice({label:'Условие без сохранённой оценки',estimateContent:UI.assessmentBar({value:null})})})+UI.verificationSummary({method:'Проследим одну вымышленную когорту семь дней.',metric:'Ежедневное выполнение полезного действия.'})+UI.hypothesisList({content:UI.hypothesisRow({title:'Короткий сценарий со счётчиком серии поможет командам возвращаться каждый день',method:'Сопоставим реальные ежедневные действия команды с её первой неделей.',metric:'Доля команд с семью днями использования из семи.',pass:'Не менее 60% активированных команд практикуются семь дней из семи.',assessment:UI.assessmentBar({kind:'prospect',value:3,explanation:'<p>Вымышленная сравнительная оценка AI. Эксперимент не проводился.</p>'}),actions:UI.button({label:'Подробнее',variant:'link',attributes:{'data-hypothesis-example-detail':true}})})})});document.querySelector('main').append(compactHypothesesExample);compactHypothesesExample.addEventListener('click',event=>{const trigger=event.target.closest('[data-hypothesis-example-detail]');if(trigger)UI.evidencePanel({title:'Проверка ежедневного возвращения',trigger,content:'<p>Вымышленный протокол. Размер выборки и порог эффекта должны быть определены до запуска.</p>'})});


const parallelBoardExample=document.createElement('section');parallelBoardExample.id='catalog-hypothesis-board';
const boardExampleTrack=({name,title,state,method,step,score=null})=>UI.hypothesisTrack({name,title,state:UI.sourceNote({text:state,title:'Состояние вымышленной проверки',content:'<p>Учебный пример: состояние задано отдельно от экспертной оценки.</p>'}),assessment:UI.assessmentBar({value:score,kind:'prospect',showLabel:false}),method,step:`<p>${UI.escapeHTML(step)}</p>`,learning:'Какой способ даёт подходящий результат в наблюдаемом окне.',actions:UI.button({label:'Подробнее',variant:'link',attributes:{'data-board-example-detail':title}})});
parallelBoardExample.innerHTML=UI.readingSection({title:'Параллельные треки: произвольные условия',intro:'Вымышленный сервис ремонта: три необходимых условия, без аудитории и без запусков.',content:UI.hypothesisBoard({content:[
 UI.hypothesisLane({id:'example-demand',title:'Подходящие обращения',criterion:'Достаточно запросов на реальные ремонты.',assessment:UI.assessmentBar({value:30,showLabel:false}),context:'<p>Два способа могут работать вместе; результат не складывается автоматически.</p>',content:boardExampleTrack({name:'Партнёрские обращения',title:'Партнёры приведут подходящих клиентов',state:'Ждём данные',method:'Читаем полный размеченный поток, исключая дубли.',step:'Дождаться полного окна атрибуции',score:3})+boardExampleTrack({name:'Поиск',title:'Поиск приведёт подходящих клиентов',state:'Нужно действие',method:'Проверяем готовность измерения.',step:'Установить источник первого обращения',score:4})}),
 UI.hypothesisLane({id:'example-capacity',title:'Срок выполнения',criterion:'Каждый заказ укладывается в обещанное окно.',assessment:UI.assessmentBar({value:0,showLabel:false}),content:boardExampleTrack({name:'Узкое окно заказа',title:'Небольшой слот сохранит обещанный срок',state:'Уточнить статус',method:'Сопоставим реальные сроки полных заказов.',step:'Уточнить текущую доступность расписания'})}),
 UI.hypothesisLane({id:'example-economics',title:'Экономика заказа',criterion:'Вклад покрывает стоимость выполнения.',assessment:UI.assessmentBar({value:null,showLabel:false}),context:'<p>Связь способов ещё не уточнена.</p>',content:'<p>Трек пока не выбран.</p>'})
 ].join('')})});document.querySelector('main').append(parallelBoardExample);parallelBoardExample.addEventListener('click',event=>{const trigger=event.target.closest('[data-board-example-detail]');if(trigger)UI.evidencePanel({title:trigger.dataset.boardExampleDetail,trigger,content:'<p>Вымышленный полный протокол. Результат проверяется по сохранённому критерию, сроку и фактическим наблюдениям.</p>'})});

const knowledgeExample=document.createElement('section');knowledgeExample.id='catalog-knowledge-questions';
knowledgeExample.innerHTML=UI.readingSection({title:'Знания для цели: общий вопрос и конкретная проверка',content:UI.knowledgeOverview({content:[
 ['fictional-demand','Как привлекать подходящие ремонтные заказы?','Вымышленное наблюдение: семь обращений, состав и пересечения неизвестны.','Сверить задачу клиента, источник и завершение ремонта.'],
 ['fictional-value','Кому доступна услуга и что мешает остальным получить результат?','Вымышленный источник содержит ранние отказы, но их причины не установлены.','Разобрать последовательности заявок с отказом и отдельно технические ошибки.'],
 ['fictional-repeat','Что обеспечит повторный заказ с приемлемой экономикой?','Повторный спрос и фактическая стоимость доставки пока неизвестны.','Наблюдать завершённые заказы в полном окне без подмены повторов новыми клиентами.']
 ].map(([id,question,known,nextStep])=>UI.knowledgeQuestion({id,question,known:`<p>${UI.escapeHTML(known)}</p>`,nextStep,actions:UI.button({label:'Подробнее',variant:'link',attributes:{'data-knowledge-example':id}})})).join('')})});document.querySelector('main').append(knowledgeExample);
knowledgeExample.addEventListener('click',event=>{const trigger=event.target.closest('[data-knowledge-example]');if(trigger)UI.evidencePanel({title:'Что узнаем и как решим',trigger,content:'<p>Вымышленный пример: отделить состав потока от результата услуги. Малый пилот не подтверждает весь объём цели; источники, окно и стоимость нужно проверить.</p>'})});

// The same canvas used by #attribution, with fictional routes and destinations.
const attributionSample=document.createElement('section');attributionSample.className='sample';attributionSample.id='catalog-attribution';attributionSample.innerHTML='<h2>Карта атрибуции</h2><p>Вымышленные пути пользователя. Выбор блока выделяет входы и продолжение до продукта; подробности доступны на холсте.</p>'+UI.button({label:'Открыть пример атрибуции'});main.append(attributionSample);
attributionSample.querySelector('button').addEventListener('click',async event=>{const button=event.currentTarget;button.disabled=true;try{const response=await fetch('/assets/attribution-example.json');if(!response.ok)throw Error();const model=await response.json();const canvas=document.createElement('div');canvas.className='attribution-example';attributionSample.append(canvas);window.JobFlow.mountAttribution(canvas,model);button.remove()}catch{button.disabled=false;attributionSample.insertAdjacentHTML('beforeend',UI.notice({kind:'error',message:'Не удалось загрузить пример карты.'}))}});

const signalsSample=document.createElement('section')
signalsSample.id='catalog-user-signals';signalsSample.className='sample'
const sampleRun={id:'example-survey',day:'2025-02-18',kind:'answers',title:'Опрос после первого занятия',scope:'Вымышленный пример',detail:'Два участника ответили на вопросы.',groups:[{group:'survey',received:2,sent:7}]}
signalsSample.innerHTML='<h2>Сбор информации</h2>'+renderCollection([sampleRun],sampleRun,{}, {groups:new Map([['survey',{title:'После занятия'}]])})
const exampleColumns=['Сохранённые данные','Наблюдения','Повторяющиеся ситуации','Гипотезы и решения'].map((title,index)=>'<section><h2>'+title+'</h2><p>'+['Ученик попросил повторить реплику.','Просьба повторилась дважды.','Помощь во время разговора','Проверить подсказку в диалоге'][index]+'</p></section>').join('')
signalsSample.insertAdjacentHTML('beforeend','<h2>Карта связей</h2>'+signalBoard(exampleColumns))
document.querySelector('main').append(signalsSample)

const searchExample = document.createElement('section')
searchExample.id = 'catalog-search-optimization'
searchExample.className = 'sample'
searchExample.innerHTML = '<h2>Поисковая оптимизация</h2><p>Вымышленный пример. Откройте выгрузку или повторный замер и вернитесь к той же цепочке.</p>' +
  UI.button({ label: 'Открыть пример карты поиска' }) + '<div data-search-example></div>'
main.append(searchExample)
searchExample.querySelector('button').addEventListener('click', async event => {
  const trigger = event.currentTarget
  const target = searchExample.querySelector('[data-search-example]')
  trigger.disabled = true
  target.innerHTML = UI.loadingState({ label: 'Загружаем пример…' })
  try {
    const [{ mountSearchMap }, response] = await Promise.all([
      import('./search-optimization.js'), fetch('/assets/search-optimization-example.json'),
    ])
    if (!response.ok) throw Error('Example unavailable')
    mountSearchMap(target, await response.json())
    trigger.remove()
    const heading = target.querySelector('h2')
    heading.tabIndex = -1
    heading.focus()
  } catch {
    trigger.disabled = false
    target.innerHTML = UI.notice({ kind: 'error', message: 'Не удалось загрузить пример карты.' })
  }
})
window.JobFlow.mountSignalViewport(signalsSample.querySelector('.sig-canvas'),signalsSample.querySelector('.sig-plane'),signalsSample.querySelector('.sig-controls'))

// Feedback scenarios reuse channel cards and ordinary reading documents; fictional data only.
const feedbackExample={id:'catalog-feedback',type:'channel',label:'После незавершённого согласования',data:{platform:'Сообщение → форма',feedbackLoop:{version:1,automatic:true,audience:'Участники, которые начали совместный документ.',moment:'После паузы в работе.',learning:'Что произошло при последней попытке согласования.',hypothesis:'Порядок согласования мог быть непонятен.',questions:['Вспомните последнюю попытку согласовать документ. Что произошло?'],rule:'Приглашение после подходящего события.',state:'Автоматическая отправка пока не включена.',decision:'Выбрать фрагмент согласования для проверки.'}}}
const feedbackCatalog=document.createElement('section');feedbackCatalog.className='sample';feedbackCatalog.id='catalog-feedback-loops';feedbackCatalog.innerHTML='<h2>Фидбэк-лупы</h2>'+renderFeedbackList([feedbackExample,{id:'catalog-feedback-unknown',type:'channel',label:'Сценарий с неизвестным форматом',data:{feedbackLoop:{version:99}}}])+renderFeedbackDetail(feedbackExample);document.querySelector('main').append(feedbackCatalog)

const behaviorCatalog=document.createElement('section')
behaviorCatalog.id='catalog-user-behavior'
behaviorCatalog.className='sample'
behaviorCatalog.innerHTML='<h2>Поведение пользователей</h2>'+questionRow(
  {id:'review',title:'Сколько авторов получили первый отзыв?',metric:'Получили отзыв в течение недели',base:'sent',outcome:'reviewed'},
  {counts:{sent:12,reviewed:4}},{counts:{sent:10,reviewed:3}},'')
behaviorCatalog.insertAdjacentHTML('beforeend',behaviorNextAction({title:'Проверить доставку ответа',action:'Отправить заявку и посмотреть, дошло ли письмо автору.',measure:'Автор получил ответ и смог открыть его.'}))
behaviorCatalog.querySelector('a').href='/atlas#behavior'
behaviorCatalog.insertAdjacentHTML('beforeend',conversationTimeline([
  {participant:'user',kind:'text',at:1739870400000,text:'Можно повторить последнюю фразу?',task:true,session:1},
  {participant:'bot',kind:'text',at:1739870410000,text:'Конечно. Встречаемся в четверг.',task:true,session:1},
  {participant:'user',kind:'text',at:1739870460000,text:'Теперь понятно, спасибо.',task:true,session:1}
],{start:1,end:2,next:3},1))
main.append(behaviorCatalog)

const sessionCatalog=document.createElement('section')
sessionCatalog.id='catalog-session-history'
sessionCatalog.className='sample'
sessionCatalog.setAttribute('aria-label','Пример списка сессий')
sessionCatalog.innerHTML=sessionList({id:'review',title:'Вопросы об ответах'},
 {weeks:['2025-02-18','2025-02-11'],current:{start:'2025-02-12',end:'2025-02-18'},review:{review:{}}},
 {title:'Истории пользователей',scope:'Вымышленные разговоры за одну неделю.',issues:[{id:'reply',title:'Попросили повторить'}],items:[
  {id:'catalog-session-a',title:'Письмо с уточнением',day:'2025-02-18',turns:3,completion:'Автор продолжил работу.',marks:[{issue:'reply',start:2,next:3,note:'Попросил объяснить реплику.'}]},
  {id:'catalog-session-b',title:'Письмо без следующего ответа',day:'2025-02-17',turns:1,completion:'',marks:[{issue:'reply',start:1,next:null,note:''}]}
 ]},'reply')
main.append(sessionCatalog)

const sessionDetailCatalog=document.createElement('section')
sessionDetailCatalog.id='catalog-session-detail'
sessionDetailCatalog.className='sample'
sessionDetailCatalog.setAttribute('aria-label','Пример истории сессии')
sessionDetailCatalog.innerHTML=UI.loadingState({kind:'section',label:'Загружаем вымышленную переписку…'})
sessionPage({id:'review',title:'Вопросы об ответах'},
 {current:{start:'2025-02-12',end:'2025-02-18'},review:{review:{}}},
 {issues:[{id:'reply',title:'Попросили повторить'}]},
 {id:'catalog-session-a',title:'Письмо с уточнением',day:'2025-02-18',total:3,sessionCount:1,firstTask:1,completion:'Автор продолжил работу.',marks:[{issue:'reply',start:2,next:3,note:'Попросил объяснить реплику.',outcome:'Автор ответил ещё раз.'}]},
 'reply','2',async()=>[
  {participant:'user',kind:'text',at:1739870400000,text:'Можно объяснить это иначе?',task:true,session:1},
  {participant:'bot',kind:'text',at:1739870410000,text:'Да, на другом примере.',task:true,session:1},
  {participant:'user',kind:'text',at:1739870460000,text:'Теперь понятно.',task:true,session:1}
 ]).then(html=>{
  sessionDetailCatalog.innerHTML=html
  activateConversation(sessionDetailCatalog)
  sessionDetailCatalog.querySelectorAll('a[href^="#behavior"]').forEach(link=>{link.href='#catalog-session-history'})
 }).catch(()=>{sessionDetailCatalog.innerHTML=UI.notice({kind:'error',message:'Не удалось показать вымышленную переписку.'})})
main.append(sessionDetailCatalog)

main.insertAdjacentHTML('beforeend', UI.readingSection({
  id:'catalog-critical-assumption', title:'Критические допущения',
  content:productAssumption({
    id:'catalog-adoption', label:'Готова ли команда вести согласования в одном месте?',
    whyFundamental:'Если решения по-прежнему принимают в личных сообщениях, общий план быстро устаревает.',
    checkBeforeSpending:true, testMethod:'Предложить одной команде провести рабочую неделю с общим планом. В пятницу сверить решения в плане и переписке.'
  }, 'catalog:adoption')
}))

// The roadmap state uses the same renderer as Atlas and the library.
import {screens as interfaceScreens} from './atlas-interface-screens.js'
import {mountExample as mountInterfaceExample,screenExample as interfaceScreenExample} from './atlas-interface-examples.js'
main.insertAdjacentHTML('beforeend',`<section class="sample" id="catalog-interface-states"><h2>Состояния роадмапа</h2><div data-interface-catalog-example></div>${UI.recordLinks({items:[{label:'Компоненты Атласа',href:'/atlas#library/atlas-components'},{label:'Экраны и состояния Атласа',href:'/atlas#library/atlas-screens'}]})}</section>`)
const roadmapExample=main.querySelector('[data-interface-catalog-example]')
const roadmapEntry=interfaceScreens.find(screen=>screen.id==='overview')
let releaseRoadmapExample
function renderRoadmapExample(state='ready'){
  releaseRoadmapExample?.()
  const shown=roadmapEntry.states.filter(item=>['ready','empty','error','loading'].includes(item.id))
  roadmapExample.innerHTML=UI.topicNav({label:'Состояния роадмапа',active:state,items:shown.map(item=>({id:item.id,label:item.title,attributes:{'data-roadmap-example-case':item.id}}))})+interfaceScreenExample(roadmapEntry,shown.find(item=>item.id===state))
  releaseRoadmapExample=mountInterfaceExample(roadmapExample,{variant:state,setCase:renderRoadmapExample})
}
roadmapExample.addEventListener('click',event=>{
  const toggle=event.target.closest('[data-roadmap-example-case]')
  if(toggle){renderRoadmapExample(toggle.dataset.roadmapExampleCase);roadmapExample.querySelector('[aria-current="page"]').focus()}
})
renderRoadmapExample()
