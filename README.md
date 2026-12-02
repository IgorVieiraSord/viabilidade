# Viabilidade

Sistema de viabilidade e controle gerencial de incorporação imobiliária.

## Estado atual (fase 1)
- `src/engine/` — motor de viabilidade que reproduz a planilha *VIABILIDADE – CONTROLE GERENCIAL v3.5.1*
  (abas 1.1 a 1.10): unidades e fluxo do cliente, curvas, custos, INCC, Plano Empresário e indicadores.
- `tests/gabarito.test.ts` — compara o motor com a planilha **mês a mês, no centavo** (28 linhas do fluxo × 97 meses,
  131 unidades e todos os indicadores).
- `scripts/extract_fixture.py` — gera o gabarito a partir de uma planilha: `python3 -I scripts/extract_fixture.py planilha.xlsm tests/fixtures/x.json`

Ainda não suportado: vendas por velocidade (grade), funding MCMV/FGTS e Apoio à Produção (motor associativo),
ajustes por unidade (1.8). O controle gerencial (abas 2.x) entra nas fases 2 e 3.

```bash
npm install
npm test
```
