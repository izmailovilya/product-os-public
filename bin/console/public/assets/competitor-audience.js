const strings = values => Array.isArray(values) ? values.filter(value => typeof value === 'string' && value.trim()) : []

function storeMetric(metrics, unit) {
  const row = metrics.find(metric => metric?.unit === unit && Number.isSafeInteger(metric.value) &&
    metric.value >= 0 && /^https?:\/\//i.test(metric.url))
  return row ? {value:row.value, source:row.url} : null
}

// A comparison is valid only for the same platform, source and unit.
const storePlatforms = {'Google Play':'Android','Chrome Web Store':'Chrome','Firefox Add-ons':'Firefox','Microsoft Edge Add-ons':'Edge'}
function audienceOf(entry, known) {
  const rows = new Map()
  for (const row of [...known, ...(Array.isArray(entry.audience) ? entry.audience : [])]) {
    if (!row || !Number.isSafeInteger(row.value) || row.value < 0 ||
      !['users','dailyUsers','downloads','activeInstalls'].includes(row.unit) ||
      typeof row.store !== 'string' || !row.store.trim() || !/^https?:\/\//i.test(row.source) ||
      (row.scope !== 'product' && (typeof row.platform !== 'string' || !row.platform.trim()))) continue
    rows.set(JSON.stringify([row.scope, row.platform, row.store, row.unit]), row)
  }
  return [...rows.values()]
}

// Used by the snapshot producer and by readers connected to an older server.
export function projectCompetitorAudience(profile, entry, previous = {}) {
  const metrics = Array.isArray(profile.metrics) ? profile.metrics : []
  const download = previous.download || storeMetric(metrics, 'android_download_floor')
  const chromeUsers = previous.chromeUsers || storeMetric(metrics, 'chrome_users')
  const firefoxDailyUsers = previous.firefoxDailyUsers || storeMetric(metrics, 'firefox_average_daily_users')
  const audience = audienceOf(entry, [
    download && {...download, platform:'Android', store:'Google Play', unit:'downloads', lowerBound:true, product:entry.downloadProduct || download.product},
    chromeUsers && {...chromeUsers, platform:'Chrome', store:'Chrome Web Store', unit:'users'},
    firefoxDailyUsers && {...firefoxDailyUsers, platform:'Firefox', store:'Firefox Add-ons', unit:'dailyUsers'}
  ])
  const distribution = Object.entries(profile.channels || {}).filter(([store,url]) =>
    Object.hasOwn(storePlatforms,store) && typeof url === 'string' && /^https?:\/\//i.test(url))
  const availablePlatforms = [...new Set([...strings(entry.availablePlatforms), ...distribution.map(([store])=>storePlatforms[store]),
    ...audience.filter(row=>row.scope !== 'product').map(row=>row.platform)])]
  return {audience, availablePlatforms, chromeUsers, firefoxDailyUsers,
    download:download ? {...download, product:entry.downloadProduct || download.product || ''} : null}
}

// Older snapshots still carry the original graph and, in some versions, single-store counters.
export async function restoreCompetitorAudience(snapshot, readEntries) {
  const missing = snapshot.galaxy.competitors.filter(item=>!Array.isArray(item.catalog?.audience))
  if (!missing.length) return
  const nodes = new Map((snapshot.graph?.nodes || []).map(node=>[node.id,node]))
  const entries = await readEntries()
  for (const item of missing) {
    const profile = nodes.get(item.id)?.data?.marketProfile || {}
    const entry = entries?.[item.id] || {}
    const previous = item.catalog || {}
    item.catalog = {...previous,
      description:entry.description || previous.description || profile.features || '',
      format:entry.format || previous.format || '', jobs:entry.jobs || previous.jobs || [],
      payment:entry.payment || previous.payment || '', paymentNote:entry.paymentNote || previous.paymentNote || '',
      ...projectCompetitorAudience(profile, entry, previous)}
  }
}
