// One complete traversal. Keep each ace with its monster and use descending ranks.
export const route = ('D10 SK SQ SJ S10 S9 S8 S7 S6 S5 S4 S3 S2 H10 D9 ' +
  'CK CQ CJ C10 C9 C8 C7 C6 C5 C4 C3 C2 HA SA H9 DA CA D3 ' +
  'HQ H2 H3 DQ H4 H5 HK D2 D4 DK D5 D6 D7 D8 H6 H7 HJ DJ H8').split(' ')
export const steps = route.slice(0, -1).flatMap((card, i) => {
  const action = ['D2', 'D5'].includes(card) ? { card, insteadOf: route[i + 1] } : { card }
  return (i && i % 3 === 0) || card === 'DJ' ? ['draw', action] : [action]
})
steps.push('draw')
