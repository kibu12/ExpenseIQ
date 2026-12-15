export function rupeesToPaise(value) {
  const text = String(value).trim()
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(paise) && paise > 0 ? paise : null
}

export function paiseToRupees(paise) {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError('Paise amount must be a safe integer.')
  }
  const absolute = Math.abs(paise)
  const whole = Math.floor(absolute / 100)
  const fraction = String(absolute % 100).padStart(2, '0')
  const wholeText = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(whole)
  return `${paise < 0 ? '-' : ''}${wholeText}.${fraction}`
}

export function formatCurrency(paise) {
  if (!Number.isSafeInteger(paise)) {
    throw new RangeError('Paise amount must be a safe integer.')
  }
  return paise < 0
    ? `-₹${paiseToRupees(Math.abs(paise))}`
    : `₹${paiseToRupees(paise)}`
}
