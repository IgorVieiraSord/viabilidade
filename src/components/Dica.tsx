"use client";
import { useState } from "react";

/** Mês sob o cursor (ou o dedo) num gráfico com eixo X de meses. */
export function useMesSobCursor(indice: (x: number) => number | null) {
  const [m, setM] = useState<number | null>(null);
  const props = {
    onPointerMove: (ev: React.PointerEvent<SVGSVGElement>) => { const r = ev.currentTarget.getBoundingClientRect(); setM(indice(ev.clientX - r.left)); },
    onPointerLeave: () => setM(null),
    style: { touchAction: "pan-y" as const },
  };
  return { m, props };
}

/** Caixinha com os valores do ponto, posicionada sobre o gráfico. */
export function Dica({ x, y, largura, titulo, linhas }: { x: number; y: number; largura: number; titulo: string; linhas: [string, string, string?][] }) {
  const lado = x > largura * 0.6 ? "esq" : "dir";
  return (
    <div className={"dica " + lado} style={{ left: x, top: y }} role="status">
      <b>{titulo}</b>
      {linhas.map(([k, v, cor]) => <span key={k}>{cor && <i style={{ background: cor }} />}{k}<em>{v}</em></span>)}
    </div>
  );
}
