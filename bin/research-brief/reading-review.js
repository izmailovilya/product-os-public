const path = require('node:path')
const { safeSourcePath } = require('../console/source-path')
const { localSourceLocator } = require('../source-locator')

const nonempty = value => typeof value === 'string' && Boolean(value.trim())
// Reuse the source reader boundary; never follow a file named in artifact.data.
function reviewDocument(workspace, source) {
  if (typeof source !== 'string' || !/^(reports|sources)\//.test(source)) return null
  const file = safeSourcePath(workspace, source)
  if (!file) return null
  const canonical = path.relative(require('node:fs').realpathSync(workspace), file).split(path.sep).join('/')
  return /^(reports|sources)\//.test(canonical) ? file : null
}
function reviewShapeIssue(node) {
  const d = node.data
  if (!nonempty(d?.productId) || !nonempty(d.reviewedRunId) || !nonempty(d.reviewedResultHash)) return 'Разбору нужны productId, reviewedRunId и reviewedResultHash'
  if (!Array.isArray(d.findings) || !d.findings.length || d.findings.some(f => !nonempty(f?.claimId) || !nonempty(f.text) || (f.sourceRefs !== undefined && (!Array.isArray(f.sourceRefs) || f.sourceRefs.some(ref => !nonempty(ref)))))) return 'Разбору нужны findings с claimId, text и необязательным списком sourceRefs'
  return null
}
function readingReviewIssue(workspace, node) {
  return reviewShapeIssue(node) || (!reviewDocument(workspace, node.source) ? 'Разбору нужен существующий документ-основание внутри reports/ или sources/' : null)
}

// Transient reading projection only. Stored briefs/results and claim statuses stay immutable.
function projectBriefReading(workspace, brief, graph) {
  const projected = structuredClone(brief)
  const reviews = (graph?.nodes || []).filter(n => n.type === 'artifact' && n.status !== 'dropped' && n.data?.kind === 'research-reading-review' && n.data.productId === brief.frame?.productId && !reviewShapeIssue(n))
  for (const run of projected.runs || []) for (const item of run.items || []) {
    if (!nonempty(item.result?.runId) || !nonempty(item.rawResultHash)) continue
    const claimIds = new Set((item.result.evidenceLedger?.claims || []).map(c => c.id))
    for (const node of reviews) {
      const d = node.data
      if (d.reviewedRunId !== item.result.runId || d.reviewedResultHash !== item.rawResultHash) continue
      const findings = d.findings.filter(f => claimIds.has(f.claimId))
      if (!findings.length) continue
      if (!reviewDocument(workspace, node.source)) {
        ;(item.readingReviewIssues ||= []).push({ artifactId: node.id, source: node.source, message: 'Сохранённый разбор недоступен. Уточнение не применено; ниже показана первоначальная проверка.' })
        continue
      }
      for (const finding of findings) (item.readingReviews ||= []).push({
        artifactId: node.id, source: node.source, claimId: finding.claimId, text: finding.text,
        sourceRefs: (finding.sourceRefs || []).map(source => ({ source, available: /^https?:\/\//i.test(source) || Boolean(safeSourcePath(workspace, localSourceLocator(source))) })),
      })
    }
  }
  return projected
}
module.exports = { readingReviewIssue, projectBriefReading }
