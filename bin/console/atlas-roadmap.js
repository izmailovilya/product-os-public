const fs = require('node:fs')
const path = require('node:path')
const {atomicWrite, workspaceLock} = require('../graph/storage')

const filename = 'atlas-roadmap.json'
const fail = (message, status = 400) => Object.assign(new Error(message), {status})
function read(workspace) {
  let value
  try { value = JSON.parse(fs.readFileSync(path.join(workspace, filename), 'utf8')) }
  catch (error) {
    if (error.code === 'ENOENT') return {goal:'', outcomes:[], cards:[]}
    throw fail('Не удалось прочитать atlas-roadmap.json. Проверьте файл роадмапа.', 422)
  }
  if (!value || !Array.isArray(value.outcomes) || !Array.isArray(value.cards) ||
      [...value.outcomes,...value.cards].some(row => !row || typeof row.id !== 'string' || typeof row.title !== 'string')) {
    throw fail('В файле роадмапа нужны списки outcomes и cards с названиями и идентификаторами.', 422)
  }
  return value
}
function saveCard(workspace, input, graph) {
  const unlock = workspaceLock(workspace)
  try {
    const roadmap = read(workspace)
    const {id, stage, outcome = '', previous = null} = input
    const linked = input.origin === 'graph'
    if (linked && !graph?.nodes.some(n => n.id === id && n.data?.goalHypothesis))
      throw fail('Связанная гипотеза больше не найдена в графе.', 409)
    const title = typeof input.title === 'string' && input.title.trim()
    const measure = typeof input.measure === 'string' && input.measure.trim()
    const result = typeof input.result === 'string' ? input.result.trim() : ''
    if (typeof id !== 'string' || !id || id.length > 250 || (!linked && (!title || title.length > 400 || !measure || measure.length > 3000)) || !['todo','running','result'].includes(stage) ||
        result.length > 5000 || (stage === 'result' && !result) ||
        (outcome && !roadmap.outcomes.some(o => o.id === outcome))) throw fail('Проверьте название, этап, способ проверки и результат.')
    const rows = linked ? (roadmap.reviews ||= []) : roadmap.cards
    const index = rows.findIndex(c => c.id === id)
    const old = rows[index]
    const card = linked ? {id, stage, result, outcome} : {...old, id, title, measure, result, stage, outcome}
    if (old && Object.keys(card).every(key => old[key] === card[key])) return old
    if ((old?.revision ?? (old ? 0 : null)) !== previous) throw fail('Карточка уже изменилась. Обновите обзор перед сохранением.', 409)
    card.revision = (old?.revision || 0) + 1
    if (index === -1) rows.push(card)
    else rows[index] = card
    atomicWrite(path.join(workspace, filename), JSON.stringify(roadmap, null, 2) + '\n')
    return card
  } finally { unlock() }
}
module.exports = {read, saveCard}
