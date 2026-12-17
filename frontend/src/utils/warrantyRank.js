// Shrink small samples towards neutral and use straight-line distance as a secondary signal.
export function recommend(stores, branches) {
  if (stores.length < 2 || !stores.every((_,i) => branches?.[i]?.total >= 5)) return null;
  const scored = stores.map(({km},i) => {
    const {positive,neutral,total} = branches[i];
    const quality = (positive + neutral/2 + 3)/(total + 6);
    return {i, score:0.65 * quality + 0.35 / (1 + km/5)};
  });
  return scored.sort((a,b)=>b.score-a.score)[0].i;
}
