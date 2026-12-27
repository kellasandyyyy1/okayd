const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })

export function formatPeso(amount: number) {
  return peso.format(amount)
}
