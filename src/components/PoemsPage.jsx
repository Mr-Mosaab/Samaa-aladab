import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { POEMS } from '../poems'
import { drawWirdImage } from '../wirdImage'
import { Masthead, Modal, Spinner } from './Shared'

const PER_WIRD = 3 // أبيات الورد
const LINK_AWRAD = 2 // أوراد الربط السابقة

const ar = (n) => n.toLocaleString('ar-EG')

export default function PoemsPage({ notify }) {
  const [poemId, setPoemId] = useState(POEMS[0].id)
  const poem = POEMS.find((p) => p.id === poemId)

  return (
    <div className="app-shell">
      <Masthead tagline="القصائد وشروحها" />

      <div className="card">
        <h2>اختر القصيدة</h2>
        <p className="subtle">اضغط على أي بيت لإظهار شرحه، واضغط عليه مرة أخرى لإخفائه.</p>
        <select className="select" value={poemId} onChange={(e) => setPoemId(e.target.value)} aria-label="القصيدة">
          {POEMS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <PoemLoader key={poem.id} poem={poem} notify={notify} />
    </div>
  )
}

function PoemLoader({ poem, notify }) {
  const [content, setContent] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    poem.load()
      .then((file) => { if (active) setContent(file.default) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [poem])

  if (failed) return <p className="error-text">تعذّر تحميل القصيدة. تحقق من الاتصال ثم أعد فتح الصفحة.</p>
  if (!content) return <Spinner />
  return <PoemReader poem={poem} verses={content.verses} sources={content.sources} notify={notify} />
}

function PoemReader({ poem, verses, sources, notify }) {
  // current: رقم الورد المحدد، و٠ تعني القصيدة كاملة بلا تحديد
  const [view, setView] = useState({ current: 0, withRabt: true, focusOn: false })
  const { current, withRabt, focusOn } = view
  const [image, setImage] = useState(null) // صورة الورد المعروضة: { url, file }
  const [drawing, setDrawing] = useState(false)
  const count = Math.ceil(verses.length / PER_WIRD)
  const awrad = Array.from({ length: count }, (_, i) => i + 1)
  const versesOf = (w) => {
    const from = (w - 1) * PER_WIRD
    return verses.slice(from, from + PER_WIRD).map((v, i) => ({ ...v, number: from + i + 1 }))
  }

  // الربط يسبق الورد المحدد بوردين، والورد الأول لا ربط له
  const roleOf = (w) => {
    if (!current) return null
    if (w === current) return 'wird'
    if (withRabt && w < current && w >= current - LINK_AWRAD) return 'rabt'
    return 'dim'
  }

  const update = (change, scroll) => {
    const next = { ...view, ...change }
    // نرسم التغيير أولاً لأن التركيز يخفي أبياتاً ويغيّر مواضع البقية
    flushSync(() => setView(next))
    if (!scroll || !next.current) return
    const first = next.withRabt ? Math.max(1, next.current - LINK_AWRAD) : next.current
    document.getElementById(`wird-${first}`).scrollIntoView({ block: 'start' })
  }

  // الصورة تطابق المعروض: الورد المحدد مع أبيات ربطه ما دام زر الربط مفعّلاً
  const makeImage = async () => {
    setDrawing(true)
    try {
      const numbers = versesOf(current).map((v) => ar(v.number))
      const range = numbers.length > 1 ? `الأبيات ${numbers[0]}–${numbers.at(-1)}` : `البيت ${numbers[0]}`
      const blob = await drawWirdImage({
        title: poem.name,
        subtitle: `الورد ${ar(current)} · ${range}`,
        groups: awrad.filter((w) => ['rabt', 'wird'].includes(roleOf(w))).map((w) => ({
          label: `الورد ${ar(w)}`,
          role: roleOf(w),
          verses: versesOf(w).map((v) => ({ ...v, number: ar(v.number) })),
        })),
      })
      const file = new File([blob], `${poem.name} - الورد ${ar(current)}.png`, { type: blob.type })
      setImage({ file, url: URL.createObjectURL(file) })
    } catch {
      notify('تعذّر إنشاء الصورة')
    }
    setDrawing(false)
  }

  const closeImage = () => {
    URL.revokeObjectURL(image.url)
    setImage(null)
  }

  return (
    <>
      <div className="wird-bar" role="group" aria-label="اختيار الورد">
        <button className="step" aria-label="الورد السابق" disabled={current <= 1} onClick={() => update({ current: current - 1 }, true)}>
          <Icon d="M9 5l7 7-7 7" />
        </button>
        <select className="select" aria-label="الورد" value={current} onChange={(e) => update({ current: Number(e.target.value) }, true)}>
          <option value={0}>بلا تحديد</option>
          {awrad.map((w) => <option key={w} value={w}>الورد {ar(w)}</option>)}
        </select>
        <button className="step" aria-label="الورد التالي" disabled={current >= count} onClick={() => update({ current: current + 1 }, true)}>
          <Icon d="M15 5l-7 7 7 7" />
        </button>
        <button className="toggle image-btn" aria-label="استخراج الورد في صورة" title="استخراج الورد في صورة" disabled={!current || drawing} onClick={makeImage}>
          <Icon d="M12 4v11M7 10l5 5 5-5M5 20h14" />
          <span className="image-btn-label">صورة</span>
        </button>
        <div className="toggles">
          <Toggle on={withRabt} disabled={!current} onClick={() => update({ withRabt: !withRabt }, focusOn)}>أبيات الربط</Toggle>
          <Toggle on={focusOn} disabled={!current} onClick={() => update({ focusOn: !focusOn }, true)}>التركيز على الورد</Toggle>
        </div>
      </div>

      <div className={`card poem ${focusOn ? 'focus-on' : ''}`}>
        <div className="poem-title">
          <h2>{poem.name}</h2>
          <span>{poem.bahr}</span>
        </div>
        {awrad.map((w) => {
          const role = roleOf(w)
          return (
            <section key={w} id={`wird-${w}`} className={`wird ${role ? `is-${role}` : ''}`}>
              <button className="wird-head" onClick={() => update({ current: w }, focusOn)}>
                <span>الورد {ar(w)}</span>
                {role === 'wird' && <span className="badge badge-wird">ورد الحفظ</span>}
                {role === 'rabt' && <span className="badge badge-rabt">ربط</span>}
              </button>
              {versesOf(w).map((v) => <Verse key={v.number} verse={v} />)}
            </section>
          )
        })}
      </div>

      {sources && <p className="notice">المصادر: {sources}.</p>}

      {image && <WirdImageModal image={image} onClose={closeImage} notify={notify} />}
    </>
  )
}

function WirdImageModal({ image, onClose, notify }) {
  const canShare = navigator.canShare?.({ files: [image.file] })

  const share = async () => {
    try {
      await navigator.share({ files: [image.file] })
    } catch (error) {
      // AbortError: أغلق المستخدم نافذة المشاركة
      if (error.name !== 'AbortError') notify('تعذّرت المشاركة')
    }
  }

  return (
    <Modal title="صورة الورد" onClose={onClose}>
      <div className="wird-image" tabIndex={0} role="group" aria-label="معاينة الصورة">
        <img src={image.url} alt={image.file.name.replace('.png', '')} />
      </div>
      <div className="btn-row">
        <button className="btn btn-ghost" onClick={onClose}>إغلاق</button>
        {canShare && <button className="btn btn-ghost" onClick={share}>مشاركة</button>}
        <a className="btn btn-primary" href={image.url} download={image.file.name}>تنزيل</a>
      </div>
    </Modal>
  )
}

function Verse({ verse }) {
  const [open, setOpen] = useState(false)
  const { number } = verse
  const sharhId = `sharh-${number}`
  return (
    <div className="verse">
      <button className="verse-btn" aria-expanded={open} aria-controls={sharhId} onClick={() => setOpen(!open)}>
        <span className="num">{ar(number)}</span>
        <span className="bayt">
          <span className="shatr">{verse.sadr}</span>
          <span className="shatr">{verse.ajz}</span>
        </span>
      </button>
      <div className="sharh" id={sharhId} hidden={!open}>
        <strong>شرح البيت {ar(number)}</strong>
        {verse.sharh}
      </div>
    </div>
  )
}

function Toggle({ on, disabled, onClick, children }) {
  return (
    <button className="toggle" aria-pressed={on} disabled={disabled} onClick={onClick}>
      <span className="box" aria-hidden="true">✓</span>
      {children}
    </button>
  )
}

function Icon({ d }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
