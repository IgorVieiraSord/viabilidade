const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
export const brl = (v: number) => brl0.format(v).replace("-", "−");
export const pct = (v: number | null | undefined, casas = 1) =>
  v === null || v === undefined || !isFinite(v) ? "—" : (v * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }).replace("-", "−") + "%";
export const n = (v: number) => num.format(v);
export function curto(v: number) {
  const a = Math.abs(v), s = v < 0 ? "−" : "";
  if (a >= 1e6) return `${s}R$ ${num.format(Math.round(a / 1e5) / 10)} mi`;
  if (a >= 1e3) return `${s}R$ ${Math.round(a / 1e3)} mil`;
  return `${s}R$ ${Math.round(a)}`;
}
export function mesData(dataBase: string, m: number) {
  const [y, mo] = dataBase.split("-").map(Number);
  const d = new Date(y, mo - 1 + m, 1);
  return d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(". de ", "/").replace(" de ", "/");
}
