# Prévia do controle gerencial

Protótipo navegável (HTML único, sem login e sem banco) do controle gerencial,
usado para validar as telas antes de levá-las ao sistema. Nada é salvo: ao
recarregar a página tudo volta ao início.

Abra `controle-gerencial-previa.html` no navegador.

## O que tem
- **Carteira**: todos os projetos, compromissos, alertas e investidores.
- **Projeto (Gallery)**: resumo, espelho e vendas (INCC por venda e por parcela,
  dação com antecipação), recebimentos (composição do mês e fluxo por unidade),
  financiamentos (tranches, amortizações e data de quitação), obra e medições,
  realizado (lançamento manual), orçado × tendência e cenários.
- **Obra e medições**: configurar obra (orçamento, forma de medir, cronograma,
  conferência), lançar medição por eventos (formato PLS da Caixa) ou por %,
  relatório RAE e cronograma previsto.
- **Contratos, Investidores e Relatórios**.

## Dados
- `dados/gallery.json`: espelho, parcelas e realizado extraídos da modelagem do Gallery.
- `dados/pls-oak.json`: orçamento, eventos e cronograma extraídos da PLS do Oak
  (conferido com o RAE: 13ª medição R$ 788.314,10; acumulado R$ 11.380.493,45; 67,03%).
- Lucro, orçado, contratos, cenários, investidores e os outros projetos são fictícios.

## Como gerar de novo
```bash
python3 mockups.py      # gera gerado/carteira.html e gerado/projeto.html
python3 build.py        # monta controle-gerencial-previa.html (usa src/app/globals.css)
node testes/medicao.cjs # testes com Playwright
node testes/configurar-obra.cjs
```

## Excel do controle gerencial (proposta)
`excel/gera.py` gera as imagens em `excel/imagens/` com o desenho proposto da
planilha para o fundo (Dashboard, Painel, Vendidos, Financiamento, Medição PLS).
