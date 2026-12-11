export const letter = index => String.fromCharCode(65 + index)
export const fold = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ','d')
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))

export function shuffle(values) {
  const list = [...values]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

export function orderFor(q, mix) {
  const ids = q.options.map(o => o.id)
  const refers = q.options.some(o => /tất cả.{0,35}trên|(?:phương án|câu|đáp án|nhận định).{0,20}(?:đều đúng|ở trên)|\b[A-E]\s*(?:và|hoặc|,|\+)\s*[A-E]\b/i.test(o.text))
  if (!mix || refers || q.review || ids.length < 2) return ids
  const order = shuffle(ids)
  if (order.every((id,i) => id === ids[i])) order.push(order.shift())
  return order
}

export function correct(q, answer) {
  if (q.type === 'short') return typeof answer === 'string' && fold(answer.trim()) === fold(q.correct[0].trim())
  return Array.isArray(answer) && answer.length === q.correct.length && q.correct.every(id => answer.includes(id))
}

// Map matches back onto the original characters before adding markup.
export function rich(field, query = '', prompt = false) {
  const chars = Array.from(field.text)
  const flags = chars.map(() => new Set())
  function flag(start, end, style) {
    for (let i = start; i < end && i < flags.length; i++) flags[i].add(style)
  }
  for (const [start,end,styles] of field.marks || []) for (const s of styles) flag(start,end,s)
  const groups = Array.from(new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(field.text))
  const map = []
  let normalized = '', offset = 0
  for (const {segment} of groups) {
    const size = Array.from(segment).length, piece = fold(segment)
    normalized += piece
    for (let j=0;j<piece.length;j++) map.push([offset,offset+size])
    offset += size
  }
  function markMatches(needle, style) {
    if (!needle) return
    for (let pos = normalized.indexOf(needle); pos >= 0; pos = normalized.indexOf(needle,pos+needle.length)) {
      flag(map[pos][0], map[pos+needle.length-1][1], style)
    }
  }
  if (prompt) {
    for (const match of field.text.matchAll(/không đúng/giu)) {
      const start = Array.from(field.text.slice(0,match.index)).length
      flag(start,start+Array.from(match[0]).length,'negative')
    }
  }
  markMatches(fold(query.trim()), 'hit')
  let html = ''
  for (let start=0;start<chars.length;) {
    const style = [...flags[start]].join(' ')
    let end = start + 1
    while (end < chars.length && [...flags[end]].join(' ') === style) end++
    const value = escape(chars.slice(start,end).join(''))
    html += style ? '<span class="'+style+'">'+value+'</span>' : value
    start = end
  }
  return html
}

export function newRun(ids, all, mix = false) {
  return {id:crypto.randomUUID(), ids, at:0, answers:{}, marked:{},
    orders:Object.fromEntries(ids.map(id => [id,orderFor(all.get(id),mix)]))}
}

export function readState() {
  const defaults = {parts:{},seen:{},wrong:{},history:[],notes:[],noteId:'',notesOpen:true,lastPart:0}
  const saved = localStorage.getItem('VNR202.v1')
  return {...defaults,...(saved ? JSON.parse(saved) : {})}
}
