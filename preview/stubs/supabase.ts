// Substitui o Supabase na prévia: grava no navegador (localStorage).
const K = "viab-preview-versoes";
export const lerVersoes = () => { try { return JSON.parse(localStorage.getItem(K) || "null"); } catch { return null; } };
export const gravarVersoes = (v: unknown) => { try { localStorage.setItem(K, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
type V = { id: string; numero: number; status: string; entradas: unknown; resumo: unknown; aprovada_em: string | null; observacao: string | null };
export const supabaseBrowser = () => ({
  from: () => ({
    update: (dados: Partial<V>) => ({
      eq: async (_c: string, id: string) => {
        const vs: V[] = lerVersoes() ?? [];
        gravarVersoes(vs.map((v) => (v.id === id ? { ...v, ...dados } : v)));
        return { error: null };
      },
    }),
  }),
  rpc: async (_f: string, a: { v: string; obs: string | null }) => {
    const vs: V[] = lerVersoes() ?? [];
    const r = vs.find((v) => v.id === a.v)!;
    const novo = { ...r, id: crypto.randomUUID(), numero: r.numero + 1, status: "rascunho", aprovada_em: null, observacao: null };
    gravarVersoes([...vs.map((v) => (v.id === a.v ? { ...v, status: "aprovada", aprovada_em: new Date().toISOString(), observacao: a.obs } : v)), novo]);
    return { error: null };
  },
});
