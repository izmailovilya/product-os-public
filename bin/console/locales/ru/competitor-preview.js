// Read-only preview of saved facts. No inferred coverage, conversion or research status.
const text = value => typeof value === 'string' ? value.trim() : ''
const stageNames = {discovered:'Нашли',considered:'Рассматривали',contacted:'Связались',applied:'Подали заявку',tried:'Пробовали',selected:'Выбрали',rejected:'Отказались',switched:'Сменили решение',used:'Использовали',abandoned:'Перестали использовать'}
const evidenceNames = {mixed:'Источники расходятся',contradicted:'Есть опровергающие сведения'}
const coverageLimits = {partial:'Закрывает часть задачи',none:'Не закрывает задачу',unsupported:'Выполнение задачи не подтверждено',varies:'Зависит от сегмента'}
// Reading translations of retained formulations; never a fresh claim about the service.
// Original text stays in the dossier source/archive. Unknown text is retained verbatim.
const readingTranslations = {}
export function competitorText(value) {
 const raw=text(value)
 return readingTranslations[raw] || raw.replace(/\s*\(mr\d+-c\d+(?:[,; ]+mr\d+-c\d+)*\)/g,'').trim()
}
export function competitorCategory(competitor) {
 const category=competitor.solutionCategory||competitor.category
 const label=(typeof category==='string'?category:category?.label)||competitor.categoryName
 return category?.id==='uncategorized'||['Категория не уточнена','Категория решения не указана'].includes(label)?'':competitorText(label)
}

export function competitorPreview(competitor, segmentIds = [], options = {}) {
  const scoped = row => !segmentIds.length || (row.segmentIds || [row.segmentId]).some(id => segmentIds.includes(id))
  // A page that already shows one segment does not repeat its name inside every fact.
  const scopedSegmentId = options.scopedSegmentId || ''
  const summaryOriginal = text(competitor.description) || text(competitor.landingBigJob)
  const translatedSummary = competitorText(summaryOriginal)
  const noteAt = translatedSummary.search(/\s+В сохранённом описании/)
  const summary = noteAt >= 0 ? translatedSummary.slice(0,noteAt) : translatedSummary
  const summaryNote = noteAt >= 0 ? translatedSummary.slice(noteAt).trim() : ''
  const facts = [], seen = new Set([summary])
  const add = (label, value, context = '') => {
    value = competitorText(value)
    if (!value || seen.has(value) || facts.length >= 2) return
    seen.add(value); facts.push({label,text:value,context})
  }
  const cases = (competitor.considerationCases || []).filter(scoped)
  if (cases.length) {
    const qualified = cases.filter(row => row.usageQualified !== false && row.choiceScope !== 'compound')
    const stages = [...new Set(qualified.flatMap(row => row.stages || []))]
    add('Опыт клиентов', stages.length ? stages.map(stage => stageNames[stage] || 'Этап не уточнён').join(' · ') : qualified.length ? 'Результат выбора не записан' : cases.some(row=>row.choiceScope==='compound') ? 'Назван в общем ответе о нескольких решениях' : 'Упоминали; использование не подтверждено')
  }
  const hire = (competitor.hiredFacts || []).filter(scoped).find(row => text(row.whyHired) && !seen.has(text(row.whyHired)))
  if (hire) add('Причина выбора в материалах', hire.whyHired, [hire.segmentLabel && hire.segmentId!==scopedSegmentId ? `Сегмент: ${hire.segmentLabel}` : '',evidenceNames[hire.evidenceStatus]].filter(Boolean).join(' · '))
  // Global pricing can be shown alongside scoped facts; it is never attributed to a selected segment.
  const price = (competitor.priceDetails || []).find(row => (!row.segmentIds?.length || scoped(row)) && text(row.summary))
  if (price) {
    const generalPriceInSegment = (segmentIds.length || scopedSegmentId) && !price.segmentIds?.length
    add('Цена', price.summary, [generalPriceInSegment ? 'Без привязки к сегменту' : '', evidenceNames[price.evidenceStatus]].filter(Boolean).join(' · '))
  }
  const job = (competitor.jobCoverage || []).filter(scoped).find(row => text(row.job) && !seen.has(text(row.job)))
  if (job) add('Задача клиента', job.job, [coverageLimits[job.coverage],evidenceNames[job.evidenceStatus]].filter(Boolean).join(' · '))
  return {summary,summaryOriginal,summaryNote,summaryLabel:text(competitor.description)?'':'Заявление сервиса',category:competitorCategory(competitor),facts}
}

export function competitorPaymentPreview(competitor,payment,detail='') {
 const original=text(payment)
 let value=original
 const separator=value.indexOf(':')
 const comparable=input=>text(input).toLocaleLowerCase('ru').replace(/[\s—–-]+/g,' ')
 if(separator>0&&comparable(value.slice(0,separator))===comparable(competitor?.label))value=value.slice(separator+1).trim()
 value=value.split(';').filter(clause=>{
  if(!/^\s*обещание\s/i.test(clause))return true
  const quotes=[...clause.matchAll(/«([^»]+)»/g)].map(match=>match[1])
  return !quotes.length||!quotes.every(quote=>detail.includes(quote))
 }).join(';').trim()
 return value||original
}

export const audienceUnits = {
  downloads:{forms:['скачивание','скачивания','скачиваний'], sort:'По скачиваниям'},
  users:{forms:['пользователь','пользователя','пользователей'], sort:'По пользователям'},
  dailyUsers:{forms:['пользователь в день','пользователя в день','пользователей в день'], sort:'По пользователям в день'},
  activeInstalls:{forms:['активная установка','активные установки','активных установок'], sort:'По активным установкам'}
}
const numberFormat = new Intl.NumberFormat('ru')
const pluralRules = new Intl.PluralRules('ru')

export function audienceCount(row) {
  const form = pluralRules.select(row.value)
  const noun = audienceUnits[row.unit].forms[form==='one'?0:form==='few'?1:2]
  return numberFormat.format(row.value) + (row.lowerBound?'+':'') + ' ' + noun
}
