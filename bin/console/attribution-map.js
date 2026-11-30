const fs = require('node:fs')
const path = require('node:path')

// A workspace-owned read-only document. Never execute report HTML or read a
// caller-supplied filename. This map is independent of the research graph.
const filename = 'attribution-map.json'
function validate(model) {
  const fail = () => { throw new Error('Некорректная карта атрибуции. Проверьте блоки и связи в attribution-map.json.') }
  if (!model || !Array.isArray(model.nodes) || !Array.isArray(model.edges) || !Array.isArray(model.terminals)) fail()
  if (model.nodes.length > 500 || model.edges.length > 2000) fail()
  const ids = new Set(), edges = new Set()
  const text = value => value === undefined || typeof value === 'string' && value.length <= 20000
  const fields = data => data && ['title','caption','summary','known','gap','next','source','state','category'].every(k => text(data[k])) && typeof data.title === 'string' && data.title.trim()
  for (const node of model.nodes) {
    if (!node || typeof node.id !== 'string' || !node.id || ids.has(node.id) || !Number.isFinite(node.position?.x) || !Number.isFinite(node.position?.y) || !fields(node.data)) fail()
    ids.add(node.id)
  }
  for (const edge of model.edges) {
    if (!edge || typeof edge.id !== 'string' || !edge.id || edges.has(edge.id) || !ids.has(edge.source) || !ids.has(edge.target) || !fields(edge.data) || !['route','possible'].includes(edge.data.kind)) fail()
    const tracking=edge.data.tracking
    if (tracking !== undefined) {
      if (!tracking || !['verified','unverified'].includes(tracking.status) || !['known','gap','next','source','checkedAt','basis'].every(key=>text(tracking[key]))) fail()
      if (tracking.status==='verified' && (!['observed','owner_confirmation'].includes(tracking.basis) || !tracking.known?.trim() || !tracking.source?.trim() || !tracking.checkedAt || !Number.isFinite(Date.parse(tracking.checkedAt)))) fail()
    }
    edges.add(edge.id)
  }
  if (model.evidenceNotes !== undefined && (!Array.isArray(model.evidenceNotes) || model.evidenceNotes.some(note => typeof note !== 'string' || !text(note)))) fail()
  if (model.terminals.some(id => !ids.has(id)) || !text(model.scope) || !text(model.snapshotAt) || !text(model.siteLinksCheckedAt)) fail()
  return model
}
function read(workspace) {
  const file = path.join(workspace, filename)
  if (!fs.existsSync(file)) return { state: 'empty' }
  const real = fs.realpathSync(file), root = fs.realpathSync(workspace)
  if (!real.startsWith(root + path.sep) || fs.statSync(real).size > 2 * 1024 * 1024) throw new Error('Файл карты атрибуции недоступен.')
  let model
  try { model = JSON.parse(fs.readFileSync(real, 'utf8')) } catch { throw new Error('Не удалось прочитать attribution-map.json.') }
  return { state: 'saved', model: validate(model) }
}
module.exports = { read, validate, filename }
