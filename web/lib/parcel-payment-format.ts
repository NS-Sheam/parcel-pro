export function formatBDT(amountBDT: number): string {
  return `৳${amountBDT.toFixed(2)}`;
}

export function formatPoishaAsBDT(amountPoisha: number): string {
  return `৳${(amountPoisha / 100).toFixed(2)}`;
}

export function formatWeight(weightGrams: number): string {
  if (weightGrams >= 1000) {
    return `${(weightGrams / 1000).toFixed(2).replace(/\.00$/, '')} kg`;
  }
  return `${weightGrams} g`;
}
