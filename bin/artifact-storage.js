// Local report storage. References always identify the original, uncompressed bytes.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const zlib = require('node:zlib')

const INDEX = 'reports/artifact-storage/index.json'
const MAX_BYTES = 1024 * 1024 * 1024
const MAX_NEW_REPORT_BYTES = 32 * 1024 * 1024
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const serialize = (value, style = 'compact') => Buffer.from(JSON.stringify(value, null, style.startsWith('pretty') ? 2 : undefined) + (style.endsWith('newline') ? '\n' : ''))

function safePath(workspace, relative, existing = false) {
  if (typeof relative !== 'string' || !relative || path.isAbsolute(relative) || relative.includes('\\') || relative.includes('\0') || relative.split('/').some(p => !p || p === '.' || p === '..')) throw Error('unsafe artifact path')
  const root = fs.realpathSync(workspace), file = path.join(root, relative)
  let ancestor = file
  while (!fs.existsSync(ancestor)) {
    if (fs.lstatSync(path.dirname(ancestor), { throwIfNoEntry: false })?.isSymbolicLink()) fs.realpathSync(path.dirname(ancestor))
    ancestor = path.dirname(ancestor)
  }
  const real = fs.realpathSync(ancestor)
  if (real !== root && !real.startsWith(root + path.sep)) throw Error('artifact escaped workspace')
  if (existing && !fs.existsSync(file)) throw Object.assign(Error('artifact not found'), { code: 'ENOENT' })
  return file
}

function index(workspace) {
  const file = safePath(workspace, INDEX)
  if (!fs.existsSync(file)) return { schemaVersion: 1, artifacts: {} }
  const value = JSON.parse(fs.readFileSync(file))
  if (value.schemaVersion !== 1 || !isRecord(value.artifacts)) throw Error('invalid artifact storage index')
  return value
}

function atomic(file, bytes, exclusive = false) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.${crypto.randomBytes(5).toString('hex')}.tmp`
  try {
    fs.writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600 })
    if (exclusive) fs.linkSync(temporary, file)
    else fs.renameSync(temporary, file)
  } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary) }
}

// Pool only values in explicitly named state snapshots. All original values remain
// available; successful observations, failures and scope are never sampled away.
function poolSnapshots(report) {
  const objects = Object.create(null)
  let references = 0
  const states = new Set(['before', 'after', 'BEFORE', 'AFTER', 'contextBefore', 'contextAfter'])
  function visit(value) {
    if (Array.isArray(value)) return value.map(visit)
    if (!isRecord(value)) return value
    return Object.fromEntries(Object.entries(value).map(([key, child]) => {
      if (!states.has(key) || !isRecord(child)) return [key, visit(child)]
      return [key, Object.fromEntries(Object.entries(child).map(([name, item]) => {
        if (!item || typeof item !== 'object') return [name, item]
        const hash = sha(serialize(item))
        if (!Object.hasOwn(objects, hash)) objects[hash] = item
        references++
        return [name, { objectSha256: hash }]
      }))]
    }))
  }
  return { format: 'product-os/snapshot-pool-v1', objects, report: visit(report), references }
}

function hydrate(bundle, maxBytes = MAX_BYTES) {
  if (bundle?.format !== 'product-os/snapshot-pool-v1' || !isRecord(bundle.objects)) throw Error('invalid snapshot pool')
  const verified = new Map(), states = new Set(['before', 'after', 'BEFORE', 'AFTER', 'contextBefore', 'contextAfter'])
  let expandedBytes = 0
  function visit(value) {
    if (Array.isArray(value)) return value.map(visit)
    if (!isRecord(value)) return value
    return Object.fromEntries(Object.entries(value).map(([key, child]) => {
      if (!states.has(key) || !isRecord(child)) return [key, visit(child)]
      return [key, Object.fromEntries(Object.entries(child).map(([name, ref]) => {
        if (!ref || typeof ref !== 'object') return [name, ref]
        if (!isRecord(ref) || Object.keys(ref).length !== 1 || !/^[a-f0-9]{64}$/.test(ref.objectSha256) || !Object.hasOwn(bundle.objects, ref.objectSha256)) throw Error('missing snapshot object')
        if (!verified.has(ref.objectSha256)) {
          const bytes = serialize(bundle.objects[ref.objectSha256])
          if (sha(bytes) !== ref.objectSha256) throw Error('snapshot object hash drift')
          verified.set(ref.objectSha256, bytes)
        }
        const bytes = verified.get(ref.objectSha256)
        expandedBytes += bytes.length
        if (expandedBytes > maxBytes) throw Error('snapshot reconstruction exceeds declared size')
        // Independent snapshots must not share writable object identities.
        return [name, JSON.parse(bytes)]
      }))]
    }))
  }
  return visit(bundle.report)
}

function decode(workspace, relative, entry) {
  if (!entry || entry.encoding !== 'gzip' || entry.storedPath !== `${relative}.gz` || !/^[a-f0-9]{64}$/.test(entry.sha256) || !/^[a-f0-9]{64}$/.test(entry.storedSha256)) throw Error('invalid archived artifact entry')
  for (const key of ['logicalBytes', 'representationBytes', 'storedBytes']) if (!Number.isSafeInteger(entry[key]) || entry[key] < 1 || entry[key] > MAX_BYTES) throw Error('invalid archived artifact size')
  const stored = fs.readFileSync(safePath(workspace, entry.storedPath, true))
  if (stored.length !== entry.storedBytes || sha(stored) !== entry.storedSha256) throw Error('compressed artifact hash drift')
  const raw = zlib.gunzipSync(stored, { maxOutputLength: entry.representationBytes })
  if (raw.length !== entry.representationBytes) throw Error('archived artifact size drift')
  let bytes = raw
  if (entry.representation === 'snapshot-pool-v1') {
    if (!['compact', 'compact-newline', 'pretty', 'pretty-newline'].includes(entry.serialization)) throw Error('invalid archived JSON serialization')
    bytes = serialize(hydrate(JSON.parse(raw), entry.logicalBytes), entry.serialization)
  } else if (entry.representation !== 'original-bytes') throw Error('unknown artifact representation')
  if (bytes.length !== entry.logicalBytes || sha(bytes) !== entry.sha256) throw Error('artifact original hash drift')
  return bytes
}

function read(workspace, relative) {
  let bytes
  try { bytes = fs.readFileSync(safePath(workspace, relative, true)) }
  catch (error) {
    if (error.code !== 'ENOENT') throw error
    const entries = index(workspace).artifacts
    if (!Object.hasOwn(entries, relative)) throw error
    bytes = decode(workspace, relative, entries[relative])
  }
  return { bytes, sha256: sha(bytes), json: () => JSON.parse(bytes) }
}

function archivedInfo(workspace, relative) {
  safePath(workspace, relative)
  const entries = index(workspace).artifacts
  return Object.hasOwn(entries, relative) ? entries[relative] : null
}

function withLock(workspace, action) {
  const file = safePath(workspace, INDEX + '.lock')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const fd = fs.openSync(file, 'wx', 0o600)
  try { return action() } finally { fs.closeSync(fd); fs.unlinkSync(file) }
}

function storeArchive(workspace, relative, raw, stat, entries, pool, beforePublish = () => {}) {
  const report = JSON.parse(raw) // Refuse malformed JSON without altering it.
  let representation = 'original-bytes', representationBytes = raw, serialization
  let stored = zlib.gzipSync(raw, { level: 6 })
  if (pool) {
    const bundle = poolSnapshots(report)
    if (bundle.references) {
      serialization = ['compact', 'compact-newline', 'pretty', 'pretty-newline'].find(style => serialize(report, style).equals(raw))
      if (serialization) {
        const candidate = serialize(bundle), compressed = zlib.gzipSync(candidate, { level: 6 })
        if (compressed.length < stored.length) { representation = 'snapshot-pool-v1'; representationBytes = candidate; stored = compressed }
      }
    }
  }

  const summary = { kind: 'storage-summary-not-acceptance' }
  if (isRecord(report)) {
    if (typeof report.passed === 'boolean') summary.reportedPassed = report.passed
    if (typeof report.scope === 'string') summary.reportedScope = report.scope.slice(0, 4000)
    for (const key of ['actions', 'rows', 'errors', 'images']) if (Array.isArray(report[key])) summary[key + 'Count'] = report[key].length
  }
  const entry = { encoding: 'gzip', representation, ...(representation === 'snapshot-pool-v1' ? { serialization } : {}), storedPath: relative + '.gz', sha256: sha(raw), storedSha256: sha(stored), logicalBytes: raw.length, representationBytes: representationBytes.length, storedBytes: stored.length, mode: stat.mode & 0o777, originalMtimeMs: stat.mtimeMs, archivedAt: new Date().toISOString(), summary }
  const target = safePath(workspace, entry.storedPath)
  if (fs.existsSync(target) && sha(fs.readFileSync(target)) !== entry.storedSha256) throw Error('archive target already exists with different bytes')
  if (!fs.existsSync(target)) atomic(target, stored)
  // Verify exact bytes before admitting the archive into the index.
  if (!decode(workspace, relative, entry).equals(raw)) throw Error('archive roundtrip failed')
  beforePublish()
  Object.defineProperty(entries.artifacts, relative, { value: entry, enumerable: true, writable: true, configurable: true })
  atomic(safePath(workspace, INDEX), serialize(entries, 'pretty-newline'))
  return { path: relative, ...entry }
}

function archive(workspace, relative, { pool = false } = {}) {
  if (!relative.startsWith('reports/') || relative.startsWith('reports/artifact-storage/') || !relative.endsWith('.json')) throw Error('archive only report JSON; originals and storage metadata are excluded')
  return withLock(workspace, () => {
    const entries = index(workspace), file = safePath(workspace, relative)
    if (!fs.existsSync(file)) {
      const entry = Object.hasOwn(entries.artifacts, relative) && entries.artifacts[relative]
      decode(workspace, relative, entry)
      return { path: relative, ...entry, alreadyArchived: true }
    }
    if (fs.lstatSync(file).isSymbolicLink() || fs.statSync(file).nlink !== 1) throw Error('refuse symlink or hardlinked report')
    const raw = fs.readFileSync(file), originalSha = sha(raw), stat = fs.statSync(file)
    if (raw.length > MAX_BYTES || !raw.length) throw Error('report size outside archive bounds')
    const entry = storeArchive(workspace, relative, raw, stat, entries, pool, () => {
      const current = fs.lstatSync(file)
      if (current.isSymbolicLink() || current.ino !== stat.ino || current.dev !== stat.dev || current.mtimeMs !== stat.mtimeMs || sha(fs.readFileSync(file)) !== originalSha) throw Error('report changed during archival')
    })
    fs.unlinkSync(file)
    return entry
  })
}

function restore(workspace, relative) {
  return withLock(workspace, () => {
    const entries = index(workspace), entry = Object.hasOwn(entries.artifacts, relative) && entries.artifacts[relative]
    if (!entry) throw Error('artifact is not archived')
    const bytes = decode(workspace, relative, entry), file = safePath(workspace, relative)
    if (fs.existsSync(file)) {
      if (sha(fs.readFileSync(file)) !== entry.sha256) throw Error('refuse to overwrite a changed original')
    } else {
      atomic(file, bytes, true)
      fs.chmodSync(file, entry.mode ?? 0o600)
      if (Number.isFinite(entry.originalMtimeMs)) fs.utimesSync(file, new Date(), new Date(entry.originalMtimeMs))
    }
    // Keep the compressed backup and index: future archival can re-verify it.
    return { path: relative, sha256: entry.sha256, restored: true, bytes: bytes.length }
  })
}

function write(workspace, relative, report, { compress = true, pool = true } = {}) {
  if (!relative.startsWith('reports/') || relative.startsWith('reports/artifact-storage/') || !relative.endsWith('.json')) throw Error('report output must be reports/*.json outside storage metadata')
  const raw = serialize(report)
  if (raw.length > MAX_NEW_REPORT_BYTES) throw Error('report exceeds 32 MiB logical limit; split observations into pinned bundles and shared inputs')
  return withLock(workspace, () => {
    const file = safePath(workspace, relative), entries = index(workspace)
    if (fs.existsSync(file) || fs.existsSync(file + '.gz') || Object.hasOwn(entries.artifacts, relative) || Object.hasOwn(entries.retired || {}, relative)) throw Error('report already exists; use a new run path')
    if (!compress) {
      atomic(file, raw, true)
      return { path: relative, sha256: sha(raw) }
    }
    // Never create a full uncompressed report on disk, even as an intermediate.
    return storeArchive(workspace, relative, raw, { mode: 0o600, mtimeMs: Date.now() }, entries, pool)
  })
}

// Explicit closure only. A small tombstone makes retries safe after interruption;
// it contains hashes/metadata, never the discarded diagnostic content.
function discard(workspace, relative, expectedSha256, { dryRun = false } = {}) {
  if (!relative.startsWith('reports/product-design/') || !relative.endsWith('.json')) throw Error('discard only design report JSON')
  return withLock(workspace, () => {
    const entries = index(workspace), file = safePath(workspace, relative)
    const active = Object.hasOwn(entries.artifacts, relative) ? entries.artifacts[relative] : null
    const retired = Object.hasOwn(entries.retired || {}, relative) ? entries.retired[relative] : null
    const entry = active || retired?.archive
    if (entry && entry.sha256 !== expectedSha256 || retired && retired.sha256 !== expectedSha256) throw Error('discard hash drift')
    const rawExists = fs.existsSync(file), gzExists = fs.existsSync(safePath(workspace, relative + '.gz'))
    if (rawExists) {
      if (fs.lstatSync(file).isSymbolicLink() || sha(fs.readFileSync(file)) !== expectedSha256) throw Error('discard source changed')
    }
    if (gzExists) {
      if (!entry || fs.lstatSync(file + '.gz').isSymbolicLink()) throw Error('unregistered or linked discard archive')
      decode(workspace, relative, entry)
    }
    if (!rawExists && !gzExists && !retired) throw Error('discard artifact missing')
    if (dryRun) return { path: relative, sha256: expectedSha256, verifiedForDiscard: true }
    if (!entries.retired) entries.retired = {}
    Object.defineProperty(entries.retired, relative, { value: { sha256: expectedSha256, ...(entry ? { archive: entry } : {}), discardedAt: retired?.discardedAt || new Date().toISOString() }, enumerable: true, writable: true, configurable: true })
    delete entries.artifacts[relative]
    atomic(safePath(workspace, INDEX), serialize(entries, 'pretty-newline'))
    if (rawExists) fs.unlinkSync(file)
    if (gzExists) fs.unlinkSync(file + '.gz')
    delete entries.retired[relative].archive
    atomic(safePath(workspace, INDEX), serialize(entries, 'pretty-newline'))
    return { path: relative, sha256: expectedSha256, discarded: true }
  })
}

function main(args) {
  const [command, workspace = '.', ...rest] = args
  if (command === 'checkpoint') return require('./artifact-budget').main(workspace, rest[0])
  if (command === 'close') return require('./artifact-cleanup').main(workspace, rest[0])
  if (command === 'read') { const value = read(workspace, rest[0]); process.stdout.write(value.bytes); return { sha256: value.sha256 } }
  if (command === 'list') { const value = index(workspace); console.log(JSON.stringify(value, null, 2)); return value }
  if (!['archive', 'restore', 'verify', 'write'].includes(command)) throw Error('artifacts archive|restore|verify <workspace> <reports/file.json> [--pool]; artifacts write <workspace> <reports/output.json> <input.json|->; artifacts read <workspace> <reports/file.json>; artifacts checkpoint <workspace> <manifest.json>; artifacts close <workspace> <closure-manifest.json>; artifacts list <workspace>')
  const [relative, input] = rest
  if (!relative) throw Error('missing report path')
  const result = command === 'archive' ? archive(workspace, relative, { pool: rest.includes('--pool') })
    : command === 'restore' ? restore(workspace, relative)
      : command === 'write' ? write(workspace, relative, JSON.parse(fs.readFileSync(input === '-' ? 0 : input)))
        : (() => { const value = read(workspace, relative); return { path: relative, sha256: value.sha256, bytes: value.bytes.length, verified: true, validation: 'artifact-integrity-only' } })()
  console.log(JSON.stringify(result, null, 2))
  return result
}

module.exports = { archive, restore, read, write, discard, archivedInfo, poolSnapshots, hydrate, main }
if (require.main === module) { try { main(process.argv.slice(2)) } catch (error) { console.error(error.message); process.exitCode = 1 } }
