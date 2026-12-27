// One complete traversal. Keep each ace with its monster and use descending ranks.
export const route = ('D10 SK SQ SJ S10 S9 S8 S7 S6 S5 S4 S3 S2 H10 D9 ' +
  'CK CQ CJ C10 C9 C8 C7 C6 C5 C4 C3 C2 HA SA H9 DA CA D3 ' +
  'HQ H2 H3 DQ H4 H5 HK D2 D4 DK D5 H8 D7 D8 H6 H7 HJ DJ D6').split(' ')
const play = card => ({ card })
export const steps = route.slice(0, 39).flatMap((card, i) =>
  i && i % 3 === 0 ? ['draw', play(card)] : [play(card)])
// Both exchanged cards return at the end. Leave H8 for the final bonus.
steps.push(
  'draw', play('HK'), { card: 'D2', swap: true }, play('D5'), play('D4'),
  'draw', play('DK'), { card: 'H8', swap: true }, play('H6'), play('D7'),
  'draw', play('D8'), play('H7'), play('HJ'),
  'draw', play('D6'), play('D2'), play('DJ'), 'draw'
)
