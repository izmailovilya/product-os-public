// The workspace registers one journey document per product. A screenshot and its
// annotations share a digest so a replacement image cannot inherit old pins.
const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const {workspaceLock, recoverPending} = require('../graph/storage')
const {packageFile, imageMime} = require('./product-references')

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const hasText = value => typeof value === 'string' && Boolean(value.trim())
const validDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)

function distinctRows(rows) {
  return Array.isArray(rows) && rows.every(row => /^[a-z0-9][a-z0-9-]*$/.test(row?.id ?? '')) &&
    new Set(rows.map(row => row.id)).size === rows.length
}

function validArea(rect) {
  if (rect === undefined) return true
  if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite)) return false
  const [x, y, width, height] = rect
  return x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= 1 && y + height <= 1
}

function validate(map, productId) {
  if (map?.version !== 1 || map.productId !== productId || !hasText(map.bigJob) || !hasText(map.coreJob) ||
    !distinctRows(map.jobs) || !map.jobs.length || !distinctRows(map.segments)) throw Error('map')
  const segments = new Set(map.segments.map(segment => segment.id))
  for (const segment of map.segments) {
    if (!hasText(segment.label) || !hasText(segment.context)) throw Error('segment')
  }
  for (const job of map.jobs) {
    if (!hasText(job.title) || !hasText(job.outcome) || !hasText(job.capture) ||
      !/^reports\/.+\.md$/.test(job.source) || !distinctRows(job.screens)) throw Error('job')
    if (map.layout === 'roles' && (!hasText(job.role) ||
      (job.bigJob !== undefined && !hasText(job.bigJob)) ||
      (job.coreJob !== undefined && !hasText(job.coreJob)))) throw Error('role')
    for (const screen of job.screens) {
      if (!hasText(screen.title) || !hasText(screen.task) || !hasText(screen.alt) ||
        !hasText(screen.file) || !validDigest(screen.sha256) || !Array.isArray(screen.readings)) throw Error('screen')
      const ids = new Set()
      for (const reading of screen.readings) {
        if (!segments.has(reading.segmentId) || ids.has(reading.segmentId) || !hasText(reading.criterion) ||
          !Array.isArray(reading.notes) || !reading.notes.every(note => hasText(note.thought) && validArea(note.rect) && (!note.rect || hasText(note.label)))) throw Error('reading')
        ids.add(reading.segmentId)
      }
    }
  }
  return map
}

function loadJobs(workspace, graph, productId) {
  const active = node => node.status !== 'dropped' && !node.data?.retired
  const artifacts = graph.nodes.filter(node => active(node) && node.type === 'artifact' &&
    node.data?.artifactKind === 'product-jobs' && node.data.productId === productId)
  if (!graph.nodes.some(n => active(n) && n.type === 'product' && n.id === productId) || !artifacts.length) {
    return {state:'empty', message:'Для этого продукта ещё не сохранены работы и экраны.'}
  }
  try {
    if (artifacts.length !== 1) throw Error('ambiguous')
    const {manifestFile, manifestSha256} = artifacts[0].data
    const file = packageFile(workspace, manifestFile)
    if (fs.statSync(file).size > 4 * 1024 * 1024) throw Error('size')
    const bytes = fs.readFileSync(file)
    if (digest(bytes) !== manifestSha256) throw Error('digest')
    const map = validate(JSON.parse(bytes), productId)
    const current = new Set(graph.nodes.filter(n => active(n) && n.type === 'segment').map(n => n.id))
    for (const segment of map.segments) segment.hasProfile = current.has(segment.id)
    return {state:'ready', map}
  } catch {
    return {state:'error', message:'Проверьте файл работ продукта и его зарегистрированную версию.'}
  }
}

// A filmstrip can request many images at once. Reuse the console's validated
// graph until the transactional writer replaces it. Always recheck the manifest
// and the actual image bytes before serving an annotation for that version.
function readJobs(workspace, store, productId) {
  const release = workspaceLock(workspace)
  try {
    recoverPending(workspace)
    const stamp = fs.statSync(store.file, {throwIfNoEntry:false})
    if (!stamp) return loadJobs(workspace, {nodes:[]}, productId)
    const graph = stamp.mtimeMs === store.lastGoodMtime ? store.lastGood : store.readUnlocked().graph
    return loadJobs(workspace, graph, productId)
  } finally { release() }
}

function screenImage(workspace, map, {job, screen, version}) {
  const frame = map?.jobs.find(item => item.id === job)?.screens.find(item => item.id === screen)
  if (!frame || version !== frame.sha256) return null
  try {
    const file = packageFile(workspace, frame.file, ['.png','.jpg','.jpeg','.webp'])
    if (fs.statSync(file).size > 20 * 1024 * 1024) return null
    const buffer = fs.readFileSync(file)
    const mime = imageMime(buffer, path.extname(file).toLowerCase())
    return mime && digest(buffer) === version ? {buffer, mime} : null
  } catch { return null }
}
module.exports = {readJobs, loadJobs, screenImage}
