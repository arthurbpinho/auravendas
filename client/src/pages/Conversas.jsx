import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { MODO_AVAL_ROTULO } from '../treino';
import '../ux/historico.css';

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

// Conversa assistida: a de exemplo e as do vendedor-IA. Não contam como tentativa.
const assistida = (s) => !!s.demo || !!s.perfil;

function quemConversou(s) {
  if (s.legado) return 'Versão anterior do treino';
  if (s.demo) return 'Conversa de exemplo';
  if (s.perfil) return `Vendedor-IA ${s.perfil.nome.toLowerCase()}`;
  return null;
}

const maiuscula = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const temNota = (s) => s.nota !== null && s.nota !== undefined;

// A conversa ainda aberta do próprio vendedor volta para a conversa; as demais, para o resultado.
function destino(s, user) {
  const aberta = !s.legado && (s.status === 'em_andamento' || s.status === 'encerrada') && s.userId === user.id;
  return { href: aberta ? `/conversa/${s.id}` : `/conversas/${s.id}`, aberta };
}

// Agrupa por comprador (e por vendedor, na visão do gestor), da tentativa mais recente para a mais antiga.
function agrupar(lista, porVendedor) {
  const grupos = new Map();
  for (const s of lista) {
    const chave = `${porVendedor ? s.userId : ''}|${s.compradorId || s.compradorNome}`;
    if (!grupos.has(chave)) {
      grupos.set(chave, { chave, compradorNome: s.compradorNome, tipo: s.tipo, canalNome: s.canalNome, vendedor: s.vendedor, itens: [] });
    }
    grupos.get(chave).itens.push(s);
  }
  return [...grupos.values()];
}

// Evolução: notas das tentativas próprias avaliadas, da mais antiga para a mais nova,
// separadas por modo de avaliação (as escalas não se comparam entre modos).
function evolucao(itens) {
  const porModo = new Map();
  [...itens].reverse().forEach((s) => {
    if (assistida(s) || !temNota(s)) return;
    const modo = s.modoAval || 'geral';
    if (!porModo.has(modo)) porModo.set(modo, []);
    porModo.get(modo).push(Math.round(Number(s.nota)));
  });
  return [...porModo.entries()].filter(([, notas]) => notas.length >= 2);
}

function Evolucao({ itens }) {
  const linhas = evolucao(itens);
  if (!linhas.length) return null;
  return (
    <div className="hist-evolucao">
      {linhas.map(([modo, notas]) => {
        const dif = notas[notas.length - 1] - notas[0];
        const sentido = dif > 0 ? `subiu ${dif}` : dif < 0 ? `caiu ${-dif}` : 'igual';
        return (
          <p key={modo}>
            <span className="hist-evolucao-rotulo">{MODO_AVAL_ROTULO[modo] || modo}:</span>{' '}
            <span className="hist-evolucao-notas">{notas.join(' → ')}</span>{' '}
            <span className="hist-evolucao-dif">({sentido} desde a primeira)</span>
          </p>
        );
      })}
    </div>
  );
}

function Tentativa({ s, numero, user }) {
  const { href, aberta } = destino(s, user);
  const quem = quemConversou(s);
  return (
    <li className="hist-tentativa">
      <Link to={href} className="hist-tentativa-link">
        <span className="hist-tentativa-titulo">
          {numero ? `Tentativa ${numero}` : 'Conversa'}
          <span className="hist-tentativa-data"> · {dataHora(s.iniciadaEm)}</span>
        </span>
        <span className="hist-tentativa-acao">{aberta ? 'Continuar' : s.status === 'avaliada' ? 'Ver retorno' : 'Abrir'}</span>
      </Link>
      <p className="hist-tentativa-detalhes">
        <span className={`hist-situacao hist-situacao-${s.status}`}>{STATUS_ROTULO[s.status] || s.status}</span>
        {quem && <span>{quem}</span>}
        {s.modoAval && <span>{MODO_AVAL_ROTULO[s.modoAval]}</span>}
        <span>{s.trocas} {s.trocas === 1 ? 'troca' : 'trocas'}</span>
        {temNota(s) && <span className="hist-nota">Nota {Math.round(Number(s.nota))} de 100</span>}
        {s.aviso && <span className="chip chip-aviso" title="A avaliação registrou um aviso de credibilidade">aviso</span>}
      </p>
    </li>
  );
}

// Histórico. O vendedor vê as próprias conversas; o gestor, as de toda a equipe.
// As conversas da bancada de testes ficam na bancada.
export default function Conversas({ user }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState(null);
  const [vendedor, setVendedor] = useState('');
  const isAdmin = user.role === 'admin';

  useEffect(() => {
    api.sessoes().then(setLista).catch((e) => setError(e.message));
  }, []);

  const temAssistidas = !!lista?.some(assistida);
  const temProprias = !!lista?.some((s) => !assistida(s));
  // Sem escolha do vendedor, abre nas próprias; se só houver assistidas, mostra todas.
  const filtroAtivo = filtro || (temProprias ? 'minhas' : 'todas');

  const vendedores = useMemo(() => {
    if (!isAdmin || !lista) return [];
    const m = new Map();
    lista.forEach((s) => m.set(s.userId, s.vendedor));
    return [...m.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'pt-BR'));
  }, [lista, isAdmin]);

  const filtrada = useMemo(() => (lista || []).filter((s) => {
    if (filtroAtivo === 'minhas' && assistida(s)) return false;
    if (filtroAtivo === 'assistidas' && !assistida(s)) return false;
    if (vendedor && String(s.userId) !== vendedor) return false;
    return true;
  }), [lista, filtroAtivo, vendedor]);

  const grupos = useMemo(() => agrupar(filtrada, isAdmin), [filtrada, isAdmin]);

  return (
    <div className="historico">
      <div className="page-header">
        <div className="eyebrow">Histórico</div>
        <h2>{isAdmin ? <>Retornos da <span className="accent">equipe</span></> : <>Meus <span className="accent">retornos</span></>}</h2>
        <p>Organizadas por comprador, da mais recente para a mais antiga. Cada uma guarda o retorno escrito, a avaliação e a transcrição.</p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error">{error}</div>}

      {!lista && !error && (
        <div className="card hist-vazio" role="status">
          <span className="spinner" aria-hidden="true" /> <span>Carregando o histórico…</span>
        </div>
      )}

      {lista && lista.length === 0 && (
        <div className="card hist-vazio">
          <p>{isAdmin ? 'A equipe ainda não fez nenhuma conversa.' : 'Você ainda não fez nenhuma conversa.'}</p>
          <Link to="/inicio" className="btn btn-primary">Fazer a primeira simulação</Link>
        </div>
      )}

      {lista && lista.length > 0 && (
        <>
          <div className="hist-controles">
            {(temAssistidas || filtro) && (
              <div className="hist-filtro" role="group" aria-label="Quais conversas mostrar">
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
            )}
            {isAdmin && vendedores.length > 1 && (
              <label className="hist-vendedor">
                <span>Vendedor</span>
                <select value={vendedor} onChange={(e) => setVendedor(e.target.value)}>
                  <option value="">Todos</option>
                  {vendedores.map(([id, nome]) => <option key={id} value={String(id)}>{nome}</option>)}
                </select>
              </label>
            )}
          </div>
          <p className="hist-contagem" aria-live="polite">
            {filtrada.length} {filtrada.length === 1 ? 'conversa' : 'conversas'}
            {filtroAtivo === 'minhas' && temAssistidas ? ' (sem as assistidas)' : ''}
          </p>

          {grupos.length === 0 ? (
            <div className="card hist-vazio">
              <p>Nenhuma conversa neste filtro.</p>
              {filtroAtivo === 'minhas' && !isAdmin && <Link to="/inicio" className="btn btn-primary">Fazer a primeira simulação</Link>}
            </div>
          ) : (
            <div className="hist-grupos">
              {grupos.map((g) => {
                const proprias = g.itens.filter((s) => !assistida(s));
                return (
                  <section key={g.chave} className="card hist-grupo" aria-label={`Conversas com ${g.compradorNome}`}>
                    <header className="hist-grupo-topo">
                      <div>
                        <h3>{g.compradorNome}</h3>
                        <p className="hist-grupo-sub">
                          {isAdmin && <>{g.vendedor} · </>}
                          {g.tipo ? maiuscula(g.tipo) : 'Versão anterior'}{g.canalNome ? `, ${g.canalNome}` : ''}
                          {' · '}{proprias.length} {proprias.length === 1 ? 'tentativa' : 'tentativas'}
                        </p>
                      </div>
                    </header>
                    <Evolucao itens={g.itens} />
                    <ol className="hist-tentativas">
                      {g.itens.map((s) => (
                        <Tentativa
                          key={s.id}
                          s={s}
                          user={user}
                          numero={assistida(s) ? null : proprias.length - proprias.indexOf(s)}
                        />
                      ))}
                    </ol>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
