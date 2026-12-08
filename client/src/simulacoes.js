// Avaliar um atendimento real: a mesma avaliação das simulações, sobre uma
// conversa de verdade. Em produção: aparece só no «O que vem aí» do início.
export const ATENDIMENTO_REAL = {
  nome: 'Avaliar atendimento real',
  resumo:
    'Suba a transcrição de uma ligação ou a conversa de WhatsApp de um atendimento de verdade e receba a mesma avaliação e o mesmo retorno escrito das simulações: o momento, o porquê e o como.',
};

// As simulações do Aura Simulações. Vendas é a primeira e a única aberta; as
// outras aparecem como "em produção", sem link, no fim do início.
export const SIMULACOES = [
  {
    id: 'vendas',
    nome: 'Simulação de vendas',
    curto: 'Vendas',
    status: 'disponivel',
    para: '/simulacoes',
    resumo:
      'Conversas com compradores de planos empresariais em três momentos do cliente: a ligação que ninguém pediu, a reunião de decisão e a renovação com reajuste. Por ligação, videochamada ou WhatsApp.',
  },
  {
    id: 'onboarding',
    nome: 'Simulação de onboarding',
    curto: 'Onboarding',
    status: 'em_producao',
    resumo:
      'Os primeiros dias de uma empresa cliente: implantação, carteirinhas, rede credenciada e as dúvidas da primeira semana do RH.',
  },
  {
    id: 'credenciamento',
    nome: 'Simulação de credenciamento',
    curto: 'Credenciamento',
    status: 'em_producao',
    resumo:
      'A negociação com clínicas, laboratórios e hospitais para entrar na rede: documentos, tabela, prazos e contrapartidas.',
  },
  {
    id: 'gestao',
    nome: 'Simulação de gestão de dados e equipe',
    curto: 'Gestão de dados e equipe',
    status: 'em_producao',
    resumo:
      'A liderança no dia a dia: ler os números do time, dar um retorno que mude o comportamento e conduzir a conversa difícil.',
  },
];

// ── Estado do vendedor, a partir da lista de /api/sessoes ─────────────────
// Conta só as simulações feitas pelo próprio vendedor: sem as de outras
// pessoas (o gestor recebe as de todos), sem a demonstração do «Como funciona»,
// sem o vendedor-IA e sem as da versão anterior.
export function minhasSimulacoes(lista, userId) {
  return (lista || []).filter((s) => s.userId === userId && !s.legado && !s.demo && s.modo !== 'avatar');
}

// Por comprador: quantas vezes foi feita, a última (qualquer situação) e a
// última com nota. A lista do servidor vem da mais recente para a mais antiga.
export function estadoPorComprador(lista, userId) {
  const mapa = {};
  for (const s of minhasSimulacoes(lista, userId)) {
    const e = mapa[s.compradorId] || (mapa[s.compradorId] = { feitas: 0, ultima: null, ultimaAvaliada: null, emAndamento: null });
    if (!e.ultima) e.ultima = s;
    if (s.status === 'em_andamento') { if (!e.emAndamento) e.emAndamento = s; continue; }
    e.feitas += 1;
    if (s.status === 'avaliada' && !e.ultimaAvaliada) e.ultimaAvaliada = s;
  }
  return mapa;
}

// Frase curta do estado do vendedor num comprador (cartões e caminho).
export function frasePorComprador(e) {
  if (!e) return 'Ainda não feita';
  const partes = [];
  if (e.emAndamento) partes.push('Em andamento');
  if (e.feitas > 0) partes.push(e.feitas === 1 ? 'Feita 1 vez' : `Feita ${e.feitas} vezes`);
  if (e.ultimaAvaliada && e.ultimaAvaliada.nota !== null && e.ultimaAvaliada.nota !== undefined) {
    partes.push(`última nota ${Math.round(e.ultimaAvaliada.nota)}`);
  }
  return partes.length ? partes.join(' · ') : 'Ainda não feita';
}

// O próximo passo do vendedor, pelos estados que o sistema já guarda.
// tipo: continuar | avaliar | aguardar | falhou | retorno | primeira
export function proximoPasso(lista, userId) {
  const minhas = minhasSimulacoes(lista, userId);
  const aberta = minhas.find((s) => s.status === 'em_andamento');
  if (aberta) return { tipo: 'continuar', sessao: aberta };
  const ultima = minhas[0];
  if (!ultima) return { tipo: 'primeira', sessao: null };
  if (ultima.status === 'encerrada') return { tipo: 'avaliar', sessao: ultima };
  if (ultima.status === 'avaliando') return { tipo: 'aguardar', sessao: ultima };
  if (ultima.status === 'erro_avaliacao') return { tipo: 'falhou', sessao: ultima };
  return { tipo: 'retorno', sessao: ultima };
}

// Retornos já abertos a partir do início, guardados neste navegador. Enquanto
// o servidor não marcar «lido», é o que permite trocar «Ler o retorno» por
// «Refazer» como ação principal.
const CHAVE_VISTOS = 'aura.retornosVistos';
export function retornoVisto(id) {
  try { return (JSON.parse(localStorage.getItem(CHAVE_VISTOS)) || []).includes(id); } catch { return false; }
}
export function marcarRetornoVisto(id) {
  try {
    const l = (JSON.parse(localStorage.getItem(CHAVE_VISTOS)) || []).filter((x) => x !== id);
    l.unshift(id);
    localStorage.setItem(CHAVE_VISTOS, JSON.stringify(l.slice(0, 50)));
  } catch { /* sem armazenamento: segue sem marcar */ }
}
