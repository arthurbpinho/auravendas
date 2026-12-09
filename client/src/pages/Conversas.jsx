import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { MODO_AVAL_ROTULO } from '../treino';
import '../ux/v2_historico.css';

export const STATUS_ROTULO = {
  em_andamento: 'Em andamento',
  encerrada: 'Aguardando avaliação',
  avaliando: 'Avaliando…',
  avaliada: 'Avaliada',
  erro_avaliacao: 'Falha na avaliação',
};

export function dataHora(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const FILTROS = [
  { id: 'minhas', rotulo: 'Minhas' },
  { id: 'assistidas', rotulo: 'Assistidas' },
  { id: 'todas', rotulo: 'Todas' },
];

const SITUACOES = [
  { id: '', rotulo: 'Todas as situações' },
  { id: 'em_andamento', rotulo: 'Em andamento' },
  { id: 'encerrada', rotulo: 'Aguardando avaliação' },
  { id: 'avaliada', rotulo: 'Avaliadas' },
  { id: 'erro_avaliacao', rotulo: 'Falha na avaliação' },
];

// Conversa assistida: a de exemplo e as do vendedor-IA. Não contam como tentativa.
const assistida = (s) => !!s.demo || !!s.perfil;
const temNota = (s) => s.nota !== null && s.nota !== undefined;
const maiuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function quemConversou(s) {
  if (s.legado) return 'Versão anterior';
  if (s.demo) return 'Conversa de exemplo';
  if (s.perfil) return `Vendedor-IA ${s.perfil.nome.toLowerCase()}`;
  return 'Conversa própria';
}

// A conversa ainda aberta do próprio vendedor volta para a conversa; as demais, para o resultado.
function destino(s, user) {
  const aberta = !s.legado && (s.status === 'em_andamento' || s.status === 'encerrada') && s.userId === user.id;
  return { href: aberta ? `/conversa/${s.id}` : `/conversas/${s.id}`, aberta };
}

// Número da tentativa (por vendedor e comprador) e a diferença de nota para a
// tentativa avaliada anterior no mesmo modo de avaliação (as escalas não se comparam entre modos).
function anotar(lista) {
  const extra = new Map();
  const contagem = new Map();
  const ultimaNota = new Map();
  [...lista].reverse().forEach((s) => {
    if (assistida(s)) return;
    const chave = `${s.userId}|${s.compradorId || s.compradorNome}`;
    const n = (contagem.get(chave) || 0) + 1;
    contagem.set(chave, n);
    let dif = null;
    if (temNota(s)) {
      const nota = Math.round(Number(s.nota));
      const chaveModo = `${chave}|${s.modoAval || 'geral'}`;
      if (ultimaNota.has(chaveModo)) dif = nota - ultimaNota.get(chaveModo);
      ultimaNota.set(chaveModo, nota);
    }
    extra.set(s.id, { tentativa: n, dif });
  });
  return extra;
}

// Data em cima, hora embaixo: a coluna fica estreita e a tabela cabe no computador.
function Data({ iso }) {
  if (!iso) return '—';
  const d = new Date(iso);
  return (
    <>
      <span className="v3h-dia">{d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
      <span className="v3h-sr">, </span>
      <span className="v3h-hora">{d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
    </>
  );
}

function Lupa() {
  return (
    <svg className="v3h-lupa" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
    </svg>
  );
}

// Histórico. O vendedor vê as próprias conversas; o gestor, as de toda a equipe.
// As conversas da bancada de testes ficam na bancada.
export default function Conversas({ user }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState(null);
  const [vendedor, setVendedor] = useState('');
  const [situacao, setSituacao] = useState('');
  const [busca, setBusca] = useState('');
  const isAdmin = user.role === 'admin';

  useEffect(() => {
    api.sessoes().then(setLista).catch((e) => setError(e.message));
  }, []);

  const temAssistidas = !!lista?.some(assistida);
  const temProprias = !!lista?.some((s) => !assistida(s));
  // Sem escolha, abre nas próprias; se só houver assistidas, mostra todas.
  const filtroAtivo = filtro || (temProprias ? 'minhas' : 'todas');

  const vendedores = useMemo(() => {
    if (!isAdmin || !lista) return [];
    const m = new Map();
    lista.forEach((s) => m.set(s.userId, s.vendedor));
    return [...m.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'pt-BR'));
  }, [lista, isAdmin]);

  const extra = useMemo(() => anotar(lista || []), [lista]);

  const filtrada = useMemo(() => {
    const termo = semAcento(busca.trim());
    return (lista || []).filter((s) => {
      if (filtroAtivo === 'minhas' && assistida(s)) return false;
      if (filtroAtivo === 'assistidas' && !assistida(s)) return false;
      if (vendedor && String(s.userId) !== vendedor) return false;
      if (situacao && s.status !== situacao && !(situacao === 'encerrada' && s.status === 'avaliando')) return false;
      if (termo) {
        const alvo = semAcento([s.compradorNome, s.vendedor, s.tipo, s.canalNome, quemConversou(s)].join(' '));
        if (!alvo.includes(termo)) return false;
      }
      return true;
    });
  }, [lista, filtroAtivo, vendedor, situacao, busca]);

  const refinado = !!(busca.trim() || situacao || vendedor);
  function limpar() { setBusca(''); setSituacao(''); setVendedor(''); }

  return (
    <div className="historico v3-historico">
      <div className="page-header">
        <div className="eyebrow">Histórico</div>
        <h2>{isAdmin ? <>Retornos da <span className="accent">equipe</span></> : <>Meus <span className="accent">retornos</span></>}</h2>
        <p>Da mais recente para a mais antiga. Cada conversa guarda o retorno escrito, a avaliação e a transcrição.</p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error">{error}</div>}

      {!lista && !error && (
        <div className="v3h-card v3h-estado" role="status">
          <span className="spinner spinner-sm" aria-hidden="true" /> <span>Carregando o histórico…</span>
        </div>
      )}

      {lista && lista.length === 0 && (
        <div className="v3h-card v3h-estado v3h-vazio">
          <p>{isAdmin ? 'A equipe ainda não fez nenhuma conversa.' : 'Você ainda não fez nenhuma conversa.'}</p>
          <Link to="/inicio" className="btn btn-primary">Fazer a primeira simulação</Link>
        </div>
      )}

      {lista && lista.length > 0 && (
        <section className="v3h-card" aria-label={isAdmin ? 'Conversas da equipe' : 'Minhas conversas'}>
          <div className="v3h-barra">
            <label className="v3h-busca">
              <span className="v3h-sr">Buscar</span>
              <Lupa />
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={isAdmin ? 'Buscar comprador, vendedor ou canal' : 'Buscar comprador ou canal'}
              />
            </label>
            {isAdmin && vendedores.length > 1 && (
              <label className="v3h-campo">
                <span>Vendedor</span>
                <select value={vendedor} onChange={(e) => setVendedor(e.target.value)}>
                  <option value="">Todos</option>
                  {vendedores.map(([id, nome]) => <option key={id} value={String(id)}>{nome}</option>)}
                </select>
              </label>
            )}
            <label className="v3h-campo">
              <span>Situação</span>
              <select value={situacao} onChange={(e) => setSituacao(e.target.value)}>
                {SITUACOES.map((o) => <option key={o.id} value={o.id}>{o.rotulo}</option>)}
              </select>
            </label>
          </div>

          <div className="v3h-subbarra">
            {(temAssistidas || filtro) ? (
              <div className="v3h-filtro" role="group" aria-label="Quais conversas mostrar">
                {FILTROS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={filtroAtivo === f.id ? 'ativo' : ''}
                    aria-pressed={filtroAtivo === f.id}
                    onClick={() => setFiltro(f.id)}
                  >
                    {f.id === 'minhas' && isAdmin ? 'Próprias' : f.rotulo}
                  </button>
                ))}
              </div>
            ) : <span />}
            <p className="v3h-contagem" aria-live="polite">
              {filtrada.length} {filtrada.length === 1 ? 'conversa' : 'conversas'}
              {filtroAtivo === 'minhas' && temAssistidas ? ' (sem as assistidas)' : ''}
            </p>
          </div>

          {filtrada.length === 0 ? (
            <div className="v3h-sem-resultado">
              <p>Nenhuma conversa com esses filtros.</p>
              {refinado && <button type="button" className="btn btn-outline" onClick={limpar}>Limpar busca e filtros</button>}
            </div>
          ) : (
            <div className="v3h-rolagem">
              <table className="v3h-tabela">
                <thead>
                  <tr>
                    <th scope="col">Data</th>
                    {isAdmin && <th scope="col">Vendedor</th>}
                    <th scope="col">Comprador</th>
                    <th scope="col">Conversa</th>
                    <th scope="col">Situação</th>
                    <th scope="col" className="v3h-num">Nota</th>
                    <th scope="col"><span className="v3h-sr">Ação</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filtrada.map((s) => {
                    const { href, aberta } = destino(s, user);
                    const x = extra.get(s.id);
                    const nota = temNota(s) ? Math.round(Number(s.nota)) : null;
                    const acao = aberta ? 'Continuar' : s.status === 'avaliada' ? 'Ver retorno' : 'Abrir';
                    return (
                      <tr key={s.id} className={aberta ? 'v3h-aberta' : ''}>
                        <td className="v3h-data"><Data iso={s.iniciadaEm} /></td>
                        {isAdmin && <td className="v3h-vendedor">{s.vendedor}</td>}
                        <td className="v3h-comprador">
                          <Link to={href} className="v3h-abrir">{s.compradorNome}<span className="v3h-sr">, {acao}</span></Link>
                          <span className="v3h-sub">
                            {s.tipo ? maiuscula(s.tipo) : 'Versão anterior'}{s.canalNome ? `, ${s.canalNome}` : ''}
                            {x ? ` · tentativa ${x.tentativa}` : ''}
                          </span>
                        </td>
                        <td className="v3h-conversa">
                          <span className="v3h-quem">{quemConversou(s)}</span>
                          <span className="v3h-sub">
                            {s.modoAval ? MODO_AVAL_ROTULO[s.modoAval] : 'Sem avaliação'} · {s.trocas} {s.trocas === 1 ? 'troca' : 'trocas'}
                          </span>
                        </td>
                        <td className="v3h-situacao">
                          <span className={`v3h-st v3h-st-${s.status}`}>{STATUS_ROTULO[s.status] || s.status}</span>
                          {s.aviso && <span className="v3h-aviso" title="A avaliação registrou um aviso de credibilidade">aviso</span>}
                        </td>
                        <td className="v3h-num v3h-nota">
                          {nota !== null ? (
                            <>
                              <span className="v3h-sr">Nota </span><b>{nota}</b>
                              {x && x.dif !== null && x.dif !== 0 && (
                                <span className={`v3h-dif ${x.dif > 0 ? 'v3h-sobe' : 'v3h-desce'}`} title="Diferença para a tentativa anterior">
                                  {x.dif > 0 ? `+${x.dif}` : `−${-x.dif}`}
                                </span>
                              )}
                            </>
                          ) : <span className="v3h-traco" aria-label="Sem nota">—</span>}
                        </td>
                        <td className="v3h-acao" aria-hidden="true">{acao} →</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
