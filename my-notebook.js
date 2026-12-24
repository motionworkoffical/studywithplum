'use strict'

const notebookStyles = {text:'Text', title:'Title', heading:'Heading', subheading:'Subheading'}
let notebookPageId = ''
let notebookSaveTimer
let notebookSaveRevision = 0

function newNotebookId() {
  return crypto.randomUUID()
}

function manualNotebook() {
  return study.manualNotebook ??= {title:'My Notebook', pages:[], marks:[]}
}

function saveManualNotebook() {
  const revision = ++notebookSaveRevision
  clearTimeout(notebookSaveTimer)
  const status = $('#notebookStatus')
  if (status) status.textContent = 'Saving…'
  notebookSaveTimer = setTimeout(async () => {
    const saved = await persistStudy()
    if (status?.isConnected && revision === notebookSaveRevision) {
      status.textContent = saved ? 'Saved' : 'Could not save. Free some local space and try again.'
    }
  }, 180)
}

function notebookContents(book, active) {
  return `<h2>Contents</h2>${book.pages.length ? `<ol class="nbContents">${book.pages.map((page, i) =>
    `<li><button type="button" data-nb-page="${page.id}" ${active?.id===page.id ? 'aria-current="page"' : ''}><span>${esc(page.title || 'Untitled chapter')}</span><b>${i+1}</b></button></li>`
  ).join('')}</ol>` : '<p class="muted">Add your first chapter to start writing.</p>'}
  <button type="button" class="border" data-nb-new>＋ New chapter</button>`
}

function sliceNotebookMarks(block, begin, end) {
  return (block.marks || []).flatMap(mark => {
    const from = Math.max(mark.from,begin)
    const to = Math.min(mark.to,end)
    return from<to ? [{from:from-begin,to:to-begin,color:mark.color}] : []
  })
}

function notebookMarkedText(block) {
  const text = block.text || ''
  let offset = 0
  let html = ''
  for (const mark of block.marks || []) {
    html += esc(text.slice(offset,mark.from))
    html += `<mark style="background:${colors[mark.color] || 'transparent'}">${esc(text.slice(mark.from,mark.to))}</mark>`
    offset = mark.to
  }
  return html + esc(text.slice(offset)) + '\n'
}

function updateNotebookText(block, next) {
  const old = block.text || ''
  let left = 0, right = 0
  while (left < Math.min(old.length,next.length) && old[left] === next[left]) left++
  while (right < Math.min(old.length,next.length)-left && old[old.length-right-1] === next[next.length-right-1]) right++
  const newEnd = next.length-right
  block.marks = [
    ...sliceNotebookMarks(block,0,left),
    ...sliceNotebookMarks(block,old.length-right,old.length).map(mark=>({...mark,from:mark.from+newEnd,to:mark.to+newEnd}))
  ]
  block.text = next
}

function notebookBlock(block) {
  if (block.kind === 'diagram') return `<figure class="nbFigure" data-nb-block="${block.id}"><button type="button" data-nb-enlarge="${block.id}" title="Enlarge diagram"><img src="${esc(block.image)}" alt="${esc(block.caption || 'Notebook diagram')}"></button>
    <figcaption><input data-nb-caption="${block.id}" maxlength="150" aria-label="Diagram caption" placeholder="Add a diagram caption" value="${esc(block.caption)}"></figcaption>
    <button type="button" class="border" data-nb-remove-diagram="${block.id}">Remove diagram</button></figure>`
  return `<div class="nbBlock" data-nb-block="${block.id}"><div class="nbHighlightLayer nb-${block.kind}" aria-hidden="true">${notebookMarkedText(block)}</div><textarea class="nbText nb-${block.kind}" rows="${Math.max(1, Math.min(9, String(block.text||'').split('\n').length+1))}" placeholder="${notebookStyles[block.kind]}" aria-label="${notebookStyles[block.kind]} block">${esc(block.text)}</textarea></div>`
}

function resizeNotebookBlock(element) {
  element.style.height = 'auto'
  element.style.height = element.scrollHeight + 2 + 'px'
}

function chapterSheets(chapter) {
  return [chapter, ...(chapter.continuations || [])]
}
function locateNotebookPage(book, id) {
  for (const chapter of book.pages) {
    const sheets = chapterSheets(chapter)
    const index = sheets.findIndex(sheet=>sheet.id===id)
    if (index>=0) return {chapter, sheets, index, sheet:sheets[index]}
  }
  return null
}
function newNotebookSheet() {
  return {id:newNotebookId(),blocks:[{id:newNotebookId(),kind:'text',text:''}]}
}
function notebookToolbar(marked,topicMode=false) {
  return `<div class="nbTools" role="group" aria-label="Notebook editing tools">
    <div class="nbToolGroup">
      ${topicMode?'':'<button type="button" data-nb-add="title">Title</button>'}
      <button type="button" data-nb-add="heading">Heading</button>
      <button type="button" data-nb-add="subheading">Subheading</button>
      <button type="button" data-nb-add="text">＋ Add block</button>
      <label class="nbFile">Add diagram<input id="notebookDiagram" type="file" accept="image/*" aria-label="Add diagram"></label>
    </div>
    <div class="nbToolGroup nbMarkerGroup" aria-label="Highlight selected text">
      <span>Highlight</span>${expandedPalette(name=>`<button type="button" class="nbMarker" data-nb-highlight="${name}" title="${name} highlight" aria-label="${name} highlight" style="--marker:${colors[name]}"></button>`)}
      <button type="button" data-nb-highlight="">Erase</button>
    </div>
${topicMode?'':`    <div class="nbToolGroup">
      <button type="button" data-nb-page="">Contents</button>
      <button type="button" data-nb-new>New chapter</button>
      <button type="button" class="studyBookmark" data-nb-mark aria-pressed="${marked}">${marked ? '★ Bookmarked' : '☆ Bookmark page'}</button>
    </div>`}
  </div>`
}

function showNotebook(id='', direction='', position=null) {
  const book = manualNotebook()
  const location = locateNotebookPage(book,id)
  const {chapter, sheet:entry, index=-1, sheets=[]} = location || {}
  notebookPageId = entry?.id || ''
  current = null
  route = 'my-notebook'
  const marked = book.marks.includes(entry?.id)
  const previous = entry ? `<button type="button" class="nbCorner nbPrev" data-nb-page="${sheets[index-1]?.id || ''}" aria-label="Previous page" title="Previous page">‹</button>` : ''
  const next = entry ? '<button type="button" class="nbCorner nbNext" data-nb-next aria-label="Next page" title="Next page in this chapter">›</button>' : ''
  show(`<section id="myNotebook" class="${entry ? 'nbHasPage' : 'nbFront'}">
    <header class="nbHeader"><input id="manualNotebookTitle" aria-label="Notebook title" maxlength="100" value="${esc(book.title)}"><span id="notebookStatus" role="status"></span></header>
    ${entry ? notebookToolbar(marked) : ''}
    <div class="nbSpread">
    <section class="nbLeaf nbIndex">${notebookContents(book, chapter)}</section>
    <section class="nbLeaf nbWriting ${direction}">
    ${previous}${next}
    ${entry ? `<div class="nbChapterLabel">Chapter ${book.pages.indexOf(chapter)+1} · Page ${index+1}</div>
      <input id="notebookChapterTitle" aria-label="Chapter title" maxlength="150" placeholder="Chapter title" value="${esc(chapter.title)}">
      <div id="notebookBlocks">${entry.blocks.map(notebookBlock).join('')}</div>
      <footer class="nbFooter"><button type="button" data-nb-page="${sheets[index-1]?.id || ''}">‹ Previous</button><span>${index+1}</span>
      <button type="button" data-nb-next>Next ›</button></footer>` :
      `<div class="nbWelcome"><img src="fruit.png" alt=""><h2>${esc(book.title || 'My Notebook')}</h2><p>Choose a chapter from the contents, or start a new one.</p></div>`}
    </section></div>
    <dialog id="notebookImage" aria-label="Enlarged notebook diagram"><form method="dialog"><button class="border" aria-label="Close enlarged diagram">Close ×</button></form><img alt=""></dialog>
  </section>`)
  if (position!==null) $('main').scrollTop = position
  bindManualNotebook(book, chapter, entry, index, sheets)
}

function bindManualNotebook(book, chapter, entry, index, sheets, renderPage=showNotebook) {
  const root = $('#myNotebook')
  let selected = null
  let selectedField = null
  if ($('#manualNotebookTitle')) $('#manualNotebookTitle').oninput = e => {
    book.title = e.target.value
    const preview = $('.nbWelcome h2')
    if (preview) preview.textContent = book.title || 'My Notebook'
    saveManualNotebook()
  }
  if (entry) {
    if ($('#notebookChapterTitle')) $('#notebookChapterTitle').oninput = e => {
      chapter.title = e.target.value
      const label = root.querySelector('[aria-current="page"] span')
      if (label) label.textContent = chapter.title || 'Untitled chapter'
      saveManualNotebook()
    }
    root.querySelectorAll('.nbText').forEach(resizeNotebookBlock)
  }
  function redraw(id) {
    renderPage(entry.id, '', $('main').scrollTop)
    const block = $('#notebookBlocks').querySelector(`[data-nb-block="${id}"]`)
    const field = block?.querySelector('textarea, figcaption input')
    if (field) field.focus({preventScroll:true})
    block?.scrollIntoView({block:'nearest'})
    if (field instanceof HTMLTextAreaElement) field.setSelectionRange(field.value.length,field.value.length)
    saveManualNotebook()
  }
  function insertionPoint() {
    return {
      id:selected,
      offset:selectedField?.isConnected ? selectedField.selectionEnd : null,
      end:selectedField?.selectionEnd,
      start:selectedField?.selectionStart,
      text:selectedField?.value
    }
  }
  function insert(block, point=insertionPoint()) {
    const at = entry.blocks.findIndex(x => x.id === point.id)
    const previous = entry.blocks[at]
    if (previous && previous.kind !== 'diagram' && previous.text === point.text && point.offset !== null) {
      if (!previous.text && block.kind !== 'diagram') {
        entry.blocks.splice(at,1,block)
      } else if (point.offset === 0) {
        entry.blocks.splice(at,0,block)
      } else if (point.offset < previous.text.length) {
        const tail = {...previous, id:newNotebookId(), text:previous.text.slice(point.offset),
          marks:sliceNotebookMarks(previous,point.offset,previous.text.length)}
        previous.marks = sliceNotebookMarks(previous,0,point.offset)
        previous.text = previous.text.slice(0,point.offset)
        entry.blocks.splice(at+1,0,block,tail)
      } else entry.blocks.splice(at+1,0,block)
    } else entry.blocks.splice(at < 0 ? entry.blocks.length : at+1,0,block)
    redraw(block.id)
  }
  let importing = false
  async function diagram(file) {
    if (!file || importing) return
    importing = true
    const after = insertionPoint()
    try {
      const image = await plumImageData(file, false)
      if (!root.isConnected) return
      const used = book.pages.flatMap(chapterSheets).flatMap(x => x.blocks).reduce((sum, x) => sum+(x.image?.length || 0),0)
      if (used + image.length > 2400000) {
        notify('Notebook image storage is full. Remove an old diagram or use a smaller screenshot.')
        return
      }
      insert({id:newNotebookId(),kind:'diagram',image,caption:''}, after)
    } catch (error) {
      notify(error.message)
    } finally { importing = false }
  }
  if (entry) {
    $('#notebookDiagram').onchange = e => { const file=e.target.files?.[0];e.target.value='';diagram(file) }
    root.addEventListener('paste', e => {
      const file = Array.from(e.clipboardData?.items || []).find(x=>x.type.startsWith('image/'))?.getAsFile()
      if (file) { e.preventDefault(); diagram(file) }
    })
  }
  root.addEventListener('focusin', e => {
    const container = e.target.closest('[data-nb-block]')
    if (!container || !entry) return
    selected = container.dataset.nbBlock
    selectedField = container.querySelector('textarea')
    root.querySelectorAll('.isSelected').forEach(x=>x.classList.remove('isSelected'))
    container.classList.add('isSelected')
  })
  root.addEventListener('input', e => {
    const container = e.target.closest('[data-nb-block]')
    if (!container) return
    const block = entry.blocks.find(x=>x.id===container.dataset.nbBlock)
    if (e.target.matches('.nbText')) {
      updateNotebookText(block,e.target.value)
      container.querySelector('.nbHighlightLayer').innerHTML = notebookMarkedText(block)
      resizeNotebookBlock(e.target)
    }
    else if (e.target.matches('[data-nb-caption]')) {
      block.caption=e.target.value
      container.querySelector('img').alt=block.caption || 'Notebook diagram'
    } else return
    saveManualNotebook()
  })
  root.addEventListener('mousedown', e => {
    if (e.target.closest('[data-nb-highlight],[data-nb-add]') && (selectedField || !getSelection().isCollapsed)) e.preventDefault()
  })
  root.addEventListener('click', e => {
    const button = e.target.closest('button')
    if (!button) return
    if (button.hasAttribute('data-nb-page')) {
      const id = button.dataset.nbPage
      const target = locateNotebookPage(book,id)
      renderPage(id, !target || (target.chapter===chapter && target.index<index) ? 'nbTurnBack' : 'nbTurnNext')
    } else if (button.hasAttribute('data-nb-next') && entry) {
      let next = sheets[index+1]
      if (!next) {
        next = newNotebookSheet()
        ;(chapter.continuations ??= []).push(next)
        renderPage(next.id,'nbTurnNext')
        saveManualNotebook()
      } else renderPage(next.id,'nbTurnNext')
    } else if (button.hasAttribute('data-nb-new')) {
      const page = {...newNotebookSheet(),title:''}
      book.pages.push(page)
      renderPage(page.id,'nbTurnNext')
      $('#notebookChapterTitle').focus()
      saveManualNotebook()
    } else if (button.dataset.nbAdd) {
      insert({id:newNotebookId(),kind:button.dataset.nbAdd,text:''})
    } else if (button.hasAttribute('data-nb-highlight')) {
      const selection=getSelection()
      const links=root.querySelector('#defList')
      if(links && !selection.isCollapsed && links.contains(selection.anchorNode)){
        applySavedInk(links,button.dataset.nbHighlight)
        return
      }
      const point = insertionPoint()
      const block = entry.blocks.find(x=>x.id===point.id)
      if (!block || point.start===point.end || !selectedField) {
        notify('Select some notebook text first.')
        return
      }
      const color = button.dataset.nbHighlight
      block.marks = [
        ...sliceNotebookMarks(block,0,point.start),
        ...(colors[color] ? [{from:point.start,to:point.end,color}] : []),
        ...sliceNotebookMarks(block,point.end,block.text.length).map(mark=>({...mark,from:mark.from+point.end,to:mark.to+point.end}))
      ]
      selectedField.parentElement.querySelector('.nbHighlightLayer').innerHTML = notebookMarkedText(block)
      selectedField.focus({preventScroll:true})
      selectedField.setSelectionRange(point.end,point.end)
      saveManualNotebook()
    } else if (button.hasAttribute('data-nb-mark')) {
      const has = book.marks.includes(entry.id)
      book.marks = has ? book.marks.filter(id=>id!==entry.id) : [...book.marks,entry.id]
      button.setAttribute('aria-pressed', String(!has))
      button.textContent = has ? '☆ Bookmark page' : '★ Bookmarked'
      saveManualNotebook()
    } else if (button.dataset.nbEnlarge) {
      const block = entry.blocks.find(x=>x.id===button.dataset.nbEnlarge)
      const modal = $('#notebookImage')
      modal.querySelector('img').src=block.image
      modal.querySelector('img').alt=block.caption || 'Notebook diagram'
      modal.showModal()
    } else if (button.dataset.nbRemoveDiagram) {
      const block = entry.blocks.find(x=>x.id===button.dataset.nbRemoveDiagram)
      const at = entry.blocks.indexOf(block)
      entry.blocks.splice(at,1)
      renderPage(entry.id, '', $('main').scrollTop)
      const status = $('#notebookStatus')
      saveManualNotebook()
      const undo = document.createElement('button')
      undo.type='button'
      undo.textContent='Undo diagram removal'
      undo.onclick=()=>{entry.blocks.splice(at,0,block);redraw(block.id)}
      status.after(undo)
    }
  })
  const dialog = $('#notebookImage')
  dialog.onclick = e => { if (e.target === dialog) dialog.close() }
}

function manualBookmarkList() {
  const book = manualNotebook()
  const entries = book.marks.map(id=>locateNotebookPage(book,id)).filter(Boolean)
  return entries.length ? entries.map(({chapter,sheet:entry,index})=>`<article class="paper bookmarkedItem">
    <small>${esc(book.title || 'My Notebook')} · Page ${index+1}</small>
    <h3>${esc(chapter.title || 'Untitled chapter')}</h3>
    <button type="button" class="border" data-open-nb="${entry.id}">Open page</button>
    <button type="button" class="border" data-remove-nb="${entry.id}">Remove bookmark</button>
  </article>`).join('') : '<p class="paper muted">Bookmark a chapter page in My Notebook to find it here.</p>'
}

document.addEventListener('click', e => {
  const button = e.target.closest('[data-open-nb],[data-remove-nb]')
  if (!button) return
  if (button.dataset.openNb) return showNotebook(button.dataset.openNb, 'nbTurnNext')
  const book = manualNotebook()
  book.marks = book.marks.filter(id=>id!==button.dataset.removeNb)
  saveManualNotebook()
  if (current && tab==='Bookmarks') renderBody()
  else definitionPage()
})

function showTopicNotebook(topic,id='',direction='',position=null){
  const chapter=topic.chapter??={...newNotebookSheet(),title:topic.title}
  const book={pages:[chapter],title:topic.title}
  const sheets=chapterSheets(chapter)
  const index=Math.max(0,sheets.findIndex(s=>s.id===id))
  const entry=sheets[index]
  const previous=sheets[index-1]?.id
  const prev=previous?'data-nb-page="'+previous+'"':'disabled'
  const links=(study.definitions||[]).map((d,i)=>d.topic===topic.id&&!d.hidden?renderSavedDefinition(d,i):'').join('')
  show(`<section id="myNotebook" class="topicEditor">
    <header class="nbHeader"><button type="button" data-exit-book>‹ All definitions</button>
      <h2>${esc(topic.title)}</h2><span id="notebookStatus" role="status"></span></header>
    ${notebookToolbar(false,true)}
    <div class="nbSpread">
      <section class="nbLeaf nbIndex"><h2>Definitions</h2><div id="defList">${links||'<p>Use the book icon on a saved definition to link it here.</p>'}</div></section>
      <section class="nbLeaf nbWriting ${direction}">
        <button class="nbCorner nbPrev" ${prev} aria-label="Previous page">‹</button>
        <button class="nbCorner nbNext" data-nb-next aria-label="Next page">›</button>
        <div class="nbChapterLabel">Page ${index+1} of ${sheets.length}</div>
        <div id="notebookBlocks">${entry.blocks.map(notebookBlock).join('')}</div>
        <footer class="nbFooter"><button ${prev}>‹ Previous</button><span>${index+1}</span><button data-nb-next>Next ›</button></footer>
      </section>
    </div>
    <dialog id="notebookImage" aria-label="Enlarged diagram"><form method="dialog"><button class="border">Close ×</button></form><img alt=""></dialog>
    <dialog id="definitionTopics" aria-label="Link a topic"></dialog>
  </section>`)
  if(position!==null)$('main').scrollTop=position
  const render=(...args)=>showTopicNotebook(topic,...args)
  bindManualNotebook(book,chapter,entry,index,sheets,render)
  paintInk($('#defList'))
  $('[data-exit-book]').onclick=()=>{definitionTopicFilter='';definitionPage()}
  $('#defList').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const refresh=()=>render(entry.id,'',$('main').scrollTop)
    if(b.dataset.assignTopic!==undefined)openDefinitionLink(study.definitions[+b.dataset.assignTopic],refresh)
    else if(b.dataset.def!==undefined){
      study.definitions[+b.dataset.def].hidden=true
      persistStudy();refresh()
    }
  }
}
