const { communicationProjection } = require('./communications')
const {moveFor, moveKeysFor} = require('./model')
const {PUBLIC_SKILLS} = require('../edition')
const { buildGalaxyProjection } = require('./galaxy-model')

function overviewSnapshot({workspace, graph, graphStatus, productName, capabilities, scope, publicEdition, humanWork = {}}) {
  const offers = communicationProjection(graph, scope)
  const primary = graph.nodes.find(node => node.id === offers.scope) ||
    graph.nodes.find(node => node.type === 'product') || graph.nodes[0] ||
    { id: 'workspace-product', type: 'product', label: productName, status: 'hypothesis', source: 'PRODUCT.md' }
  // Product nodes carry evidence ledgers. Job and evidence nodes resolve the
  // overview's linked work and citations through the regular galaxy projection.
  const nodes = graph.nodes.filter(node => ['product','evidence','job','assumption'].includes(node.type) || node.id === primary.id)
  if (!nodes.length) nodes.push(primary)
  const ids = new Set(nodes.map(node => node.id))
  const edges = graph.edges.filter(edge => ids.has(edge.from) && ids.has(edge.to))
  const galaxy = buildGalaxyProjection({nodes, edges, productId: primary.id})
  const {id, label, displayLabel, status, summary, description, jobs, businessGoal, constraints, positioning, fundamentalRisks, stage} = galaxy.product
  const riskWork = {}
  for (const risk of fundamentalRisks) {
    const node = nodes.find(row => row.id === risk.id)
    risk.moves = moveKeysFor(node).map(key => moveFor(key,node,workspace))
      .filter(move => !publicEdition || PUBLIC_SKILLS.includes(move.skill))
      .map(({title,reason,output})=>({title,reason,output}))
    if (humanWork[risk.id]) riskWork[risk.id]=humanWork[risk.id]
  }
  galaxy.product = {id, label, displayLabel, status, summary, description, jobs, businessGoal, constraints, positioning, fundamentalRisks, stage}
  const products = offers.products.filter(node => node.id === id || node.parentId === id)
    .map(({id, label, parentId, data = {}}) => ({
      id, label, parentId, data: { pricing: data.pricing, pricingEvidenceStatus: data.pricingEvidenceStatus,
        capabilities: data.capabilities, market: data.market },
    }))
  return {
    snapshotView: 'product', generatedAt: Date.now(), workspace, graphStatus, productName, capabilities, galaxy,
    graph: { nodes: [{id, label, type: primary.type}], edges: [], productId: id, empty: false },
    communications: { products, nodes: products, edges: [] }, badges: {}, humanWork: riskWork,
  }
}

module.exports = {overviewSnapshot}
