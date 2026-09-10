import i18n from '../i18n/index.js'

function toNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const moneyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

// Built per-call (not module-level consts) so they follow the app's current
// i18next language rather than the OS/browser default locale, and always
// force Western digits (0123...) via numberingSystem: 'latn' — otherwise the
// 'ar' locale renders Hindi-Indic digits (٠١٢٣...) on many systems/browsers.
function dateTimeFormatterFor(options) {
  const locale = i18n.language === 'ar' ? 'ar' : 'en-US'
  return new Intl.DateTimeFormat(locale, { ...options, numberingSystem: 'latn' })
}

// Amounts and phone numbers are left-to-right runs. Dropped raw into an
// Arabic (RTL) paragraph, the bidi algorithm reorders their edges: "$0 USD"
// displays as "USD $0" and "+963…" as "963…+". Wrapping each value in a
// Left-To-Right Isolate ... Pop Directional Isolate pair tells the browser
// to lay the run out on its own, LTR, and place the finished block
// according to the surrounding direction — which is exactly what we want,
// and is invisible in English.
const LRI = '⁦'
const PDI = '⁩'

/** Render `text` as a self-contained LTR run, safe inside RTL copy. */
function ltr(text) {
  return `${LRI}${text}${PDI}`
}

export function formatNumber(value) {
  return ltr(moneyFormatter.format(toNumber(value)))
}

// A non-breaking space, so an amount is never split across two lines: in a
// narrow table cell "0 SYP" was wrapping to "0" over "SYP", which reads as a
// missing value at a glance.
const NBSP = ' '

export function formatUSD(value) {
  return ltr(`${moneyFormatter.format(toNumber(value))}${NBSP}USD`)
}

export function formatSYP(value) {
  return ltr(`${moneyFormatter.format(toNumber(value))}${NBSP}SYP`)
}

/** Phone numbers keep their leading "+" on the left in any language. */
export function formatPhone(value) {
  if (!value) return '—'
  return ltr(String(value).trim())
}

export function formatDate(value) {
  if (!value) return '—'
  return dateTimeFormatterFor({ year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value))
}

export function formatDateTime(value) {
  if (!value) return '—'
  return dateTimeFormatterFor({
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function formatTime(value) {
  if (!value) return '—'
  return dateTimeFormatterFor({ hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}
