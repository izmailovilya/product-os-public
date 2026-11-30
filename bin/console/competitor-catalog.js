const {readSource, safeSourcePath} = require('./source-path')
const {safeAssetPath} = require('./report-assets')
const {projectCompetitorAudience} = require('./public/assets/competitor-audience.js')

const directory = 'sources/competitor-observations'
const validId = id => typeof id === 'string' && /^[\w.-]+$/.test(id) && id !== '.' && id !== '..'
const strings = values => Array.isArray(values) ? values.filter(value => typeof value === 'string' && value.trim()) : []

// A workspace can supply reviewed display copy beside the original observations.
// Counts retain their store, unit and evidence. Other reach metrics stay in the dossier.
function addCompetitorCatalog(workspace, competitors, nodes) {
  let entries = {}
  const catalog = readSource(workspace, directory + '/catalog.json')
  if (catalog) {
    try { entries = JSON.parse(catalog.content) || {} } catch { /* The graph still renders. */ }
  }
  const byId = new Map(nodes.map(node => [node.id, node]))
  for (const item of competitors) {
    if (!validId(item.id)) continue
    const data = byId.get(item.id)?.data || {}
    const profile = data.marketProfile || {}
    const entry = entries[item.id] || {}
    const base = directory + '/' + item.id
    const dossier = readSource(workspace, base + '/facts.md')
    const facts = dossier ? base + '/facts.md' : ''
    const parts = dossier ? Object.keys(indexSections(dossier.content)) : []
    const protocol = safeSourcePath(workspace, base + '/ui-check.md') ? base + '/ui-check.md' : ''
    const recordedPrice = typeof profile.price === 'string' && !/не установлен|не найден|встроенная функция платформы/i.test(profile.price) && profile.priceUrl ? profile.price : ''
    const image = entry.image && safeAssetPath(workspace, base + '/' + entry.image) ? base + '/' + entry.image : ''
    item.catalog = {
      format: entry.format || '', description: entry.description || profile.features || '',
      jobs: strings(entry.jobs), platforms: strings(entry.platforms),
      ...projectCompetitorAudience(profile,entry),
      payment: entry.payment || recordedPrice || '', paymentNote: entry.paymentNote || '',
      priceSource: entry.priceSource || profile.priceUrl || '', facts, parts, protocol,
      observation: entry.observation || '', limitation: entry.limitation || '',
      version: entry.version || '', caption: entry.caption || '', image
    }
  }
}

const materialTitles = {passport:'Паспорт',features:'Функции',reviews:'Отзывы',scale:'Масштаб',monetization:'Монетизация и выручка',communications:'Коммуникации',protocol:'Протокол'}
function indexSections(markdown) {
  const sections = {}
  for (const text of markdown.split(/^##[ \t]+/m).slice(1)) {
    const end = text.indexOf('\n')
    const heading = text.slice(0,end).trim().replace(/^\d+[.)]\s*/, '').toLowerCase()
    const part = Object.keys(materialTitles).find(key => key!=='protocol' && heading.startsWith(materialTitles[key].split(' ')[0].toLowerCase()))
    if (part && !sections[part]) sections[part] = text.slice(end+1).trim()
  }
  return sections
}
function competitorMaterial(workspace, id, part) {
  if (!validId(id) || !Object.hasOwn(materialTitles, part)) return null
  const path = directory + '/' + id + (part === 'protocol' ? '/ui-check.md' : '/facts.md')
  const source = readSource(workspace, path)
  if (!source) return null
  if (part === 'protocol') return {path, markdown:source.content.replace(/^# .*\n/, '')}
  const markdown = indexSections(source.content)[part]
  return markdown ? {path, markdown} : null
}
module.exports = {addCompetitorCatalog, competitorMaterial}
