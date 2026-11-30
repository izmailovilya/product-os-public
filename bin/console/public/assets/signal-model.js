// Use a whole sentence from the saved evidence; keep the full text in the detail panel.
const sentences = new Intl.Segmenter('ru', { granularity: 'sentence' })
function excerpt(text) {
  if (!text?.trim()) return ''
  return sentences.segment(text.trim())[Symbol.iterator]().next().value.segment.trim()
}

const dateFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' })
function sessionDate(day) {
  const date = new Date(day + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : day
}

// The map only draws relationships explicitly recorded in a saved review.
export function signalModel(week, loops, runs) {
  const nodes = new Map(),
    edges = []
  const groups = new Map([
    ['sessions', { title: 'Сессии', href: '#behavior' }],
    ...loops.map((loop) => [
      loop.id,
      { title: loop.label, href: '#channel/' + encodeURIComponent(loop.id) },
    ]),
    ['reviews', { title: 'Отзывы пользователей' }],
  ])
  const connect = (from, to) => {
    if (nodes.has(from) && nodes.has(to) && !edges.some((e) => e.from === from && e.to === to))
      edges.push({ from, to })
  }
  for (const run of runs) {
    if (run.kind !== 'reviews' || !run.channelId || !groups.has(run.channelId)) continue
    const channel = groups.get(run.channelId)
    groups.get('reviews').href = channel.href
    groups.delete(run.channelId)
  }
  const end = week.current?.end
  for (const [question, review] of Object.entries(week.review || {})) {
    const set = review.sessionSet
    const prefix = question + '/'
    const add = (id, node) => nodes.set(prefix + id, { ...node, day: end, run: 'week-' + end })
    const sessionId = (id) => prefix + 'session/' + id
    for (const item of set?.items || []) {
      const href =
        '#behavior/' +
        encodeURIComponent(question) +
        '/sessions/' +
        encodeURIComponent(item.id) +
        '?week=' +
        encodeURIComponent(end)
      const notes = (item.marks || []).map((mark) => mark.note).filter(Boolean)
      add('session/' + item.id, {
        group: 'sessions',
        title: item.title,
        caption: sessionDate(item.day),
        preview: notes[0] || item.completion,
        detail: [...new Set([...notes, item.completion, set.scope].filter(Boolean))],
        href,
        action: 'Открыть переписку',
      })
    }
    for (const issue of set?.issues || []) {
      const matches = (set.items || []).filter((item) => item.marks?.some((m) => m.issue === issue.id))
      if (!matches.length) continue
      const notes = matches.flatMap((item) =>
        item.marks.filter((mark) => mark.issue === issue.id && mark.note).map((mark) => mark.note),
      )
      add('observation/' + issue.id, {
        group: 'observations',
        title: issue.title,
        caption: 'Переписок · ' + matches.length,
        preview: notes[0],
        detail: notes,
      })
      for (const item of matches) connect(sessionId(item.id), prefix + 'observation/' + issue.id)
    }
    for (const [i, p] of (review.patterns || []).entries()) {
      const key = 'theme/' + i
      // The weekly archive holds one first task per learner. Some saved
      // patterns are research questions, with no repeated marked episode.
      const repeated = p.sessionIssue && (set?.items || []).filter(item =>
        item.marks?.some(mark => mark.issue === p.sessionIssue)).length >= 2
      add(key, {
        group: repeated ? 'themes' : 'observations',
        title: p.title,
        preview: excerpt(p.evidence),
        detail: [p.evidence].filter(Boolean),
      })
      connect(prefix + 'observation/' + p.sessionIssue, prefix + key)
      if (p.hypothesis) {
        add('hypothesis/' + i, {
          group: 'results',
          title: p.hypothesis,
          caption: 'Гипотеза разбора',
          detail: [p.evidence].filter(Boolean),
          href: '#behavior/' + encodeURIComponent(question) + '?week=' + end,
          action: 'Открыть контекст разбора',
        })
        connect(prefix + key, prefix + 'hypothesis/' + i)
      }
    }
    if (review.nextStep?.title) {
      const step = review.nextStep
      add('decision', {
        group: 'results',
        title: step.title,
        caption: 'Предложенная проверка',
        detail: [step.action, step.decision, step.measure].filter(Boolean),
      })
      if (step.sessionRef) connect(sessionId(step.sessionRef.id), prefix + 'decision')
    }
  }
  for (const run of runs) {
    for (const g of run.groups || [])
      if (!groups.has(g.group))
        groups.set(g.group, {
          title: g.label || (g.group === 'operator' ? 'Персональные опросы' : 'Ответы на вопросы'),
        })
    for (const row of run.records || []) {
      const key = 'record/' + row.group + '/' + row.id
      const captured = run.collectedAt || run.day
      if (!nodes.has(key) || captured > nodes.get(key).captured)
        nodes.set(key, {
          captured,
          group: row.group,
          day: row.day || run.day,
          title: row.title,
          caption: [row.store, row.store && row.rating ? row.rating + ' из 5' : '', sessionDate(row.day || run.day)].filter(Boolean).join(' · '),
          preview: excerpt(row.text),
          detail: [row.text].filter(Boolean),
          run: run.id,
        })
    }
  }
  // A saved conclusion may cite records from several sources or earlier runs.
  // Missing references are never replaced by a similarity match.
  for (const run of runs) {
    for (const finding of run.findings || []) {
      if (!['observations', 'themes', 'results'].includes(finding.group)) continue
      nodes.set('finding/' + run.id + '/' + finding.id, {
        group: finding.group === 'themes' && Array.isArray(finding.profiles) && new Set(finding.profiles).size < 2
          ? 'observations' : finding.group,
        day: run.day,
        title: finding.title,
        caption: finding.label || sessionDate(run.day),
        preview: excerpt(finding.text),
        detail: [finding.text].filter(Boolean),
        run: run.id,
      })
      const hypothesis = finding.atlasHypothesis
      if (hypothesis?.id && hypothesis.title) {
        const key = 'atlas/' + hypothesis.id
        const link = '#overview?' + new URLSearchParams({board:'1', search:hypothesis.title, card:hypothesis.id})
        if (!nodes.has(key)) nodes.set(key, {
          group:'results', title:hypothesis.title, caption:'На доске гипотез Atlas',
          detail:['Наблюдения, относящиеся к этой проверке, перечислены в основаниях.'],
          run:run.id, day:run.day, href:link, action:'Открыть карточку в Atlas',
        })
        connect('finding/' + run.id + '/' + finding.id, key)
      }
    }
  }
  for (const run of runs)
    for (const finding of run.findings || []) {
      for (const input of finding.inputs || []) connect(input, 'finding/' + run.id + '/' + finding.id)
    }
  const evidence = new Set(edges.filter(({from, to}) =>
    groups.has(nodes.get(from).group) && nodes.get(to).group === 'observations').map(edge => edge.from))
  return { nodes, edges, groups, evidence }
}
export function related(model, id, backward) {
  const found = new Set(),
    pending = [id]
  while (pending.length) {
    const key = pending.pop()
    for (const edge of model.edges) {
      const [from, to] = backward ? [edge.to, edge.from] : [edge.from, edge.to]
      if (from === key && !found.has(to)) {
        found.add(to)
        pending.push(to)
      }
    }
  }
  return found
}
