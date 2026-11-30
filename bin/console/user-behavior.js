// Read dated workspace reports. Only the local operator can register a collector;
// a report, URL or workspace configuration cannot supply a command to execute.
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {createHash} = require('node:crypto')
const {execFile} = require('node:child_process')
const {promisify} = require('node:util')
const {packageFile} = require('./product-references')
const run = promisify(execFile)
const base = 'reports/user-behavior'
const id = value => typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9-]*$/.test(value)
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
const day = 86400000
const text = value => typeof value === 'string' && Boolean(value.trim())
function readJson(workspace, file) {
  const real = packageFile(workspace, base + '/' + file)
  if (fs.statSync(real).size > 1024 * 1024) throw Error('Сохранённый разбор слишком большой.')
  return JSON.parse(fs.readFileSync(real, 'utf8'))
}
function readWeek(workspace, key) {
  const week = readJson(workspace, key + '/week.json')
  if (week.end !== key || !date(week.start) || Date.parse(key)-Date.parse(week.start) !== 6*day ||
      !text(week.series) || !week.counts || !Object.values(week.counts).every(n => n === null || Number.isSafeInteger(n) && n >= 0))
    throw Error('Не удалось прочитать числа за выбранную неделю.')
  return week
}
function readSession(workspace, week, question, session) {
  if (!date(week) || !id(question) || !id(session)) return null
  const file = path.join(fs.realpathSync(workspace), '.product-os', 'behavior-sessions', week, question, session+'.json')
  try {
    if (fs.realpathSync(file) !== file) return null
    const stat = fs.statSync(file)
    if (!stat.isFile() || stat.size > 8*1024*1024) return null
    const item = JSON.parse(fs.readFileSync(file,'utf8'))
    return item.id === session && Array.isArray(item.messages) ? item : null
  } catch (error) {
    if (error.code==='ENOENT' || error.code==='ENOTDIR') return null
    throw error
  }
}
function read(workspace, requested) {
  if (requested && !date(requested)) return {state:'missing'}
  const folder = path.join(workspace, base)
  if (!fs.existsSync(path.join(folder,'questions.json'))) return {state:'empty'}
  const questions = readJson(workspace, 'questions.json')
  if (!Array.isArray(questions) || !questions.every(q => id(q.id) && text(q.title) && text(q.scope) &&
      text(q.metric) && id(q.base) && id(q.outcome) && q.steps && Object.hasOwn(q.steps,q.base) &&
      Object.hasOwn(q.steps,q.outcome) && Object.entries(q.steps).every(([key,label])=>id(key)&&text(label))) ||
      new Set(questions.map(q=>q.id)).size!==questions.length) throw Error('Не удалось прочитать вопросы.')
  const weeks = fs.readdirSync(folder, {withFileTypes:true})
    .filter(row=>row.isDirectory() && date(row.name) && fs.existsSync(path.join(folder,row.name,'week.json')))
    .map(row=>row.name).sort().reverse()
  if (!weeks.length || !questions.length) return {state:'empty'}
  const key = requested || weeks[0]
  if (!weeks.includes(key)) return {state:'missing'}
  const current = readWeek(workspace,key)
  const priorKey = new Date(Date.parse(key)-7*day).toISOString().slice(0,10)
  const prior = weeks.includes(priorKey) ? readWeek(workspace,priorKey) : null
  const review = fs.existsSync(path.join(folder,key,'review.json')) ? readJson(workspace,key+'/review.json') : {}
  return {state:'ready', questions, weeks, current, previous:prior?.series===current.series ? prior : null, review}
}

function createBehaviorReader(workspace) {
  let pending, retryAfter = 0, warning = ''
  async function refresh() {
    const config = path.join(os.homedir(),'.config/product-os/behavior-readers.json')
    if (!fs.existsSync(config)) return
    const entry = JSON.parse(fs.readFileSync(config,'utf8'))[fs.realpathSync(workspace)]
    if (!entry) return
    if (!path.isAbsolute(entry.file) || createHash('sha256').update(fs.readFileSync(entry.file)).digest('hex') !== entry.sha256)
      throw Error('Изменился источник данных')
    await run(entry.file, [], {cwd:workspace, timeout:175000, maxBuffer:64*1024})
  }
  return async function get(requested) {
    if (!requested && Date.now()>=retryAfter && !pending) {
      pending = refresh().then(()=>{warning=''},()=>{warning='Не удалось обновить числа. Показаны сохранённые недели.'})
        .finally(()=>{retryAfter=Date.now()+(warning?60000:300000);pending=null})
    }
    if (!requested && pending) await pending
    return {...read(workspace,requested), warning:requested?'':warning}
  }
}
module.exports = {read, readSession, createBehaviorReader}
