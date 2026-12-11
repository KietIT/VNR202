/* Run with Node and playwright-core. BROWSER_PATH selects a local Chromium browser. */
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const http = require('node:http')
const path = require('node:path')
const root = path.resolve(__dirname,'../public')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg'}

async function start() {
  let server, browser
  try {
    let base = process.env.TEST_URL
    if (!base) {
      server=http.createServer(async(req,res)=>{
        const url = new URL(req.url,'http://localhost')
        const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname))
        if (!file.startsWith(root+path.sep)) {res.writeHead(403).end();return}
        try { const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]});res.end(data) }
        catch {res.writeHead(404).end()}
      })
      await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
      base='http://127.0.0.1:'+server.address().port
    }
    browser=await chromium.launch({executablePath:process.env.BROWSER_PATH,headless:true})
    const context=await browser.newContext({viewport:{width:1360,height:900}})
    const page=await context.newPage()
    // Hash changes precede the app's route render. Wait for the main view to
    // actually be replaced before reading a locator shared by two routes.
    await page.addInitScript(()=>{
      new MutationObserver(changes=>{
        if(changes.some(change=>change.target.id==='main')) window.renderedTestHash=location.hash
      }).observe(document,{childList:true,subtree:true})
    })
    page.setDefaultTimeout(6500)
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    const viewReady=()=>page.waitForFunction(()=>window.renderedTestHash===location.hash && document.querySelector('nav a[aria-current]'))
    const go=async hash=>{await page.goto(base+'/#'+hash);await viewReady()}
    const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('VNR202.v2')))
    const click=async action=>{await page.locator('[data-action="'+action+'"]:visible').first().click();await viewReady()}
    const navResult=()=>page.waitForURL('**/#result/*')
    const choose=id=>page.locator('[data-action=pick][data-id="'+id+'"]').click()
    const bank=JSON.parse(await fs.readFile(path.join(root,'data/questions.json'),'utf8'))
    const remote=await context.request.get(base+'/data/questions.json')
    assert.equal(remote.status(),200);assert.deepEqual(await remote.json(),bank)
    const contents=JSON.parse(await fs.readFile(path.join(root,'data/chapters.json'),'utf8'))
    const manifest=await context.request.get(base+'/data/chapters.json')
    assert.deepEqual(await manifest.json(),contents)
    const assigned=contents.flatMap(c=>c.sections.flatMap(s=>s.ids))
    assert.deepEqual([...assigned].sort(),bank.map(q=>q.id).sort())
    const groups=contents.map(c=>{
      const members=new Set(c.sections.flatMap(s=>s.ids))
      return bank.filter(q=>members.has(q.id)).map(q=>q.id)
    })
    const parts=groups.flatMap(ids=>Array.from({length:Math.ceil(ids.length/20)},(_,i)=>ids.slice(i*20,i*20+20)))
    const partFor=id=>parts.findIndex(ids=>ids.includes(id))
    const openCard=q=>go('learn/'+partFor(q.id)+'/'+q.id)
    assert.deepEqual(groups.map(ids=>ids.length),[12,145,154,143])
    const extraIds=new Set(contents.flatMap(c=>c.sections).find(s=>s.key==='x').ids)
    for(const [selected,includeExtra,total,draw] of [
      [[0,1,2,3],true,454,454], [[0,1,2,3],false,440,440], [[0],false,12,12],
      [[3],false,129,129], [[3],true,143,143], [[1,3],false,274,274],
      [[0,2],true,166,15]
    ]) {
      const trial=await browser.newContext({viewport:{width:390,height:840}})
      try {
        const setup=await trial.newPage()
        await setup.goto(base+'/#exam')
        const master=setup.locator('#all-chapters'), extra=setup.locator('[name="extension"]')
        const count=setup.locator('#exam-count'), submit=setup.locator('#exam-form [type="submit"]')
        assert.equal(await master.isChecked(),true)
        assert.equal(await extra.isChecked(),true)
        assert.equal(await count.inputValue(),'20')
        await master.uncheck()
        assert.equal(await submit.isDisabled(),true)
        assert.equal(await count.isDisabled(),true)
        assert.match(await setup.locator('#pool-size').innerText(),/ít nhất một chương/)
        if(selected.length===groups.length) await master.check()
        else for(const i of selected) await setup.locator('[name="chapter"]').nth(i).check()
        assert.equal(await master.evaluate(el=>el.indeterminate),selected.length<groups.length)
        assert.equal(await extra.isEnabled(),selected.includes(3))
        if(selected.includes(3) && !includeExtra) await extra.uncheck()
        assert.equal(Number(await count.getAttribute('max')),total)
        assert.equal(Number(await count.inputValue())<=total,true)
        assert.match(await setup.locator('#pool-size').innerText(),new RegExp(total+' câu'))
        await count.fill(String(total+1))
        await submit.click()
        assert.ok(setup.url().endsWith('#exam'))
        if(draw===total) await setup.getByRole('button',{name:'Lấy toàn bộ '+total+' câu'}).click()
        else await count.fill(String(draw))
        assert.equal(await setup.locator('#duration').innerText(),'Thời gian làm bài · '+draw+' phút')
        await submit.click();await setup.waitForURL('**/#take')
        const readExam=()=>setup.evaluate(()=>JSON.parse(localStorage.getItem('VNR202.v2')).exam)
        const exam=await readExam()
        const pool=selected.flatMap(i=>groups[i]).filter(id=>includeExtra||!extraIds.has(id))
        assert.equal(exam.ids.length,draw)
        assert.equal(new Set(exam.ids).size,draw)
        assert.ok(exam.ids.every(id=>pool.includes(id)))
        if(draw===total) assert.deepEqual([...exam.ids].sort(),pool.sort())
        await setup.reload();await setup.locator('#clock').waitFor()
        assert.deepEqual(await readExam(),exam)
      } finally {await trial.close()}
    }
    console.log('PASS chapter filters, extension on/off, full draws, subset sampling, size limits and exam resume')
    // Start from the storage shape shipped with the original 23-part site.
    const older=await browser.newContext()
    const migrationPage=await older.newPage()
    const makeOldRun=(cards,id)=>({
      ids:cards.map(q=>q.id),id,at:0,answers:{},marked:{},
      orders:Object.fromEntries(cards.map(q=>[q.id,q.options.map(o=>o.id).reverse()]))
    })
    const old0=makeOldRun(bank.slice(0,20),'old-part-0')
    const old5=makeOldRun(bank.slice(100,120),'old-part-5')
    old0.answers[bank[0].id]=['A'];old0.marked[bank[0].id]=true
    Object.assign(old0,{finished:1700000000000,kind:'study',part:0})
    old5.at=6;old5.answers[bank[106].id]=['A']
    const oldState={parts:{0:old0,5:old5},lastPart:5,seen:{[bank[0].id]:true},wrong:{[bank[0].id]:true},
      history:[old0],notes:[{id:'note',title:'Ghi chú cũ',body:'Nội dung cũ'}],noteId:'note',notesOpen:false,
      exam:{...makeOldRun(bank.slice(10,14),'exam'),deadline:Date.now()+3600000},
      retry:makeOldRun(bank.slice(0,1),'retry')}
    await migrationPage.addInitScript(data=>{
      if(!localStorage.getItem('VNR202.v1')) localStorage.setItem('VNR202.v1',JSON.stringify(data))
    },oldState)
    await migrationPage.goto(base+'/#home')
    await migrationPage.getByRole('link',{name:'Tiếp tục',exact:true}).click()
    assert.equal(await migrationPage.locator('.question h2').innerText(),bank[106].prompt.text)
    assert.equal(await migrationPage.locator('.selected').getAttribute('data-id'),'A')
    const migrated=await migrationPage.evaluate(()=>JSON.parse(localStorage.getItem('VNR202.v2')))
    for(const key of ['seen','wrong','history','notes','noteId','notesOpen','exam','retry']) assert.deepEqual(migrated[key],oldState[key])
    assert.deepEqual(migrated.parts[partFor(bank[0].id)].answers[bank[0].id],['A'])
    assert.deepEqual(migrated.parts[partFor(bank[106].id)].orders[bank[106].id],old5.orders[bank[106].id])
    await migrationPage.reload();await migrationPage.locator('.selected').waitFor()
    assert.deepEqual(await migrationPage.evaluate(()=>JSON.parse(localStorage.getItem('VNR202.v2'))),migrated)
    await migrationPage.goto(base+'/#study/5');await migrationPage.waitForURL('**/#learn/'+partFor(bank[106].id))
    await migrationPage.goto(base+'/#result/old-part-0')
    await migrationPage.locator('.answer-detail').first().waitFor()
    assert.equal(await migrationPage.locator('.answer-detail').count(),20)
    assert.equal(await migrationPage.locator('#part-jump').count(),0)
    // Traverse actual next-part controls across all chapter boundaries.
    await migrationPage.goto(base+'/#learn/0')
    for(let i=0;i<parts.length;i++) {
      await migrationPage.waitForFunction(i=>document.querySelector('#part-jump')?.selectedIndex===i,i)
      const actual=await migrationPage.evaluate(i=>JSON.parse(localStorage.getItem('VNR202.v2')).parts[i].ids,i)
      assert.deepEqual(actual,parts[i])
      if(i+1<parts.length) {
        await migrationPage.locator('[data-action=part-next]').click()
        await migrationPage.waitForURL('**/#learn/'+(i+1))
      }
    }
    await older.close()
    console.log('PASS all 454 memberships, chapter order, 25 parts, legacy progress and resume after reload')
    assert.equal(new Set(bank.map(q=>q.id)).size,454)
    assert.equal(bank.filter(q=>q.type==='multi').length,5)
    assert.equal(bank.filter(q=>q.explanation.text).length,43)
    assert.ok(bank.every(q=>q.correct.every(id=>q.options.some(o=>o.id===id))))
    await go('home')
    await page.locator('.postcard canvas').waitFor()
    if(process.env.CAPTURE_DIR) await page.screenshot({path:path.join(process.env.CAPTURE_DIR,'vnr-home.png')})
    await go('parts');assert.equal(await page.locator('.part-card').count(),25)
    assert.equal(await page.locator('.chapter').count(),4)
    await page.locator('.chapter details summary').first().click()
    await page.locator('a[href="#section/i"]').click()
    await page.locator('.history-row').first().waitFor()
    assert.equal(await page.locator('.history-row').count(),2)
    await page.locator('.history-row').first().click()
    assert.equal(await page.locator('.question h2').innerText(),bank[393].prompt.text)
    await openCard(bank[0]);await choose('A')
    await page.locator('.feedback.bad').waitFor()
    await page.waitForFunction(()=>document.querySelector('.source-image')?.naturalWidth>0)
    await click('next');await page.locator('#part-jump').selectOption('2');await viewReady()
    await choose(bank.find(q=>q.id===parts[2][0]).correct[0]);await click('next')
    await page.locator('#part-jump').selectOption('1');await viewReady();await page.reload()
    await page.locator('.option').first().waitFor();assert.match(await page.locator('.overline').innerText(),/Câu 2/)
    await click('back');assert.equal(await page.locator('.wrong-answer').getAttribute('data-id'),'A')
    assert.match(await page.locator('#part-jump option').nth(1).innerText(),/◐ Chương 1 · Phần 1 \(1\/20\)/)
    await click('part-next');assert.match(await page.locator('.overline').innerText(),/Câu 2/)
    await click('part-prev')
    await page.locator('summary').click();await click('retry-part')
    const before=(await state()).retry.orders[bank[0].id]
    assert.notDeepEqual(before,['A','B','C','D'])
    await choose('D');await page.locator('.feedback.good').waitFor()
    assert.ok((await page.locator('.feedback').innerText()).includes(String.fromCharCode(65+before.indexOf('D'))+'.'))
    await click('finish');await navResult()
    assert.equal(Object.keys((await state()).seen).length,2)
    console.log('PASS bank, sections, image, restore, distinct counts and shuffled retry')
    await openCard(bank[106])
    await choose('A');assert.equal(await page.locator('.feedback').count(),0)
    await page.reload();await choose('D');await page.locator('.feedback.good').waitFor()
    await go('search');await page.locator('#search').fill('dang')
    assert.ok(await page.locator('.answer-detail h3 .hit').count()>0)
    await page.locator('#search').fill('hoi nghi')
    assert.ok(await page.locator('.answer-detail .original .hit').count()>0)
    await page.locator('#search').fill('kieu hoi khac')
    assert.ok(await page.locator('.explanation .hit').count()>0)
    assert.ok(await page.locator('.explanation .b').count()>0)
    await page.locator('#search').fill('khong dung')
    assert.ok(await page.locator('h3 .negative.hit').count()>0)
    console.log('PASS multi-select, accentless search, rich explanations')
    for(const width of [1360,390]) {
      await page.setViewportSize({width,height:840})
      await go('exam');assert.equal(await page.locator('#mix').isChecked(),false)
      await page.locator('#exam-count').fill('4')
      if(width===1360) await page.locator('#mix').check()
      await page.locator('#exam-form [type="submit"]').click();await page.locator('#clock').waitFor()
      const exam=(await state()).exam
      assert.equal(new Set(exam.ids).size,4)
      for(const id of exam.ids) if(width===390) assert.deepEqual(exam.orders[id],bank.find(q=>q.id===id).options.map(o=>o.id))
      if(!await page.locator('.notes').count()) await click('notes')
      await click('add-note');await page.locator('#note-title').fill('Mốc lịch sử')
      await page.locator('#note-body').fill('Nội dung '+width)
      await click('notes');assert.equal(await page.locator('.notes').count(),0)
      await page.reload();await click('notes');assert.equal(await page.locator('#note-body').inputValue(),'Nội dung '+width)
      await click('add-note');const notes=(await state()).notes
      await page.locator('#note-list').selectOption(notes[0].id)
      assert.equal(await page.locator('#note-title').inputValue(),'Mốc lịch sử')
      page.once('dialog',d=>d.dismiss());await click('delete-note')
      assert.equal((await state()).notes.length,2)
      page.once('dialog',d=>d.accept());await click('delete-note')
      page.once('dialog',d=>d.accept());await click('delete-note')
      const question=bank.find(q=>q.id===exam.ids[0]);await choose(question.options[0].id)
      if(question.type==='multi') await choose(question.options[0].id)
      await choose(question.options[1].id)
      await page.reload();await page.locator('#clock').waitFor()
      const restored=(await state()).exam
      assert.equal(restored.deadline,exam.deadline);assert.deepEqual(restored.orders,exam.orders)
      assert.ok(restored.answers[question.id].includes(question.options[1].id))
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      page.once('dialog',d=>d.dismiss());await click('finish');assert.ok((await state()).exam)
      if(width===390) {
        await page.clock.install()
        await page.clock.fastForward(4*60000+1000)
      } else {page.once('dialog',d=>d.accept());await click('finish')}
      await navResult();await page.locator('.answer-detail').first().waitFor()
      assert.equal(await page.locator('.answer-detail').count(),4)
      const first=page.locator('.answer-detail').first()
      const expected=String.fromCharCode(65+exam.orders[question.id].indexOf(question.options[1].id))
      assert.ok((await first.locator('.feedback').innerText()).includes('Bạn chọn · '+expected+'.'))
      await click('retry-result');assert.ok((await state()).retry.ids.length>=3)
    }
    console.log('PASS exam shuffle on/off, answer changes, clock restore, auto-submit, blank retry, desktop/mobile notes')
    // Visit every card in one real part, repeat the same answer in a fresh run.
    const last=parts.at(-1)
    await go('learn/'+(parts.length-1))
    for(const id of last) {
      await choose(bank.find(q=>q.id===id).correct[0])
      if(id!==last.at(-1)) await click('next')
    }
    await click('finish');await navResult()
    assert.match(await page.locator('#part-jump option').last().innerText(),/✓ Chương 3 · Phần 8 \(3\/3\)/)
    const total=Object.keys((await state()).seen).length
    await click('restart-part');await choose(bank.find(q=>q.id===last[0]).correct[0])
    assert.equal(Object.keys((await state()).seen).length,total)
    await go('history');assert.ok(await page.locator('.history-row').count()>=4)
    const revised=[
      [159,'A','79','87'], [221,'D','155','163'], [236,'D','63','71'],
      [257,'A','19–21','27–29'], [276,'B','82–84','90–92'],
      [398,'B','63','71'], [419,'B','103–104','111–112']
    ]
    await go('search');await page.locator('#search').fill('9/2019')
    assert.equal(await page.locator('.answer-detail').count(),revised.length)
    for(const [n,key,printed,pdf] of revised) {
      const card=bank[n-1]
      const citation='tr. '+printed+' (PDF tr. '+pdf+').'
      assert.deepEqual(card.correct,[key])
      assert.equal(new Set(card.options.map(o=>o.text)).size,card.options.length)
      await openCard(card)
      assert.equal(await page.locator('.question h2').innerText(),card.prompt.text)
      if(n===398) {
        assert.equal(card.options.find(o=>o.id===key).text,'3')
        await choose('D');await page.locator('.feedback.bad').waitFor()
        assert.match(await page.locator('.feedback').innerText(),/Đáp án · B\. 3/)
        await page.locator('summary').click();await click('retry-part')
        const position=(await state()).retry.ids.indexOf(card.id)
        assert.ok(position>=0)
        for(let i=0;i<position;i++) await click('next')
      }
      await choose(key);await page.locator('.feedback.good').waitFor()
      assert.equal(await page.locator('.explanation b').innerText(),'Lời giải theo giáo trình')
      assert.ok((await page.locator('.explanation').innerText()).includes(citation))
    }
    console.log('PASS seven corrected cards, printed/PDF citations, Q398 rejects 5 and accepts 3')
    assert.deepEqual(errors,[])
    console.log('PASS results, history, full part, repeat counts, zero uncaught browser errors')
  } finally {if(browser) await browser.close();if(server) await new Promise(resolve=>server.close(resolve))}
}
start().catch(e=>{console.error(e);process.exitCode=1})
