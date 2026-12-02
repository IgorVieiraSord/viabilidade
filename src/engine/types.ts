// Tipos de entrada do motor de viabilidade de incorporação.
// Espelham as abas 1.1 a 1.6 da planilha "VIABILIDADE - CONTROLE GERENCIAL".

export type Correcao = "Sem correção" | "Correção padrão" | "Personalizada";

export type Marco =
  | "Assinatura (data-base)"
  | "Projeto na prefeitura"
  | "Alvará"
  | "RI"
  | "Lançamento"
  | "Assinatura PJ"
  | "Início de obras"
  | "Entrega";

export interface Tipologia {
  torre: string | number;
  nome: string;
  pavimentos: number;
  unPorPav: number;
  areaPrivativa: number;
  precoM2: number;
  vagasPorUn: number;
  /** A tipologia entra na permuta física? */
  permuta: boolean;
  qtdPermuta: number;
  /** Unidades dadas como comissão de compra do terreno */
  qtdComissao: number;
}

export interface ParcelaData {
  /** ISO yyyy-mm-dd */
  data: string;
  valor: number;
}

export interface ItemCusto {
  cod: string;
  nome: string;
  valor: number;
  marco: Marco;
  mesesAposMarco: number;
  parcelas: number;
  /** linha da planilha (1.5) a que pertence o item, usada para agrupar */
  row?: number;
}

export interface ViabilidadeInput {
  dataBase: string;
  terreno: {
    comissaoPct: number;
    valorReferencia: number;
    comissaoForma: "Dinheiro" | "Unidades";
    iptuMensal: number;
    itbiPct: number;
    pagaDinheiro: boolean;
    permutaFisica: boolean;
    permutaFinanceira: boolean;
    permutaFinanceiraPctVgv: number;
    parcelasDinheiro: ParcelaData[];
    comissaoParcelas: number;
    comissaoPrimeiraData: string | null;
    correcaoDinheiro: Correcao;
    correcaoComissao: Correcao;
  };
  comercial: {
    tipologias: Tipologia[];
    precoRefM2: number;
    correcaoVgv: Correcao;
    marcoCorrecaoVgv: Marco;
    pctAteInicioObra: number;
    pctDuranteObra: number;
    pctPosEntrega: number;
    mesesVendaPosEntrega: number;
    repasseMesesAposHabitese: number;
    ato: number;
    mensais: number;
    anuais: number;
    nAnuais: number;
    comissaoImob: number;
    mktInstitucional: number;
    mktProduto: number;
    premiacao: number;
    maquete: number;
    stand: number;
    manutStand: number;
    modoVendas: "Curva" | "Velocidade";
  };
  incorporacao: {
    taxaIncorporacao: number;
    adm: number;
    incorporacao: number;
    impostos: number;
    projetos: number;
    tmaAnual: number;
    funding: string;
    modalidade: "Com reembolso" | "Sem reembolso";
    pctFinanciado: number;
    indexador: "CDI" | "TR" | "IPCA" | "IGP-M" | "Pré-Fixado" | "" | null;
    spread: number;
    correcaoPosHabitese: number;
    pctRecursoProprio: number;
    marcos: {
      projetoPrefeitura: number;
      alvara: number;
      ri: number;
      lancamento: number;
      assinaturaPJ: number;
      inicioObras: number;
    };
    outorga: ParcelaData[];
  };
  construcao: {
    tipo: "Própria" | "Terceirizada";
    custoM2: number;
    fatorArea: number;
    taxaAdm: number;
    corrigirAdm: boolean;
    marcoCorrecaoAdm: Marco;
    contingencia: number;
    retencao: number;
    liberacaoRetencaoMeses: number;
    prazo: number;
    correcaoObra: Correcao;
    marcoCorrecaoObra: Marco;
    /** % por mês do projeto (índice = mês). null = usa a curva padrão */
    curvaPersonalizada: (number | null)[];
  };
  indices: {
    inccAtivo: boolean;
    /** INCC mensal por mês do projeto (índice 0 = mês 0) */
    inccMensal: number[];
    cdi: number;
    tr: number;
    ipca: number;
    igpm: number;
    pre: number;
  };
  custos: {
    itens: ItemCusto[];
    /** linhas da 1.5 em modo "Detalhado" (somam itens) */
    detalhado: Record<string, boolean>;
    /** linhas desligadas (Incide? = Não) */
    incide: Record<string, boolean>;
  };
}
