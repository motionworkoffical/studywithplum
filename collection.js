'use strict'

const studyBookmarkTabs = {
  notes: 'Notes & highlights', cards: 'Flashcards', quiz: 'Quiz', tutor: 'Tutor', notebook: 'My Notebook'
}
let studyBookmarkTab = 'notes'

function bookmarkButton(type, index) {
  const b = current
  if (!b || b.deleted) return ''
  const saved = (study.studyBookmarks || []).some(x => x.book === b.id && x.type === type && x.index === index)
  return `<button type="button" class="studyBookmark border" data-bookmark-type="${type}" data-bookmark-index="${index}" aria-pressed="${saved}">${saved ? '★ Bookmarked' : '☆ Bookmark'}</button>`
}

function bookmarkView() {
  const tabs = `<nav class="bookmarkTabs" aria-label="Bookmark categories">${Object.entries(studyBookmarkTabs).map(([id, name]) =>
    `<button type="button" data-bookmark-tab="${id}" aria-pressed="${studyBookmarkTab === id}">${name}</button>`
  ).join('')}</nav>`
  if (studyBookmarkTab === 'notes') return tabs + definitionPanel()
  if (studyBookmarkTab === 'notebook') return tabs + manualBookmarkList()
  const items = (study.studyBookmarks || []).filter(x => x.type === studyBookmarkTab)
  return tabs + (items.length ? items.map(x => `<article class="paper bookmarkedItem">
    <small>${esc(x.title)}</small><h3>${esc(x.question)}</h3>
    <details><summary>${x.type === 'tutor' ? 'Read reply' : 'Reveal answer'}</summary><p>${esc(x.answer)}</p>${x.reason ? `<p>${esc(x.reason)}</p>` : ''}</details>
    <button type="button" class="border" data-remove-bookmark="${esc(x.id)}">Remove bookmark</button>
  </article>`).join('') : `<p class="paper muted">No ${studyBookmarkTabs[studyBookmarkTab].toLowerCase()} bookmarks yet. Use ☆ Bookmark beside an item to save it here.</p>`)
}

let bookmarkSaving = false
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-bookmark-tab],[data-bookmark-type],[data-remove-bookmark]')
  if (!button || bookmarkSaving) return
  if (button.dataset.bookmarkTab) {
    studyBookmarkTab = button.dataset.bookmarkTab
    if (current && tab === 'Bookmarks') renderBody()
    else definitionPage()
    return
  }
  const previous = study.studyBookmarks || []
  const type = button.dataset.bookmarkType
  const index = Number(button.dataset.bookmarkIndex)
  const b = current
  if (type && (!b || b.deleted)) return
  const existing = previous.find(x => type
    ? x.book === b.id && x.type === type && x.index === index
    : x.id === button.dataset.removeBookmark)
  if (existing) study.studyBookmarks = previous.filter(x => x !== existing)
  else if (type) {
    const item = type === 'tutor' ? b.chat?.[index] : b.lessons.flatMap(l => l[type === 'cards' ? 'cards' : 'quiz'])[index]
    if (!item) return
    study.studyBookmarks = [{
      id: crypto.randomUUID(), book: b.id, title: b.title || 'Untitled notebook', type, index,
      question: item.front ?? item.question, answer: item.back ?? item.answer, reason: item.reason
    }, ...previous]
  } else return
  bookmarkSaving = true
  try {
    if (!await persistStudy()) {
      study.studyBookmarks = previous
      return
    }
    if (!button.isConnected) return
    if (type) {
      button.setAttribute('aria-pressed', String(!existing))
      button.textContent = existing ? '☆ Bookmark' : '★ Bookmarked'
    } else if (current && tab === 'Bookmarks') renderBody()
    else definitionPage()
  } finally {
    bookmarkSaving = false
  }
})

const safePhoto = photo => typeof photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) ? photo : ''
function avatarImage(photo) {
  return safePhoto(photo) ? `<img class="profileAvatar" alt="" src="${photo}">` : ''
}

function photoEditor(profile) {
  return `<div class="photoEditor"><div id="photoPreview">${avatarImage(profile.photo) || '◉'}</div>
    <div><label for="photoFile" class="photoChoose border">Upload profile photo<input id="photoFile" type="file" accept="image/*" aria-label="Upload profile photo"></label>
    <button type="button" id="removePhoto" class="border">Remove photo</button><span id="photoStatus" role="status"></span></div></div>`
}

function bindPhotoEditor(initial) {
  let photo = safePhoto(initial)
  const input = $('#photoFile')
  const status = $('#photoStatus')
  const remove = $('#removePhoto')
  const save = $('#preferences button.primary')
  function refresh() {
    $('#photoPreview').innerHTML = avatarImage(photo) || '◉'
    remove.disabled = !photo
  }
  refresh()
  async function apply(file) {
    const previous = study.profile
    input.disabled = remove.disabled = save.disabled = true
    try {
      const next = file ? await plumImageData(file, true) : ''
      if (!input.isConnected) return
      study.profile = {...previous, photo:next}
      if (!await persistStudy()) {
        study.profile = previous
        status.textContent = 'Could not save your photo. Try freeing some local space.'
        return
      }
      photo = next
      accountLabel()
      status.textContent = photo ? 'Profile photo saved.' : 'Profile photo removed.'
    } catch(error) {
      status.textContent = error.message
    } finally {
      input.disabled = save.disabled = false
      if (input.isConnected) refresh()
    }
  }
  remove.onclick = () => apply(null)
  input.onchange = () => {
    const file = input.files?.[0]
    input.value = ''
    if (file) apply(file)
  }
  return () => photo
}

function notebookTile(b) {
  const source = {YouTube:'YouTube', Files:'PDF / File', Screenshot:'Screenshot', Voice:'Recording', Text:'Text', Sample:'Sample'}[b.kind] || 'Notebook'
  const sourceIcon = b.kind === 'YouTube'
    ? '<svg viewBox="0 0 36 26" aria-hidden="true"><rect width="36" height="26" rx="8" fill="#d52539"/><path d="M15 6l11 7-11 7z" fill="white"/></svg>'
    : icon(b.kind)
  let color = 0
  for (const char of String(b.id)) color = (color * 31 + char.charCodeAt(0)) >>> 0
  return `<button class="notebookTile" data-id="${esc(b.id)}" title="${esc(b.title || 'Untitled notebook')}">
    <div class="notebookCover shade-${color % 5}">
      <span class="notebookSource">${sourceIcon}${source}</span>
      <h3>${esc(b.title || 'Untitled notebook')}</h3>
      ${b.star ? '<span class="notebookStar" aria-label="Starred">★</span>' : ''}
    </div>
    <span class="notebookMeta">${sections(b.lessons.length)} · ${b.lessons.flatMap(l => l.cards).length} cards${b.next !== undefined ? ' · In progress' : ''}</span>
  </button>`
}
