/** VPL com o primeiro fluxo no instante 0 (equivale a NPV(i; f1..fn) + f0 do Excel). */
export function npv(taxa: number, fluxos: number[]): number {
  return fluxos.reduce((acc, f, m) => acc + f / (1 + taxa) ** m, 0);
}

/** TIR por período. Newton a partir de 2% (como o IRR do Excel) e bissecção como reserva. */
export function irr(fluxos: number[], chute = 0.02): number | null {
  if (!fluxos.some((f) => f > 0) || !fluxos.some((f) => f < 0)) return null;
  let r = chute;
  for (let k = 0; k < 100; k++) {
    let v = 0, d = 0;
    fluxos.forEach((f, m) => { v += f / (1 + r) ** m; d -= (m * f) / (1 + r) ** (m + 1); });
    if (!isFinite(v) || !isFinite(d) || d === 0) break;
    const n = r - v / d;
    if (Math.abs(n - r) < 1e-12) return n;
    r = n;
    if (r <= -0.999) break;
  }
  let lo = -0.99, hi = 1;
  const f = (x: number) => npv(x, fluxos);
  for (let x = lo + 0.01; x <= hi; x += 0.01) if (f(lo) * f(x) <= 0) { hi = x; break; } else lo = x;
  if (f(lo) * f(hi) > 0) return null;
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}
