// Opt-in rankings for one fixed reference. Nothing is sent until Rank one run is pressed,
// and only the finished totals leave the tab. The rules mirror src/exercise.ts.
const reference = 'blue river'
const unitCount = Array.from(reference).length
const lifetime = 120_000
const receiptPattern = /^[a-f0-9]{64}$/

const $ = id => document.getElementById(id)
const rank = $('rank')
const refresh = $('refresh')
const typing = $('typing')
const finish = $('finish')
const upload = $('upload')
const places = $('places')
const boardStatus = $('board-status')
const receipts = $('receipts')
const receipt = $('receipt')
const removed = $('removed')

let ticket
let startedAt
let reading = 0

async function api(path, body) {
  const response = await fetch(`/api/${path}`, {
    credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(5000),
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  if (!response.ok) throw new Error('Unavailable')
  return response.json()
}

async function loadBoard() {
  const current = ++reading
  places.replaceChildren()
  boardStatus.textContent = 'Checking rankings…'
  try {
    const list = await api('board')
    if (current !== reading) return
    boardStatus.textContent = list.length ? '' : 'No results yet.'
    for (const place of list) {
      const item = document.createElement('li')
      item.textContent = `${place.alias} · ${place.score}`
      places.append(item)
    }
  } catch {
    if (current === reading) boardStatus.textContent = 'Rankings unavailable.'
  }
}

function resetRun() {
  ticket = undefined
  startedAt = undefined
  typing.value = ''
  typing.disabled = true
  finish.disabled = true
  rank.textContent = 'Rank one run'
  rank.disabled = false
}

rank.addEventListener('click', async () => {
  if (ticket) {
    resetRun()
    upload.textContent = 'Ranking canceled. This run stays private.'
    return
  }
  rank.disabled = true
  upload.textContent = 'Requesting a ranked start…'
  try {
    const started = await api('start', {})
    if (typeof started.ticket !== 'string') throw new Error('Unavailable')
    ticket = started.ticket
    rank.textContent = 'Cancel ranking'
    rank.disabled = false
    typing.disabled = false
    typing.focus()
    upload.textContent = `Type ${reference} now. Finish within two minutes or cancel to keep this run private.`
  } catch {
    rank.disabled = false
    upload.textContent = 'Rankings unavailable. You can still practice.'
  }
})

typing.addEventListener('input', () => {
  if (startedAt === undefined) startedAt = performance.now()
  finish.disabled = !typing.value
})

finish.addEventListener('click', async () => {
  if (!ticket || startedAt === undefined) return
  // Count final code points only, as the local check does.
  const entered = Array.from(typing.value)
  const expected = Array.from(reference)
  const totals = {
    entered: entered.length,
    matching: entered.filter((unit, index) => unit === expected[index]).length,
    elapsedMs: Math.round(performance.now() - startedAt),
  }
  const current = ticket
  resetRun()
  if (totals.entered !== unitCount || totals.elapsedMs >= lifetime) {
    upload.textContent = `Not submitted. Type exactly ${unitCount} characters and finish within two minutes.`
    return
  }
  upload.textContent = 'Submitting…'
  try {
    const result = await api('finish', { ticket: current, ...totals })
    if (!receiptPattern.test(result.receipt) || !result.alias || !Number.isInteger(result.score)) throw new Error()
    const item = document.createElement('li')
    const code = document.createElement('code')
    code.textContent = result.receipt
    item.append(`${result.alias}: `, code)
    receipts.append(item)
    upload.textContent = `Posted ${result.score} as ${result.alias}. Keep the private receipt below for removal.`
    void loadBoard()
  } catch {
    upload.textContent = 'Ranking not confirmed. Check the board or try another run.'
  }
})

refresh.addEventListener('click', loadBoard)

$('remove').addEventListener('click', async () => {
  const value = receipt.value.trim()
  if (!receiptPattern.test(value)) {
    removed.textContent = 'Enter a 64-character receipt using only 0–9 and a–f.'
    return
  }
  removed.textContent = 'Removing…'
  try {
    const result = await api('remove', { receipt: value })
    if (!result.ok) throw new Error()
    receipt.value = ''
    for (const item of receipts.querySelectorAll('li')) {
      if (item.querySelector('code')?.textContent === value) item.remove()
    }
    removed.textContent = 'Removed any matching result.'
    void loadBoard()
  } catch {
    removed.textContent = 'Removal not confirmed. Check your receipt and try again.'
  }
})

$('reference').textContent = reference

// The page is unlinked until rankings are open, so a closed site shows only this message.
try {
  const status = await api('status')
  if (status.ranking === true) {
    $('availability').textContent = 'Opt-in rankings'
    $('ranked').hidden = false
    void loadBoard()
  } else {
    $('availability').textContent = 'Rankings are not open yet.'
  }
} catch {
  $('availability').textContent = 'Rankings are not available right now.'
}
