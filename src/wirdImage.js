// يرسم الورد صورةً للحفظ والمشاركة: أبيات الربط ثم أبيات الورد، والشرح هامش في الأسفل.
// الرسم على canvas مباشرة ليظهر الخط العربي سليماً على كل المتصفحات، ومنها سفاري الجوال.

const WIDTH = 1080
const CARD_X = 44
const BLOCK_X = 70
const TEXT_X = 94 // حافة النص من الجهتين
const TEXT_WIDTH = WIDTH - TEXT_X * 2
const TEXT_START = WIDTH - TEXT_X // بداية السطر من اليمين
const CARD_TOP = 232

const NUMBER_COLUMN = 66 // تتسع لثلاثة أرقام
const VERSE_HEIGHT = 86
const VERSE_MAX_SIZE = 50
const SHATR_GAP = 36 // أقل مسافة بين الشطرين
const HEAD_HEIGHT = 58
const BLOCK_PADDING = 14
const BLOCK_GAP = 14

const NOTE_LINE = 53
const NOTE_GAP = 20
const GOLD_TEXT = '#8a6d2b'

// groups: [{ label, role: 'rabt' | 'wird', verses: [{ number, sadr, ajz, sharh }] }]
// الأرقام نصوص جاهزة للعرض، والهامش يضم شرح أبيات الورد دون أبيات الربط.
export async function drawWirdImage({ title, subtitle, groups }) {
  const css = getComputedStyle(document.documentElement)
  const color = (name) => css.getPropertyValue(name).trim()
  const display = color('--display')
  const body = color('--body')

  const verses = groups.flatMap((g) => g.verses)
  const notes = groups.filter((g) => g.role === 'wird').flatMap((g) => g.verses)

  const font = {
    title: `700 66px ${display}`,
    subtitle: `400 32px ${body}`,
    head: `600 27px ${body}`,
    badge: `700 25px ${body}`,
    number: `400 36px ${display}`,
    note: `400 32px ${body}`,
    footer: `700 36px ${display}`,
  }
  // لا يُرسم على canvas إلا خط محمَّل. وإن تعذّر تحميله رُسمت الصورة بالخط البديل كما في الصفحة.
  const sample = title + subtitle + verses.map((v) => v.number + v.sadr + v.ajz + v.sharh).join('')
  await Promise.allSettled(Object.values(font).map((f) => document.fonts.load(f, sample)))

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')

  // أكبر خط يتسع معه أطول بيت في سطر واحد
  ctx.font = `400 100px ${display}`
  const widest = Math.max(...verses.map((v) => ctx.measureText(v.sadr).width + ctx.measureText(v.ajz).width))
  const fit = ((TEXT_WIDTH - NUMBER_COLUMN - SHATR_GAP) / widest) * 100
  font.verse = `400 ${Math.min(VERSE_MAX_SIZE, Math.floor(fit))}px ${display}`

  ctx.font = font.note
  const noteLines = notes.map((v) => wrap(ctx, v.sharh, TEXT_WIDTH - NUMBER_COLUMN))

  const blockHeight = (g) => BLOCK_PADDING * 2 + HEAD_HEIGHT + g.verses.length * VERSE_HEIGHT
  const blocksHeight = groups.reduce((sum, g) => sum + blockHeight(g) + BLOCK_GAP, 0)
  const notesHeight = noteLines.reduce((sum, lines) => sum + lines.length * NOTE_LINE + NOTE_GAP, 0)
  const notesTop = CARD_TOP + 26 + blocksHeight + 46
  const cardBottom = notesTop + notesHeight + 16

  canvas.width = WIDTH
  canvas.height = cardBottom + 96
  ctx.direction = 'rtl' // بعد ضبط المقاس لأنه يعيد إعدادات الرسم

  const text = (str, x, y, f, fill, align = 'start') => {
    ctx.font = f
    ctx.fillStyle = fill
    ctx.textAlign = align
    ctx.fillText(str, x, y)
  }
  const box = (x, y, w, h, radius, { fill, stroke, dash = [] }) => {
    roundedPath(ctx, x, y, w, h, radius)
    ctx.fillStyle = fill
    ctx.fill()
    if (!stroke) return
    ctx.strokeStyle = stroke
    ctx.lineWidth = 3
    ctx.setLineDash(dash)
    ctx.stroke()
    ctx.setLineDash([])
  }

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height)
  sky.addColorStop(0, color('--sky-top'))
  sky.addColorStop(1, color('--sky-bottom'))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, WIDTH, canvas.height)

  text(title, WIDTH / 2, 102, font.title, color('--ink'), 'center')
  text(subtitle, WIDTH / 2, 160, font.subtitle, color('--ink-soft'), 'center')
  box(WIDTH / 2 - 45, 190, 90, 4, 2, { fill: color('--gold-real') })
  box(CARD_X, CARD_TOP, WIDTH - CARD_X * 2, cardBottom - CARD_TOP, 32, { fill: color('--paper') })

  let y = CARD_TOP + 26
  for (const g of groups) {
    const isWird = g.role === 'wird'
    box(BLOCK_X, y, WIDTH - BLOCK_X * 2, blockHeight(g), 24, isWird
      ? { fill: 'rgba(111, 176, 196, 0.3)', stroke: color('--feather') }
      : { fill: 'rgba(143, 198, 214, 0.13)', stroke: color('--cloud'), dash: [10, 8] })

    const headY = y + BLOCK_PADDING
    text(g.label, TEXT_START, headY + 38, font.head, color('--ink-soft'))
    const labelWidth = ctx.measureText(g.label).width
    const badge = isWird ? 'ورد الحفظ' : 'ربط'
    ctx.font = font.badge
    const badgeWidth = ctx.measureText(badge).width + 36
    const badgeX = TEXT_START - labelWidth - 18 - badgeWidth
    box(badgeX, headY + 6, badgeWidth, 44, 22, { fill: isWird ? color('--ink') : 'rgba(111, 176, 196, 0.28)' })
    text(badge, badgeX + badgeWidth / 2, headY + 37, font.badge, isWird ? '#fff' : color('--ink'), 'center')

    g.verses.forEach((v, i) => {
      const baseline = headY + HEAD_HEIGHT + i * VERSE_HEIGHT + 56
      text(v.number, TEXT_START, baseline, font.number, GOLD_TEXT)
      text(v.sadr, TEXT_START - NUMBER_COLUMN, baseline, font.verse, color('--ink'))
      text(v.ajz, TEXT_X, baseline, font.verse, color('--ink'), 'end')
    })
    y += blockHeight(g) + BLOCK_GAP
  }

  // الهامش: خط قصير كما في الكتب، ثم شرح كل بيت برقمه
  box(TEXT_START - 260, notesTop - 28, 260, 3, 1, { fill: color('--gold-real') })
  y = notesTop
  notes.forEach((v, i) => {
    text(v.number, TEXT_START, y + 38, font.number, GOLD_TEXT)
    for (const line of noteLines[i]) {
      text(line, TEXT_START - NUMBER_COLUMN, y + 38, font.note, color('--ink'))
      y += NOTE_LINE
    }
    y += NOTE_GAP
  })

  text('سماء الأدب', WIDTH / 2, cardBottom + 60, font.footer, color('--ink-soft'), 'center')

  // toBlob ينتظر فراغ المتصفح وقد يتأخر ثواني، أما toDataURL فيُنتج الملف نفسه فوراً
  const response = await fetch(canvas.toDataURL('image/png'))
  return response.blob()
}

function wrap(ctx, str, width) {
  const lines = []
  let line = ''
  for (const word of str.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  lines.push(line)
  return lines
}

// بديل roundRect الذي لا تدعمه المتصفحات الأقدم
function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
