export const plural = (n, word) => {
  if (n === 1) return `${n} ${word}`
  if (/quiz$/i.test(word)) return `${n} ${word}zes`
  return `${n} ${word}${/(?:s|sh|ch|x|z)$/i.test(word) ? 'es' : 's'}`
}
