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
  /** Valor de avaliação da unidade pela Caixa (MCMV / Apoio à Produção) */
  avaliacao: number;
}

export interface ParcelaData {
  /** ISO yyyy-mm-dd */
  data: string;
  valor: number;
}

export type Curva =
  | "Curva de vendas" | "Curva de recebíveis" | "Curva de obra" | "Linear lançamento→entrega" | "Linear assinatura→entrega"
  | "No lançamento" | "No RI" | "Na entrega" | "Na assinatura (mês 0)" | "Na liberação retenção"
  | "Tabela Terreno" | "Tabela Comissão compra" | "Tabela Outorga";

export const LINHAS_CUSTO = [
  "terreno", "permutaFinanceira", "comissaoCompra", "outorga", "projetos", "obra", "retencao", "admObra", "contingencia",
  "comissaoImob", "premiacao", "mktInstitucional", "mktProduto", "maquete", "stand", "manutStand",
  "taxaIncorporacao", "adm", "incorporacao", "impostos",
] as const;
export type LinhaCusto = (typeof LINHAS_CUSTO)[number];

export interface ConfigLinha {
  curva: Curva;
  /** a estimativa por percentual entra no cálculo? (os itens da linha sempre somam) */
  incide: boolean;
  /** legado das planilhas: a linha é só a soma dos itens */
  detalhado?: boolean;
}

export type Funding = "Plano Empresário" | "Apoio à Produção" | "MCMV / FGTS" | "CRI" | "Investidores" | "Nenhum";

export interface AjusteUnidade {
  codigo: string;
  tipo: "Venda Normal" | "SCP";
  /** recebimento informado por mês do projeto (índice = mês) */
  valores: number[];
}

export type FormaCalculo = "fixo" | "qtd" | "pct";
export type BaseCalculo = "vgvVenda" | "vgvBruto" | "custoObra" | "recebimentos" | "valorTerreno";
export type CorrecaoItem = "nenhuma" | "dataBase" | "obras" | "custoObra";

export interface ItemCusto {
  /** linha da viabilidade (subgrupo) a que o item pertence */
  linha: LinhaCusto | "naoPrevistos";
  id?: string;
  cod: string;
  nome: string;
  /** valor fixo (forma "fixo", ou itens antigos) */
  valor: number;
  /** como o total é calculado (padrão: valor fixo) */
  forma?: FormaCalculo;
  qtd?: number;
  unitario?: number;
  unidade?: string;
  pct?: number;
  base?: BaseCalculo;
  /** etapa do cronograma (nome) a partir da qual é pago */
  marco: Marco | string;
  mesesAposMarco: number;
  parcelas: number;
  /** em vez de etapa + parcelas, distribui o total por uma curva */
  curva?: Curva | null;
  incide?: boolean;
  correcao?: CorrecaoItem;
  responsavel?: string;
  conta?: string;
}

export interface ViabilidadeInput {
  dataBase: string;
  terreno: {
    comissaoPct: number;
    valorReferencia: number;
    comissaoForma: "Dinheiro" | "Unidades";
    iptuMensal: number;
    itbiPct: number;
    /** ITBI e registro em R$ (se informado, substitui o %) */
    itbiValor: number | null;
    pagaDinheiro: boolean;
    permutaFisica: boolean;
    permutaFinanceira: boolean;
    permutaFinanceiraPctVgv: number;
    parcelasDinheiro: ParcelaData[];
    comissaoParcelas: number;
    comissaoPrimeiraData: string | null;
    correcaoDinheiro: Correcao;
    marcoCorrecaoDinheiro: Marco | null;
    correcaoComissao: Correcao;
    marcoCorrecaoComissao: Marco | null;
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
    /** % do preço recebido durante a obra / no repasse (base do ajuste por unidade) */
    pctRecebidoObra: number;
    pctRecebidoRepasse: number;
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
    /** Unidades vendidas por mês do projeto (índice 0 = mês 1), usado no modo Velocidade */
    gradeVendas: number[];
    /** Cenários: 1 = ritmo da premissa; 1,25 = 25% mais rápido; 0,75 = 25% mais lento */
    fatorVelocidade?: number;
    /** Data de venda personalizada por código de unidade (ex.: "1-101" → "2027-03-01") */
    datasVendaCustom: Record<string, string>;
  };
  incorporacao: {
    taxaIncorporacao: number;
    adm: number;
    incorporacao: number;
    impostos: number;
    projetos: number;
    tmaAnual: number;
    funding: Funding;
    modalidade: "Com reembolso" | "Sem reembolso";
    pctFinanciado: number;
    indexador: "CDI" | "TR" | "IPCA" | "IGP-M" | "Pré-Fixado" | "" | null;
    spread: number;
    correcaoPosHabitese: number;
    pctRecursoProprio: number;
    /** MCMV / Apoio: antecipa parte da obra no início */
    antecipacao: boolean;
    pctAntecipada: number;
    /** MCMV / Apoio: % da avaliação financiada pela Caixa */
    pctAvaliacaoFinanciada: number;
    marcos: {
      projetoPrefeitura: number;
      alvara: number;
      ri: number;
      lancamento: number;
      assinaturaPJ: number;
      inicioObras: number;
    };
    outorga: ParcelaData[];
    /** Cronograma com predecessoras. Se ausente, usa a corrente fixa de `marcos`. */
    cronograma?: EtapaCronograma[];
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
    linhas: Record<LinhaCusto, ConfigLinha>;
    itens: ItemCusto[];
  };
  /** Cenários comparados com a premissa base (otimista, pessimista…) */
  cenarios?: Cenario[];
  /** Participantes e rateio do fluxo entre eles */
  socios?: Socios;
  /** Ajuste de fluxo por unidade (SCP / venda personalizada) */
  ajustes: AjusteUnidade[];
}

export interface Cenario {
  nome: string;
  /** variação do preço de venda (0,05 = +5%) */
  preco: number;
  /** variação do custo de obra */
  custoObra: number;
  /** ritmo de vendas (1 = igual à premissa) */
  velocidade: number;
  /** meses de atraso no lançamento (empurra obra e entrega) */
  atraso: number;
}

export const GRUPOS_RATEIO = ["receita", "financiamento", "terreno", "obra", "projetos", "comercial", "incorporacao", "impostos"] as const;
export type GrupoRateio = (typeof GRUPOS_RATEIO)[number];
export interface Socios {
  nomes: string[];
  /** fração de cada grupo que cabe a cada participante (mesma ordem de `nomes`) */
  rateio: Record<GrupoRateio, number[]>;
}

export interface EtapaCronograma {
  id: string;
  nome: string;
  /** id da etapa da qual esta depende (null só na assinatura) */
  pred: string | null;
  /** meses depois da predecessora (pode ser negativo) */
  meses: number;
}
