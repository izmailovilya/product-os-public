const fs = require('node:fs')
const path = require('node:path')
const {workspaceLock, recoverPending} = require('../graph/storage')

function fileFor(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,99}$/.test(id)) throw new Error('Неверный ID брифа')
  return `research/briefs/${id}.json`
}

function loadUnlocked(workspace, id) {
  const file = path.join(workspace, fileFor(id))
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
}

function read(workspace, id) {
  const release = workspaceLock(workspace)
  try {
    recoverPending(workspace)
    if (id) return loadUnlocked(workspace, id)
    const dir = path.join(workspace, 'research/briefs')
    if (!fs.existsSync(dir)) return []
    return fs.readdirSync(dir).filter(name => /^[a-z0-9-]+\.json$/.test(name))
      .map(name => loadUnlocked(workspace, name.slice(0, -5)))
  } finally { release() }
}

module.exports = {fileFor, loadUnlocked, read}
