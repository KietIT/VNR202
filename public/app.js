import {letter, fold, escape as esc, shuffle, correct, rich, readState, newRun} from './core.js'
import {icon} from './icons.js'
import {drawCover} from './cover.js'

const $ = s => document.querySelector(s)
const main = $('#main')
const size = 20
const tabs = [
  ['home','home','Tổng quan'],['parts','layers','Ôn theo phần'],['exam','exam','Luyện đề'],
  ['search','search','Tìm kiếm'],['history','history','Lịch sử']
]
let bank, all, parts, state, filter = 'all', query = '', searchLimit = 20
let missingStorage = false
const pad = n => String(n).padStart(2,'0')
const partOf = q => Math.floor(q.index / size)
const done = ids => ids.filter(id => state.seen[id]).length
const misses = ids => ids.filter(id => state.wrong[id])
const symbol = (count,total) => count === total ? '✓' : count ? '◐' : '○'
const href = route => '#'+route
const navigate = route => { if(location.hash === href(route)) render(); else location.hash = route }
const route = () => location.hash.slice(1).split('/')
function save() {
  try {localStorage.setItem('VNR202.v1',JSON.stringify(state))}
  catch {if (!missingStorage) alert('Trình duyệt chưa lưu được dữ liệu. Hãy kiểm tra dung lượng hoặc quyền lưu trữ.'); missingStorage=true}
}
const link = (url,label,style='button') => '<a href="#'+url+'" class="'+style+'">'+label+'</a>'
const btn = (action,label,attrs='') => '<button type="button" data-action="'+action+'" '+attrs+'>'+label+'</button>'
const title = (text,side='') => '<div class="heading"><h1>'+text+'</h1>'+side+'</div>'
const noteToggle = () => btn('notes',icon('note')+(state.notesOpen?'Ẩn ghi chú':'Mở ghi chú'))
function notes() {
  if (!state.notesOpen) return ''
  const n = state.notes.find(n => n.id === state.noteId)
  return '<aside class="notes panel"><div class="section-title"><h2>'+icon('note')+' Sổ ghi chú</h2>'+btn('add-note','+','aria-label="Thêm ghi chú"')+'</div>'+
    (n ? '<label>Chọn ghi chú<select id="note-list">'+state.notes.map((v,i)=>'<option value="'+v.id+'" '+(v.id===n.id?'selected':'')+'>'+esc(v.title || 'Ghi chú '+(i+1))+'</option>').join('')+'</select></label><label>Tiêu đề<input id="note-title" maxlength="160" value="'+esc(n.title)+'"></label><label>Nội dung<textarea id="note-body" placeholder="Viết ghi chú ở đây…">'+esc(n.body)+'</textarea></label>'+btn('delete-note','Xóa ghi chú','class="quiet"') :
    '<p>Ghi lại mốc thời gian hoặc nội dung cần nhớ khi học.</p>'+btn('add-note','Tạo ghi chú'))+'</aside>'
}
function workspace(content) {
  return '<div class="workspace '+(state.notesOpen?'with-notes':'')+'"><section>'+content+'</section>'+notes()+'</div>'
}

function catalog(compact=false) {
  const filters=[['all','Tất cả'],['active','Đang ôn'],['complete','Đã ôn hết']]
  const visible = parts.map((ids,i)=>({ids,i,count:done(ids)})).filter(({ids,count})=>filter==='all'||(filter==='active'?count>0&&count<ids.length:count===ids.length))
  return '<div class="section-title"><h2>'+icon('layers')+' Danh mục ôn tập</h2><span>'+parts.length+' phần</span></div><div class="filters">'+filters.map(([id,name])=>btn('filter',name,'data-value="'+id+'" aria-pressed="'+(filter===id)+'"')).join('')+'</div><div class="catalog">'+
    visible.slice(0,compact ? 6 : undefined).map(({ids,i,count})=>'<a class="part-card" href="#study/'+i+'"><span class="part-num">'+pad(i+1)+'</span><div><b>Phần '+(i+1)+'</b><small>Câu '+(i*size+1)+'–'+(i*size+ids.length)+'</small></div><span class="part-end" title="'+count+'/'+ids.length+' câu đã ôn">'+symbol(count,ids.length)+'</span></a>').join('')+
    (visible.length?'':'<p>Chưa có phần nào trong mục này.</p>')+'</div>'+
    (compact && visible.length>6?link('parts','Xem đủ '+parts.length+' phần '+icon('arrow'),'more'):'')
}
function progressCard() {
  const count=done(bank.map(q=>q.id)), percent=Math.round(count*100/bank.length)
  return '<aside class="progress panel"><h2>'+icon('chart')+' Tiến độ của bạn</h2><div class="metric"><strong>'+percent+'<em>%</em></strong><span>đã ôn</span></div><progress value="'+count+'" max="'+bank.length+'"></progress><div class="stat"><span>Câu đã ôn</span><b>'+count+' / '+bank.length+'</b></div><div class="stat"><span>Phần đã hoàn thành</span><b>'+parts.filter(ids=>done(ids)===ids.length).length+' / '+parts.length+'</b></div><a class="stat wrong-link" href="#mistakes"><span>'+icon('flag')+' Câu từng sai</span><b>'+misses(bank.map(q=>q.id)).length+' ›</b></a></aside>'
}
function home() {
  const resumePart=[state.lastPart,...Object.keys(state.parts)].find(i=>state.parts[i]&&!state.parts[i].finished)
  return '<div class="hero"><div class="hero-copy"><div class="course-code"><i></i> Học phần VNR202</div><h1>Lịch sử Đảng<br>Cộng Sản Việt Nam</h1><p>'+icon('layers')+bank.length+' câu hỏi <span>·</span> '+parts.length+' phần ôn tập</p><div class="actions">'+
    link(resumePart!==undefined?'study/'+resumePart:'parts',(resumePart!==undefined?'Tiếp tục':'Ôn theo phần')+' '+icon('arrow'),'button cream')+
    link('exam',icon('exam')+' Luyện đề','button ghost')+'</div></div><figure class="postcard"><canvas id="tower" aria-label="Minh họa Cột cờ Hà Nội" role="img"></canvas><figcaption>Cột cờ Hà Nội</figcaption></figure></div>'+
    (state.exam?'<div class="resume">'+icon('clock')+' Bạn có một đề đang làm. '+link('take','Tiếp tục luyện đề','more')+'</div>':'')+
    (state.retry && !state.retry.finished?'<div class="resume">'+icon('flag')+link('retry','Tiếp tục ôn câu sai','more')+'</div>':'')+
    '<div class="dashboard"><section>'+catalog(true)+'</section>'+progressCard()+'</div>'
}
function jump(index) {
  return '<div class="jump">'+btn('part-prev',icon('left'),'aria-label="Phần trước" '+(!index?'disabled':''))+
    '<select aria-label="Chọn nhanh phần" id="part-jump">'+parts.map((ids,i)=>'<option value="'+i+'" '+(i===index?'selected':'')+'>'+symbol(done(ids),ids.length)+' Phần '+(i+1)+' ('+done(ids)+'/'+ids.length+')</option>').join('')+'</select>'+
    btn('part-next',icon('right'),'aria-label="Phần sau" '+(index===parts.length-1?'disabled':''))+'</div>'
}
function createRun(ids,mix=false){ return newRun(ids,all,mix) }
function active() {
  const [page,id] = route()
  if (page === 'study') return state.parts[Number(id)]
  if (page === 'take') return state.exam
  if (page === 'retry') return state.retry
}
function getImages(q,side) {
  return (q.images?.[side] || []).map(url=>{
    const local = url === 'https://o.quizlet.com/dMIlUhM1Qj5a919HzB0IPA_m.jpg' ? 'data/card-1.jpg' : url
    return '<a href="'+esc(local)+'" target="_blank" rel="noopener"><img class="source-image" loading="lazy" src="'+esc(local)+'" alt="Ảnh đi kèm thẻ '+(q.index+1)+'"></a>'
  }).join('')
}
function answerText(q,run,answer) {
  if (!answer || !answer.length) return 'Bỏ trống'
  if (q.type==='short') return esc(answer)
  return run.orders[q.id].filter(id=>answer.includes(id)).map(id=>letter(run.orders[q.id].indexOf(id))+'. '+esc(q.options.find(o=>o.id===id).text)).join('<br>')
}
function explanation(q, key='') {
  return (q.review?'<p class="review-note">Cần đối chiếu · '+esc(q.review)+'</p>':'')+
    (q.explanation.text?'<div class="explanation"><b>Ghi chú từ Quizlet</b><div class="original">'+rich(q.explanation,key)+'</div></div>':'')+getImages(q,'definition')
}
function feedback(q,run) {
  const a = run.answers[q.id], ok=correct(q,a)
  return '<div class="feedback '+(ok?'good':'bad')+'"><b>'+(ok?'Trả lời đúng':a?.length?'Chưa chính xác':'Câu bỏ trống')+'</b><div>Bạn chọn · '+answerText(q,run,a)+'</div><div>Đáp án nguồn · '+answerText(q,run,q.type==='short'?q.correct[0]:q.correct)+'</div></div>'+explanation(q)
}
function question(run,mode,index) {
  const q = all.get(run.ids[run.at]), a=run.answers[q.id], locked=mode!=='take'&&run.marked[q.id]
  const option = id=>{
    const o=q.options.find(o=>o.id===id), selected=Array.isArray(a)&&a.includes(id)
    const cls=locked && q.correct.includes(id)?'right-answer':locked && selected?'wrong-answer':selected?'selected':''
    return btn('pick','<span class="option-key">'+letter(run.orders[q.id].indexOf(id))+'</span><span class="original">'+rich(o)+'</span>','class="option '+cls+'" data-id="'+id+'" aria-pressed="'+selected+'" '+(locked?'disabled':''))
  }
  const input=q.type==='short'?'<label>Câu trả lời<input id="short" value="'+esc(a||'')+'" '+(locked?'disabled':'')+'></label>'+(mode!=='take'&&!locked?btn('short-submit','Gửi câu trả lời'):''):
    '<div class="options">'+run.orders[q.id].map(option).join('')+'</div>'
  return title(mode==='study'?'Ôn theo phần':mode==='retry'?'Ôn lại câu sai':'Đề luyện tập',noteToggle())+
    workspace((mode==='study'?jump(index):'')+'<article class="question panel"><div class="overline"><span>'+(mode==='study'?'Phần '+(index+1):mode==='retry'?'Ôn lại':'Luyện đề')+' · Câu '+(run.at+1)+' / '+run.ids.length+'</span>'+(mode==='take'?'<strong id="clock"></strong>':'')+'</div>'+
    '<h2 class="original">'+rich(q.prompt,'',true)+'</h2>'+getImages(q,'word')+
    (q.type==='multi'?'<p>Chọn '+q.correct.length+' phương án.</p>':'')+input+(locked?feedback(q,run):'')+
    '<div class="question-nav">'+btn('back',icon('left')+' Câu trước',run.at?'':'disabled')+(run.at<run.ids.length-1?btn('next','Câu sau '+icon('right')):'')+
    (mode==='take'||run.at===run.ids.length-1?btn('finish',mode==='take'?'Nộp bài':'Xem kết quả','class="primary"'):'')+'</div></article>'+
    (mode==='take'?'<div class="panel palette"><h3>Danh sách câu</h3>'+run.ids.map((id,i)=>btn('goto',String(i+1),'data-index="'+i+'" aria-label="Đi tới câu '+(i+1)+'" class="'+(i===run.at?'current ': '')+(run.answers[id]?.length?'filled':'')+'"')).join('')+'</div>':'')+
    (mode==='study'?wrongList(index):''))
}
function wrongList(index) {
  const ids=misses(parts[index])
  return '<details class="panel wrong"><summary>Câu từng sai trong Phần '+(index+1)+' ('+ids.length+')</summary>'+
    (ids.length?ids.map(id=>'<p>Câu '+(all.get(id).index+1)+' · '+esc(all.get(id).prompt.text)+'</p>').join('')+btn('retry-part','Ôn '+ids.length+' câu từng sai','data-index="'+index+'"'):'<p>Chưa có câu trả lời sai trong phần này.</p>')+'</details>'
}
function examSetup() {
  const ongoing=state.exam
  return title('Luyện đề')+'<section class="panel setup"><h2>'+(ongoing?'Đề đang làm':'Tạo đề ngẫu nhiên')+'</h2>'+
    (ongoing?'<p>'+ongoing.ids.length+' câu · Còn <strong id="clock"></strong></p>'+link('take','Tiếp tục làm đề','button primary'):
    '<form id="exam-form"><label>Số câu trong đề<input type="number" id="exam-count" value="20" min="1" max="'+bank.length+'" step="1" required></label><p id="duration">Thời gian làm bài · 20 phút</p><label class="checkbox"><input type="checkbox" id="mix"> Đảo vị trí đáp án</label><button class="primary">Bắt đầu làm đề '+icon('arrow')+'</button></form>')+'</section>'
}
function finish(run,kind,auto=false) {
  if (!run || run.finished) return
  const blank=run.ids.filter(id=>!run.answers[id]?.length).length
  if (!auto && blank && !confirm('Còn '+blank+' câu bỏ trống. Bạn muốn kết thúc lượt này?')) return
  for (const id of run.ids) {
    const q=all.get(id), ans=run.answers[id]
    if (ans?.length && !correct(q,ans)) state.wrong[id]=true
    if (kind==='study'&&ans?.length && (q.type!=='multi' || ans.length===q.correct.length)) state.seen[id]=true
  }
  run.finished=Date.now(); run.kind=kind
  if(kind==='study') run.part=state.lastPart
  state.history.unshift(structuredClone(run))
  if(kind==='take') state.exam=null
  save();navigate('result/'+run.id)
}
function result(id) {
  const run=state.history.find(h=>h.id===id)
  if (!run) return title('Chưa tìm thấy kết quả')+link('history','Về lịch sử')
  const bad=run.ids.filter(id=>!correct(all.get(id),run.answers[id]))
  const hits=run.ids.length-bad.length
  return title('Kết quả '+(run.kind==='take'?'luyện đề':'ôn tập'),noteToggle())+workspace(
    (run.kind==='study'?jump(run.part):'')+'<div class="panel"><div class="result-score"><strong>'+hits+' / '+run.ids.length+'</strong><span> câu đúng · '+(hits*10/run.ids.length).toLocaleString('vi',{maximumFractionDigits:2})+' điểm</span></div>'+
    '<div class="actions">'+(bad.length?btn('retry-result','Ôn '+bad.length+' câu sai hoặc bỏ trống','class="primary"'):'')+
    (run.kind==='study'?btn('restart-part','Ôn lại phần này','data-index="'+run.part+'"'):link('exam','Luyện đề'))+'</div></div>'+
    run.ids.map((id,i)=>{const q=all.get(id);return '<article class="panel answer-detail"><small>Câu '+(i+1)+'</small><h3 class="original">'+rich(q.prompt,'',true)+'</h3>'+
      run.orders[id].map((key,j)=>'<div class="original">'+letter(j)+'. '+rich(q.options.find(o=>o.id===key))+'</div>').join('')+getImages(q,'word')+feedback(q,run)+'</article>'}).join(''))
}
function history() {
  return title('Lịch sử học tập')+(state.history.length?state.history.map(run=>'<a class="panel history-row" href="#result/'+run.id+'"><div><b>'+(run.kind==='take'?'Đề luyện tập':run.kind==='study'?'Ôn Phần '+(run.part+1):'Ôn lại câu sai')+'</b><small>'+new Date(run.finished).toLocaleString('vi-VN')+'</small></div><span>'+run.ids.filter(id=>correct(all.get(id),run.answers[id])).length+' / '+run.ids.length+' đúng ›</span></a>').join(''):'<div class="panel"><p>Các lượt ôn tập và luyện đề đã hoàn thành sẽ xuất hiện ở đây.</p>'+link('parts','Ôn theo phần')+'</div>')
}
function searchResults() {
  const needle=fold(query.trim())
  if(!needle) return '<p>Nhập từ khóa để tìm trong '+bank.length+' câu hỏi, phương án và lời giải.</p>'
  const found=bank.filter(q=>q.search.includes(needle))
  return '<p>'+found.length+' kết quả</p>'+found.slice(0,searchLimit).map(q=>'<article class="panel answer-detail"><small>Phần '+(partOf(q)+1)+' · Câu '+(q.index+1)+'</small><h3 class="original">'+rich(q.prompt,query,true)+'</h3>'+
    q.options.map(o=>'<div class="original">'+o.id+'. '+rich(o,query)+'</div>').join('')+'<p><b>Đáp án nguồn · '+esc(q.correct.join(', '))+'</b></p>'+getImages(q,'word')+explanation(q,query)+'</article>').join('')+
    (found.length>searchLimit?btn('more-search','Xem thêm kết quả'):'')
}
function render() {
  const [page='home',id] = route(), section=page||'home'
  const tab=({study:'parts',mistakes:'parts',take:'exam',retry:'parts',result:'history'})[section]||section
  $('nav').innerHTML=tabs.map(([url,sym,label])=>'<a href="#'+url+'" '+(tab===url?'aria-current="page"':'')+'>'+icon(sym)+label+'</a>').join('')
  let body=''
  if(section==='home') body=home()
  else if(section==='parts') body=title('Ôn theo phần')+'<div class="dashboard"><section>'+catalog()+'</section>'+progressCard()+'</div>'
  else if(section==='mistakes') body=title('Câu từng sai')+parts.map((_,i)=>wrongList(i)).join('')
  else if(section==='study' && /^\d+$/.test(id) && parts[+id]) {
    state.lastPart=+id
    state.parts[id] ||= createRun(parts[id])
    save()
    if(state.parts[id].finished) {location.replace('#result/'+state.parts[id].id);return}
    body=question(state.parts[id],'study',+id)
  } else if(section==='exam') body=examSetup()
  else if(section==='take' && state.exam) body=question(state.exam,'take')
  else if(section==='retry' && state.retry) {
    if(state.retry.finished){location.replace('#result/'+state.retry.id);return}
    body=question(state.retry,'retry')
  } else if(section==='history') body=history()
  else if(section==='result') body=result(id)
  else if(section==='search') body=title('Tìm kiếm')+'<label class="searchbox">'+icon('search')+'<input id="search" type="search" aria-label="Từ khóa" placeholder="Tìm câu hỏi, phương án, lời giải…" value="'+esc(query)+'"></label><div id="hits">'+searchResults()+'</div>'
  else body=home()
  main.innerHTML=body;drawCover($('#tower'));tick()
}
function tick() {
  if(!state?.exam) return
  const left=Math.ceil((state.exam.deadline-Date.now())/1000)
  if(left<=0){finish(state.exam,'take',true);return}
  if($('#clock')) $('#clock').textContent=Math.floor(left/60)+':'+pad(left%60)
}
function mark(q,run,mode) {
  run.marked[q.id]=true
  if(mode==='study') state.seen[q.id]=true
  if(!correct(q,run.answers[q.id])) state.wrong[q.id]=true
}
function startRetry(ids){state.retry=createRun(ids,true);save();navigate('retry')}
main.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]')
  if(!el || el.disabled) return
  const action=el.dataset.action, [page,id]=route(), run=active(), q=run && all.get(run.ids[run.at])
  if (page==='take' && state.exam && Date.now()>=state.exam.deadline){tick();return}
  const part=page==='result'?state.history.find(r=>r.id===id)?.part:Number(id)
  switch(action) {
    case 'filter':filter=el.dataset.value;break
    case 'part-prev':navigate('study/'+(part-1));return
    case 'part-next':navigate('study/'+(part+1));return
    case 'back':run.at--;break
    case 'next':run.at++;break
    case 'goto':run.at=Number(el.dataset.index);break
    case 'pick': {
      if(page!=='take' && run.marked[q.id]) return
      const key=el.dataset.id, old=run.answers[q.id]||[]
      if(q.type==='multi' && !old.includes(key) && old.length>=q.correct.length) {alert('Bỏ chọn một phương án trước khi đổi.');return}
      run.answers[q.id]=q.type==='single'?[key]:old.includes(key)?old.filter(v=>v!==key):[...old,key]
      if(page!=='take' && run.answers[q.id].length===q.correct.length) mark(q,run,page)
      break
    }
    case 'short-submit':if(!run.answers[q.id]?.trim()) return;mark(q,run,page);break
    case 'finish':finish(run,page);return
    case 'retry-part':startRetry(misses(parts[Number(el.dataset.index)]));return
    case 'retry-result':{const r=state.history.find(h=>h.id===id);startRetry(r.ids.filter(key=>!correct(all.get(key),r.answers[key])));return}
    case 'restart-part':{const i=Number(el.dataset.index);state.parts[i]=createRun(parts[i]);save();navigate('study/'+i);return}
    case 'notes':state.notesOpen=!state.notesOpen;break
    case 'add-note':{const n={id:crypto.randomUUID(),title:'Ghi chú '+(state.notes.length+1),body:''};state.notes.push(n);state.noteId=n.id;break}
    case 'delete-note':if(!confirm('Xóa ghi chú đang chọn?')) return;state.notes=state.notes.filter(n=>n.id!==state.noteId);state.noteId=state.notes.at(-1)?.id||'';break
    case 'more-search':searchLimit+=20;$('#hits').innerHTML=searchResults();return
    default:return
  }
  save();render()
  if(['next','back','goto'].includes(action)) $('.question')?.scrollIntoView({block:'start'})
})
main.addEventListener('input',event=>{
  const el=event.target, n=state.notes.find(n=>n.id===state.noteId)
  if(el.id==='search'){query=el.value;searchLimit=20;$('#hits').innerHTML=searchResults();return}
  if(el.id==='exam-count'){$('#duration').textContent='Thời gian làm bài · '+(el.value||0)+' phút';return}
  if(el.id==='note-title'){n.title=el.value;$('#note-list').selectedOptions[0].textContent=n.title||'Ghi chú'}
  else if(el.id==='note-body') n.body=el.value
  else if(el.id==='short'){const run=active();run.answers[run.ids[run.at]]=el.value}
  else return
  save()
})
main.addEventListener('change',event=>{
  if(event.target.id==='part-jump') navigate('study/'+event.target.value)
  if(event.target.id==='note-list'){state.noteId=event.target.value;save();render()}
})
main.addEventListener('submit',event=>{
  if(event.target.id!=='exam-form') return
  event.preventDefault()
  const count=Number($('#exam-count').value)
  if(state.exam || !Number.isInteger(count)||count<1||count>bank.length) return
  state.exam=createRun(shuffle(bank.map(q=>q.id)).slice(0,count),$('#mix').checked)
  state.exam.deadline=Date.now()+count*60000
  save();navigate('take')
})
async function boot() {
  const response=await fetch('data/questions.json')
  if(!response.ok) throw Error('bank')
  bank=await response.json();all=new Map();parts=[]
  bank.forEach((q,i)=>{
    q.index=i;all.set(q.id,q)
    q.search=[q.prompt,...q.options,q.explanation].map(v=>fold(v.text)).concat(q.correct.map(fold)).join('\n')
    ;(parts[partOf(q)] ||= []).push(q.id)
  })
  state=readState();$('#logo').innerHTML=icon('book')
  window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0)})
  window.addEventListener('storage',e=>{if(e.key==='VNR202.v1'){state=readState();render()}})
  render();setInterval(tick,500)
}
boot().catch(()=>{main.innerHTML='<p>Không thể mở sổ tay. Hãy kiểm tra dữ liệu website và quyền lưu trữ rồi tải lại trang.</p>'})
