const fs = require('node:fs')
const path = require('node:path')
const { readSource } = require('./source-path')
const { archivedInfo } = require('../artifact-storage')

const filename = 'reports/search-optimization/map.json'
const statuses = new Set(['working', 'needs-access', 'measuring', 'decided'])
const stages = ['source', 'observation', 'action', 'acceptance', 'decision']

function project(value) {
  const invalid = () => { throw new Error('В карте поисковой оптимизации есть некорректные записи.') }
  const text = (value, limit) => {
    if (typeof value !== 'string' || !value.trim() || value.length > limit) invalid()
    return value.trim()
  }
  const optional = (value, limit) => value === undefined ? undefined : text(value, limit)
  if (value?.version !== 1 || !Array.isArray(value.cases) || value.cases.length > 100) invalid()
  const ids = new Set()
  const cases = value.cases.map(item => {
    if (typeof item?.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(item.id) || ids.has(item.id) || !statuses.has(item.status)) invalid()
    ids.add(item.id)
    if (!item.source || (item.action && !item.observation) || (item.acceptance && !item.action) ||
        (item.status === 'needs-access' && !item.action) || (item.status === 'measuring' && !item.acceptance) ||
        (item.status === 'decided' && !item.decision)) invalid()
    const result = { id: item.id, title: text(item.title, 200), status: item.status }
    for (const key of stages) {
      const stage = item[key]
      if (stage === undefined) continue
      if (!stage || typeof stage !== 'object' || Array.isArray(stage)) invalid()
      const { references = [] } = stage
      if (!Array.isArray(references) || references.length > 12 || (key === 'source' && !references.length)) invalid()
      result[key] = {
        title: text(stage.title, 160),
        summary: text(stage.summary, 320),
        detail: optional(stage.detail, 4000),
        references: references.map(ref => ({
          title: text(ref?.title, 200),
          reference: text(ref?.reference, 600),
          quote: optional(ref?.quote, 2000),
        })),
      }
    }
    return result
  })
  return { goal: optional(value.goal, 200), cases }
}

function read(workspace) {
  const source = readSource(workspace, filename)
  if (!source) {
    if (!fs.existsSync(path.join(workspace, filename)) && !archivedInfo(workspace, filename)) return { state: 'empty' }
    throw new Error('Не удалось открыть сохранённую карту поисковой оптимизации.')
  }
  let value
  try { value = JSON.parse(source.content) } catch { throw new Error('Не удалось прочитать сохранённую карту поисковой оптимизации.') }
  return { state: 'saved', ...project(value) }
}

module.exports = { filename, read }
