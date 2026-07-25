function toNumber(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const moneyFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const timeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
})

export function formatNumber(value) {
  return moneyFormatter.format(toNumber(value))
}

export function formatUSD(value) {
  return `$${moneyFormatter.format(toNumber(value))} USD`
}

export function formatSYP(value) {
  return `${moneyFormatter.format(toNumber(value))} SYP`
}

export function formatDate(value) {
  if (!value) return '—'
  return dateFormatter.format(new Date(value))
}

export function formatDateTime(value) {
  if (!value) return '—'
  return dateTimeFormatter.format(new Date(value))
}

export function formatTime(value) {
  if (!value) return '—'
  return timeFormatter.format(new Date(value))
}
