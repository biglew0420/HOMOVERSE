const BAG = [
  'diamond', 'diamond', 'diamond', 'diamond',
  'crown', 'crown', 'crown',
  'hmark',
  'champagne', 'champagne',
];

const BASE_PAY = { hmark: 10, crown: 8, diamond: 6 };

function cap(amount) {
  return Math.max(0, Math.min(20, Math.round(amount)));
}

export function drawSymbol(random = Math.random) {
  const index = Math.min(BAG.length - 1, Math.floor(random() * BAG.length));
  return BAG[index];
}

export function drawReels(random = Math.random) {
  return [drawSymbol(random), drawSymbol(random), drawSymbol(random)];
}

export function resolveSpin(reels) {
  const [a, b, c] = reels;
  const glasses = reels.filter((id) => id === 'champagne').length;
  if (glasses === 3) {
    const amount = cap(10 * 2);
    return { amount, detail: `Three champagnes: ${amount}` };
  }
  if (glasses === 2) {
    const other = reels.find((id) => id !== 'champagne');
    const amount = cap((BASE_PAY[other] || 0) * 2);
    return { amount, detail: amount > 0 ? `Champagne feature: ${amount}` : 'No win' };
  }
  if (a === b && b === c && a !== 'champagne') {
    const amount = cap(BASE_PAY[a] || 0);
    return { amount, detail: `Three of a kind: ${amount}` };
  }
  return { amount: 0, detail: 'No win' };
}

export function spinOnce(random = Math.random) {
  const reels = drawReels(random);
  const resolved = resolveSpin(reels);
  return { reels, amount: resolved.amount, detail: resolved.detail };
}
