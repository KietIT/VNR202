import {newRun} from './core.js'

export function organize(bank, chapters) {
  const sections = new Map(), membership = new Map(), parts = [], labels = []
  for (const chapter of chapters) {
    chapter.ids = []
    chapter.parts = []
    for (const section of chapter.sections) {
      sections.set(section.key, section)
      for (const id of section.ids) {
        if (membership.has(id)) throw Error('Duplicate curriculum entry: '+id)
        membership.set(id, {chapter, section})
      }
    }
  }
  if (membership.size !== bank.length) throw Error('Incomplete curriculum')
  for (const q of bank) {
    const {chapter, section} = membership.get(q.id)
    chapter.ids.push(q.id)
    q.section = section
  }
  for (const chapter of chapters) {
    for (let start=0; start<chapter.ids.length; start+=20) {
      chapter.parts.push(parts.length)
      labels.push(chapter.label+' · Phần '+chapter.parts.length)
      parts.push(chapter.ids.slice(start,start+20))
    }
  }
  const byId = new Map(parts.flatMap((ids,index)=>ids.map(id=>[id,index])))
  return {parts, labels, sections, byId}
}

// Legacy runs were indexed by contiguous blocks of twenty in Quizlet order.
// Copy selections by card ID. The last active cursor takes priority if two
// older cursors now belong to the same part.
export function migrateParts(state, layout, all) {
  const before = state.parts, after = {}, cursors = new Map()
  for (const [index,old] of Object.entries(before)) {
    const cursor = old.ids[old.at]
    for (const id of old.ids) {
      const part = layout.byId.get(id)
      if (part === undefined) continue
      if (id !== cursor && !old.marked[id] && old.answers[id] === undefined) continue
      const run = after[part] ||= newRun(layout.parts[part],all)
      if (old.orders[id]) run.orders[id] = old.orders[id]
      if (old.marked[id]) run.marked[id] = true
      if (old.answers[id] !== undefined) run.answers[id] = old.answers[id]
      if (id === cursor && !old.finished && (!cursors.has(part) || Number(index) === state.lastPart)) {
        cursors.set(part,id)
      }
    }
  }
  for (const [key,run] of Object.entries(after)) {
    const cursor = cursors.get(Number(key))
    run.at = cursor ? run.ids.indexOf(cursor) : Math.max(0,run.ids.findIndex(id=>!run.marked[id]))
  }
  const last = before[state.lastPart]
  state.lastPart = last ? layout.byId.get(last.ids[last.at]) ?? 0 : 0
  state.parts = after
  return state
}
