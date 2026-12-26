// Pure numeric-to-words helper (standalone, zero external deps)
const ord = 'ZERO ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE TEN ELEVEN TWELVE THIRTEEN FOURTEEN FIFTEEN SIXTEEN SEVENTEEN EIGHTEEN NINETEEN'.split(' ');
const tens = 'ZERO TEN TWENTY THIRTY FORTY FIFTY SIXTY SEVENTY EIGHTY NINETY'.split(' ');
function numwords(n) {
  n = Math.floor(Number(n) || 0);
  if (n < 0) return 'MINUS ' + numwords(-n);
  for (const [v, l] of [[1000000, 'MILLION'], [1000, 'THOUSAND'], [100, 'HUNDRED']]) {
    if (n >= v) return numwords(Math.floor(n / v)) + ' ' + l + (n % v ? ' ' + numwords(n % v) : '');
  }
  return n < 20 ? ord[n] : tens[Math.floor(n / 10)] + (n % 10 ? '-' + ord[n % 10] : '');
}
