import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api, salvarArquivo } from '../api';
import Markdown from '../components/Markdown';
import RichText from '../components/RichText';
import { Turnos, Fala, lerCfg, gravarCfg, MODO_AVAL_ROTULO } from '../treino';
import { STATUS_ROTULO, dataHora } from './Conversas';
import '../ux/resultado.css';
import '../ux/v2_resultado.css';

function fmt1(x) { return x == null ? '–' : (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); }
const POSICOES = [1, 2, 3, 4, 5];
const NOME_POSICAO = { 1: 'Passivo', 2: 'Contido', 3: 'Assertivo', 4: 'Insistente', 5: 'Agressivo' };
const MARCA = { sim: ['sim', 'sim'], parcial: ['parcial', 'parcial'], 'não': ['nao', 'não'], 'n/a': ['na', 'não se aplica'] };
const ST = { ok: ['pronto', 'ok'], erro: ['erro', 'erro'], rodando: ['avaliando', 'rodando'], aguardando: ['aguardando', ''] };

// O que o vendedor escreve enquanto espera (ideia E1). Fica só neste navegador.
const CHAVE_REFLEXAO = 'aura_vendas_reflexao_';
function lerReflexao(id) {
  try { return localStorage.getItem(CHAVE_REFLEXAO + id) || ''; } catch { return ''; }
}
function gravarReflexao(id, texto) {
  try {
    if (texto.trim()) localStorage.setItem(CHAVE_REFLEXAO + id, texto);
    else localStorage.removeItem(CHAVE_REFLEXAO + id);
  } catch { /* sem armazenamento: o campo só não sobrevive a recarregar */ }
}

function sinal(n) { return n > 0 ? `+${n}` : String(n); }

// Tentativa anterior do mesmo vendedor com o mesmo comprador, do mesmo jeito
// (digitada ou vendedor-IA do mesmo perfil), já avaliada. Usa só o que a API
// já entrega: a lista do histórico e o detalhe da conversa.
function useTentativaAnterior(s) {
  const [anterior, setAnterior] = useState(null);
  const id = s?.id;
  const userId = s?.userId;
  const compradorId = s?.comprador?.id;
  const modo = s?.modo;
  const perfilId = s?.perfil?.id || null;
  const inicio = s?.iniciadaEm;
  useEffect(() => {
    setAnterior(null);
    if (!id) return undefined;
    let vivo = true;
    (async () => {
      try {
        const lista = await api.sessoes();
        const prev = lista.find((x) => !x.legado && x.id !== id && x.userId === userId && x.compradorId === compradorId
          && x.modo === modo && (x.perfil?.id || null) === perfilId && !x.demo
          && x.status === 'avaliada' && String(x.iniciadaEm) < String(inicio));
        if (!prev) return;
        const det = await api.sessao(prev.id);
        if (vivo && det?.avaliacao) setAnterior(det);
      } catch { /* a comparação é um extra: sem ela a tela segue igual */ }
    })();
    return () => { vivo = false; };
  }, [id, userId, compradorId, modo, perfilId, inicio]);
  return anterior;
}

function Progresso({ itens }) {
  return (
    <ul className="progresso">
      {itens.map((it) => {
        const st = ST[it.status] || ST.aguardando;
        return (
          <li key={`${it.tipo}-${it.id}`}>
            <span className={`st ${st[1]}`}>{st[0]}</span>
            <span>{it.tipo === 'etapa' ? 'Etapa do playbook' : 'Critério'}: {it.nome}{it.msg ? <span className="muted"> · {it.msg}</span> : null}</span>
          </li>
        );
      })}
    </ul>
  );
}

// Espera da avaliação: só as etapas, sem notas parciais (R7).
function Passos({ A, modoPb }) {
  const conta = (lista) => [lista.filter((x) => x.status === 'ok').length, lista.length];
  const [cOk, cTot] = conta(A?.criterios || []);
  const [eOk, eTot] = conta(modoPb ? (A?.etapas || []) : []);
  const notasProntas = A?.nota != null;
  const passos = [
    { id: 'c', nome: cTot ? `Avaliando a venda: ${cOk} de ${cTot} critérios` : 'Lendo a conversa', feito: notasProntas || (cTot > 0 && cOk === cTot) },
    ...(modoPb ? [{ id: 'e', nome: `Conferindo as etapas do playbook: ${eOk} de ${eTot}`, feito: notasProntas || (eTot > 0 && eOk === eTot) }] : []),
    { id: 'r', nome: 'Escrevendo o retorno', feito: false },
  ];
  const iAtual = passos.findIndex((p) => !p.feito);
  return (
    <ol className="res-passos">
      {passos.map((p, i) => {
        const estado = p.feito ? 'feito' : i === iAtual ? 'atual' : 'depois';
        return (
          <li key={p.id} className={estado} aria-current={estado === 'atual' ? 'step' : undefined}>
            <span className="v2-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <span className="v2-passo-nome">{p.nome}</span>
            <span className="res-passo-st">{estado === 'feito' ? 'feito' : estado === 'atual' ? 'agora' : 'a seguir'}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Cinco qualidades em cinco casas, como a régua da agressividade (ideia E7).
function Casas({ qualidades }) {
  return (
    <ol className="res-casas" aria-label="Qualidades avaliadas">
      {qualidades.map((q) => (
        <li key={q.id} className={`q-${q.valor}`}>
          <b>{q.nome}</b>
          <span>{q.valor}</span>
        </li>
      ))}
    </ol>
  );
}

function Criterios({ A, anteriores }) {
  const ok = A.criterios.filter((c) => c.status === 'ok');
  if (!ok.length) return null;
  // Do mais fraco ao mais forte; empate mantém a ordem original.
  const ordem = ok.map((c, i) => ({ c, i })).sort((a, b) => (a.c.nota - b.c.nota) || (a.i - b.i)).map((x) => x.c);
  return (
    <div className="secao-av">
      <p className="sub">
        Do critério mais fraco ao mais forte. Cada um vale de 0 a 10, avaliado pelo que funciona numa venda, do jeito
        de cada vendedor. Agressividade é uma posição: o meio é o ponto bom.
        {anteriores ? ' Quando há tentativa anterior com este comprador, a nota dela aparece ao lado.' : ''}
      </p>
      {ordem.map((c) => {
        const antes = anteriores ? anteriores[c.id] : null;
        const delta = antes != null ? c.nota - antes : null;
        return (
          <div key={c.id} className="linha-av">
            <div className="linha-nome">{c.nome}<small>{c.definicao}</small></div>
            <div className="linha-val res-val">
              <b>{c.nota}</b><small>de 10</small>
              {antes != null && (
                <span className={`res-evol ${delta > 0 ? 'sobe' : delta < 0 ? 'desce' : 'igual'}`}>
                  antes {antes}{delta !== 0 ? ` (${sinal(delta)})` : ', igual'}
                </span>
              )}
            </div>
            <div className="linha-corpo">
              {c.formato === 'B' ? (
                <div className="regua" role="img" aria-label={`Posição ${c.posicao}, ${c.posicaoNome}`}>
                  {POSICOES.map((i) => (
                    <div key={i} className={i === c.posicao ? `on${i === 1 || i === 5 ? ' ponta' : ''}` : ''}>{NOME_POSICAO[i]}</div>
                  ))}
                </div>
              ) : (
                c.qualidades && <Casas qualidades={c.qualidades} />
              )}
              <p className="analise"><RichText text={c.analise} /></p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Etapas({ A }) {
  const ok = A.etapas.filter((e) => e.status === 'ok');
  if (!ok.length) return null;
  const barra = (rot, v) => (v == null ? null : (
    <>
      <span>{rot}</span>
      <div className="barra"><i style={{ width: `${Math.round(v * 10)}%` }} /></div>
      <span>{fmt1(v)}</span>
    </>
  ));
  return (
    <div className="secao-av">
      <p className="sub">Cada etapa do playbook vale de 0 a 10: metade pela execução (fez o que o playbook manda?) e metade pela qualidade (fez bem?).</p>
      {ok.map((e) => (
        <div key={e.id} className="linha-av">
          <div className="linha-nome">{e.nome}</div>
          <div className="linha-val res-val"><b>{fmt1(e.nota)}</b><small>de 10</small></div>
          <div className="linha-corpo">
            <div className="barras">{barra('Execução', e.execucao)}{barra('Qualidade', e.qualidade)}</div>
            <ul className="itens">
              {e.itens.map((it) => {
                const m = MARCA[it.valor] || MARCA['não'];
                return (
                  <li key={it.id}>
                    <span className={`mk ${m[0]}`} aria-hidden="true" />
                    <span className={`res-mk-txt ${m[0]}`}>{m[1]}</span>
                    <span>{it.rotulo}</span>
                  </li>
                );
              })}
            </ul>
            <p className="analise"><RichText text={e.analise} /></p>
          </div>
        </div>
      ))}
    </div>
  );
}

function Legado({ s, isAdmin }) {
  return (
    <div className="resultado v2-resultado">
      <div className="page-header">
        <div className="eyebrow"><Link to="/conversas">{isAdmin ? 'Retornos da equipe' : 'Meus retornos'}</Link> · versão anterior</div>
        <h2>{s.comprador.nome}</h2>
        <p style={{ margin: 0 }}>{isAdmin && <>{s.vendedor} · </>}{s.trocas} trocas · {dataHora(s.iniciadaEm)}</p>
        <div className="ornament" />
      </div>
      <div className="alert">Conversa da versão anterior do treino. Ela fica no histórico só para consulta.</div>
      {s.avaliacao && (
        <section className="card retorno res-retorno" aria-labelledby="titulo-retorno">
          <h2 id="titulo-retorno">O retorno</h2>
          <div className="relatorio-texto sintese"><RichText text={s.avaliacao.texto} /></div>
          {s.avaliacao.nota != null && <p className="res-nota res-nota-legado">Nota desta conversa: <b>{s.avaliacao.nota} de 100</b></p>}
        </section>
      )}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Transcrição</h3>
        <div className="log-detail">
          {s.mensagens.map((m, i) => (
            <div key={i} className={`msg ${m.autor === 'vendedor' ? 'user' : 'assistant'}`}>
              <strong>{m.autor === 'vendedor' ? 'Vendedor' : s.comprador.nome}</strong>
              <div style={{ whiteSpace: 'pre-wrap' }}><RichText text={m.texto} /></div>
            </div>
          ))}
        </div>
      </div>
      <div className="resultado-acoes">
        <Link className="btn btn-outline" to="/conversas">{isAdmin ? 'Voltar aos retornos da equipe' : 'Voltar a Meus retornos'}</Link>
      </div>
    </div>
  );
}

export default function Resultado({ user }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [cfg, setCfg] = useState(lerCfg);
  const [ocupado, setOcupado] = useState(false);
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);
  const [reflexao, setReflexao] = useState(() => lerReflexao(id));
  const [demoPronta, setDemoPronta] = useState(false);
  const isAdmin = user.role === 'admin';

  const carregar = useCallback(() => api.sessao(id).then(setS).catch((e) => setError(e.message)), [id]);
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { setReflexao(lerReflexao(id)); }, [id]);

  // A avaliação roda em segundo plano no servidor: consulta até terminar.
  const rodando = !!s && !s.legado && (s.status === 'avaliando' || s.avaliacao?.verPlaybook === 'rodando');
  useEffect(() => {
    if (!rodando) return undefined;
    const t = setInterval(carregar, 3000);
    return () => clearInterval(t);
  }, [rodando, carregar]);

  const v9 = !!s && !s.legado;
  const A = v9 ? s.avaliacao : null;
  const pronto = A?.nota != null;
  const avaliando = v9 && s.status === 'avaliando';
  // O número só aparece com o retorno escrito (ou com a escrita já falhada).
  const retornoPronto = pronto && !avaliando;
  const souDono = v9 && s.userId === user.id;
  const anterior = useTentativaAnterior(retornoPronto ? s : null);

  // Ver o vendedor-IA exemplar com o mesmo comprador (ideia E3): só se a
  // demonstração estiver configurada, para não oferecer um botão que falha.
  const podeExemplar = retornoPronto && souDono && s.modo === 'manual' && !s.bancada && !s.demo;
  useEffect(() => {
    if (!podeExemplar) return undefined;
    let vivo = true;
    api.materiais().then((m) => { if (vivo) setDemoPronta(!!m?.prontos?.avatar); }).catch(() => {});
    return () => { vivo = false; };
  }, [podeExemplar]);

  async function acao(fn) {
    setError('');
    setOcupado(true);
    try { setS(await fn()); } catch (e) { setError(e.message); } finally { setOcupado(false); }
  }

  async function baixar() {
    try { salvarArquivo(await api.relatorio(id)); } catch (e) { setError(e.message); }
  }

  async function excluir() {
    setConfirmarExcluir(false);
    try {
      await api.excluirSessao(id);
      navigate('/conversas');
    } catch (e) { setError(e.message); }
  }

  // A tela da conversa acha sozinha o critério mais fraco da tentativa
  // anterior e o mostra como foco (ideia E4, lado da conversa).
  async function novaConversa() {
    try {
      const nova = await api.iniciarSessao({
        compradorId: s.comprador.id, modo: s.modo, perfil: s.perfil?.id, modoAval: s.modoAval, rapido: lerCfg().rapido,
      });
      navigate(`/conversa/${nova.id}`);
    } catch (e) { setError(e.message); }
  }

  async function verExemplar() {
    setOcupado(true);
    setError('');
    try {
      const demo = await api.iniciarSessao({ compradorId: s.comprador.id, modo: 'avatar', perfil: 'exemplar', modoAval: 'geral', demo: true });
      navigate(`/conversa/${demo.id}`);
    } catch (e) {
      setError(e.message);
      setOcupado(false);
    }
  }

  function escreverReflexao(texto) {
    setReflexao(texto);
    gravarReflexao(id, texto);
  }

  if (!s) {
    return error
      ? (
        <div className="v2-resultado v2-falha">
          <div className="alert error" role="alert">{error}</div>
          <Link className="v2-link" to="/conversas">{isAdmin ? 'Voltar aos retornos da equipe' : 'Voltar a Meus retornos'}</Link>
        </div>
      )
      : <div className="card nav-carregando" role="status"><span className="spinner" aria-hidden="true" /> <span>Carregando a conversa…</span></div>;
  }
  if (s.legado) return <Legado s={s} isAdmin={isAdmin} />;

  const c = s.comprador;
  const podeAgir = souDono || isAdmin;
  const modoPb = A?.modo === 'playbook';
  const nota = A ? A.nota : null;
  const itensProgresso = A ? [
    ...A.criterios.map((x) => ({ ...x, tipo: 'criterio' })),
    ...(modoPb ? A.etapas.map((x) => ({ ...x, tipo: 'etapa' })) : []),
  ] : [];
  const bastidores = isAdmin && cfg.bastidores;
  const podeRefazer = souDono && !s.bancada && s.status !== 'em_andamento';
  const manual = s.modo === 'manual';
  const rotuloRefazer = manual ? 'Refazer esta conversa' : `Nova conversa com ${c.curto}`;

  // Comparação com a tentativa anterior (mudança 11).
  const Aant = anterior?.avaliacao || null;
  const notaAnt = !Aant ? null : (Aant.modo === A?.modo ? Aant.nota : (!modoPb ? Aant.geral : null));
  const anteriores = Aant
    ? Object.fromEntries(Aant.criterios.filter((x) => x.status === 'ok' && x.nota != null).map((x) => [x.id, x.nota]))
    : null;

  // Critério mais fraco: foco da próxima tentativa (ideia E4).
  const criteriosOk = A ? A.criterios.filter((x) => x.status === 'ok' && x.nota != null) : [];
  const fraco = criteriosOk.length ? criteriosOk.reduce((m, x) => (x.nota < m.nota ? x : m), criteriosOk[0]) : null;
  const foco = manual && fraco ? { id: fraco.id, nome: fraco.nome, definicao: fraco.definicao } : null;

  return (
    <div className="resultado v2-resultado">
      <div className="page-header">
        <div className="eyebrow">
          <Link to={s.bancada ? '/admin/bancada' : '/conversas'}>{s.bancada ? 'Bancada de testes' : isAdmin ? 'Retornos da equipe' : 'Meus retornos'}</Link> · {STATUS_ROTULO[s.status] || s.status}
        </div>
        <h2>{c.nome} · {c.tipoRotulo || c.tipo}{s.perfil ? <span className="titulo-perfil">, vendedor-IA {s.perfil.nome.toLowerCase()}</span> : null}</h2>
        <p style={{ margin: 0 }}>
          {isAdmin && <>{s.vendedor} · </>}{c.canalNome} · {s.trocas} trocas{isAdmin ? <> · {MODO_AVAL_ROTULO[A?.modo || s.modoAval]}</> : null} · {dataHora(s.iniciadaEm)}
        </p>
        {podeRefazer && !avaliando && (
          <div className="res-topo-acoes">
            <button className="btn btn-outline" onClick={novaConversa}>{rotuloRefazer}</button>
          </div>
        )}
        <div className="ornament" />
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}

      {(s.status === 'em_andamento' || s.status === 'encerrada') && souDono && (
        <div className="card">
          <p style={{ marginTop: 0 }}>{s.status === 'em_andamento' ? 'Esta conversa ainda está aberta.' : 'Esta conversa terminou e ainda não foi avaliada.'}</p>
          <button className="btn btn-primary" onClick={() => navigate(`/conversa/${s.id}`)}>
            {s.status === 'em_andamento' ? 'Continuar a conversa' : 'Ir para a avaliação'}
          </button>
        </div>
      )}

      {avaliando && (
        <section className="card res-espera" aria-labelledby="titulo-espera">
          <h2 id="titulo-espera">Avaliando a conversa</h2>
          <p className="sub">Leva alguns minutos. Pode sair desta tela e voltar depois: a avaliação continua.</p>
          <div role="status" aria-live="polite"><Passos A={A} modoPb={modoPb} /></div>
          {souDono && (
            <div className="res-reflexao">
              <label htmlFor="res-reflexao-campo">
                <b>Enquanto espera: o que você faria diferente nesta conversa?</b>
                <span>Poucas linhas bastam. Quando o retorno chegar, o que você escreveu aparece junto, para comparar. Fica só neste aparelho.</span>
              </label>
              <textarea id="res-reflexao-campo" rows={4} value={reflexao} onChange={(e) => escreverReflexao(e.target.value)} />
            </div>
          )}
          {isAdmin && (
            <details className="res-gestor">
              <summary>Cada avaliador, um por um (só gestores)</summary>
              <Progresso itens={itensProgresso} />
            </details>
          )}
        </section>
      )}

      {A && !pronto && s.status === 'erro_avaliacao' && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>A avaliação não terminou</h3>
          <p className="sub">
            Parte da avaliação não respondeu{isAdmin && s.erroAvaliacao ? ` (código ${s.erroAvaliacao})` : ''}. Avaliar de novo faz só o que falta.
          </p>
          {isAdmin && <Progresso itens={itensProgresso} />}
          {podeAgir && (
            <button className="btn btn-primary" disabled={ocupado} onClick={() => acao(() => api.avaliar(id))}>Avaliar de novo</button>
          )}
        </div>
      )}

      {retornoPronto && (A.sintese || podeAgir) && (
        <section className="card retorno res-retorno" aria-labelledby="titulo-retorno">
          <h2 id="titulo-retorno">{souDono ? 'Seu retorno' : 'O retorno'}</h2>
          {A.sintese?.status === 'ok' && <div className="sintese"><Markdown text={A.sintese.texto} /></div>}
          {A.sintese?.status === 'rodando' && <p className="muted">Escrevendo o retorno…</p>}
          {A.sintese?.status === 'erro' && (
            <p className="erro-linha">
              O retorno não foi escrito.{' '}
              {podeAgir && <button className="btn btn-link" disabled={ocupado} onClick={() => acao(() => api.avaliar(id))}>Escrever de novo</button>}
            </p>
          )}
          {!A.sintese && s.status === 'avaliada' && podeAgir && (
            <p>
              Esta conversa foi avaliada sem o retorno escrito.{' '}
              <button className="btn btn-link" disabled={ocupado} onClick={() => acao(() => api.avaliar(id))}>Escrever o retorno</button>
            </p>
          )}
          {souDono && reflexao.trim() && (
            <aside className="res-sua-resposta">
              <h3>O que você escreveu antes do retorno</h3>
              <p>{reflexao}</p>
              <small>O retorno apontou o mesmo? O que ele viu que você não viu?</small>
            </aside>
          )}
        </section>
      )}

      {retornoPronto && (A.aviso || []).length > 0 && (
        <div className="aviso-grave" role="note">
          <h3>{souDono ? 'Você afirmou algo que o portfólio não sustenta' : 'Afirmação que o portfólio não sustenta'}</h3>
          <ul>{A.aviso.map((x, i) => <li key={i}><RichText text={x} /></li>)}</ul>
          <p className="res-aviso-pe">
            O que o portfólio diz: <Link to="/material/portfolio">abrir o portfólio</Link>. O aviso não muda a nota.
          </p>
        </div>
      )}

      {/* O que sustenta o retorno, recolhido: critérios, etapas e a conversa. */}
      <div className="v2-detalhes">
        {retornoPronto && A.criterios.some((x) => x.status === 'ok') && (
          <details className="det-av">
            <summary>
              <span className="v2-sum-titulo">Ver a venda, critério por critério{Aant ? ', com a tentativa anterior' : ''}</span>
              <small>{criteriosOk.length} critérios, do mais fraco ao mais forte</small>
              <span className="v2-seta" aria-hidden="true" />
            </summary>
            <Criterios A={A} anteriores={anteriores} />
          </details>
        )}
        {retornoPronto && (modoPb || A.playbook != null) && A.etapas.some((x) => x.status === 'ok') && (
          <details className="det-av">
            <summary>
              <span className="v2-sum-titulo">Ver a estrutura, etapa por etapa</span>
              <small>{A.etapas.filter((x) => x.status === 'ok').length} etapas do playbook</small>
              <span className="v2-seta" aria-hidden="true" />
            </summary>
            {!modoPb && !isAdmin && A.playbook != null && (
              <p className="sub res-pb-linha">Conferida pelas etapas do playbook, esta conversa ficaria com {A.playbook} de 100 (estrutura 70%, venda 30%).</p>
            )}
            <Etapas A={A} />
          </details>
        )}

        <details className="det-av">
          <summary>
            <span className="v2-sum-titulo">Ver a conversa</span>
            <small>{s.trocas} trocas com {c.curto}</small>
            <span className="v2-seta" aria-hidden="true" />
          </summary>
          {isAdmin && (
            <label className="toggle-estado" style={{ margin: '10px 0' }}>
              <input type="checkbox" checked={cfg.bastidores} onChange={(e) => setCfg(gravarCfg({ bastidores: e.target.checked }))} />
              Mostrar bastidores do comprador
            </label>
          )}
          <div className={`palco palco-leitura ${c.canal}`}>
            <div className="palco-msgs">
              {s.turnos.length ? <Turnos sessao={s} bastidores={bastidores} nomeVendedor={souDono ? 'Você' : 'Vendedor'} /> : (
                <p className="palco-vazio">A conversa não teve mensagens.</p>
              )}
            </div>
          </div>
          {c.previa && c.canal !== 'whatsapp' && <p className="muted"><Fala texto={`${c.curto}: [${c.previa.dia}, ${c.previa.hora}] ${c.previa.texto}`} /></p>}
        </details>
      </div>

      {/* A nota fecha a avaliação: depois do retorno e do que o sustenta. */}
      {retornoPronto && (
        <section className="v2-nota" aria-labelledby="titulo-nota">
          <h2 id="titulo-nota">Nota desta conversa</h2>
          <div className="v2-nota-corpo">
            <p className="v2-nota-valor"><b>{nota}</b> de 100</p>
            {notaAnt != null && (
              <p className="v2-nota-ant">
                Na tentativa anterior com {c.curto}: {notaAnt} ({notaAnt === nota ? 'igual' : sinal(nota - notaAnt)})
              </p>
            )}
            <p className="res-nota-como">
              {modoPb
                ? <>Estrutura pelo playbook: {fmt1(A.metodo)} de 10 (vale 70%) · Venda nos critérios: {fmt1(A.venda)} de 10 (vale 30%){A.geral != null ? <> · Só pelos critérios de venda: {A.geral} de 100</> : null}</>
                : <>Média dos {criteriosOk.length} critérios de venda, detalhados acima.</>}
            </p>
          </div>

          {!modoPb && A.playbook != null && isAdmin && (
            <div className="placar-2">
              <div className="n">{A.playbook}</div>
              <p>
                <strong>Com o playbook, a nota seria {A.playbook}.</strong> Na versão final, a estrutura da conversa
                conferida contra o playbook vale 70% (aqui, {fmt1(A.metodo)}) e a venda vale 30% ({fmt1(A.venda)}).
                As etapas estão em "Ver a estrutura, etapa por etapa".
              </p>
            </div>
          )}
          {!modoPb && A.playbook == null && A.verPlaybook === 'rodando' && (
            <div className="v2-pb-rodando">
              <h3>Conferindo pelo playbook</h3>
              {isAdmin
                ? <Progresso itens={A.etapas.map((x) => ({ ...x, tipo: 'etapa' }))} />
                : <p className="sub" role="status">{A.etapas.filter((x) => x.status === 'ok').length} de {A.etapas.length} etapas conferidas. Leva alguns minutos.</p>}
            </div>
          )}
          {!modoPb && A.playbook == null && A.verPlaybook !== 'rodando' && podeAgir && (
            <div className="chamada-playbook">
              <p>
                {isAdmin
                  ? 'Na versão final, a empresa entrega o playbook dela e o vendedor estuda antes. Quer ver como esta mesma conversa seria avaliada pelo playbook de exemplo?'
                  : 'Quer conferir esta conversa também pelas etapas do playbook? A nota desta conversa não muda.'}
                {A.verPlaybook === 'erro' && <span className="erro-linha"> A conferência anterior não terminou; tentar de novo faz só o que falta.</span>}
              </p>
              <button className="btn btn-outline btn-sm" disabled={ocupado} onClick={() => acao(() => api.avaliarPlaybook(id))}>
                {isAdmin ? 'Ver como fica com o playbook' : 'Conferir pelo playbook'}
              </button>
            </div>
          )}
        </section>
      )}

      {podeRefazer && !avaliando && (
        <section className="res-proximo" aria-labelledby="titulo-proximo">
          <h2 id="titulo-proximo">Próximo passo</h2>
          {retornoPronto && foco && (
            <p className="res-foco">
              Na próxima tentativa, repare em: <b>{foco.nome}</b>
              {foco.definicao ? <small>{foco.definicao}</small> : null}
            </p>
          )}
          <div className="res-proximo-acoes">
            <button className="btn btn-primary" onClick={novaConversa}>{rotuloRefazer}</button>
            {podeExemplar && demoPronta && (
              <button className="btn btn-outline" disabled={ocupado} onClick={verExemplar}>Ver o vendedor-IA exemplar com {c.curto}</button>
            )}
          </div>
          {podeExemplar && demoPronta && (
            <p className="res-proximo-nota">O exemplar é uma IA que conduz esta mesma conversa enquanto você assiste, com o guia do que reparar em cada fase.</p>
          )}
        </section>
      )}

      <div className="resultado-acoes">
        <button className="btn btn-outline" onClick={() => navigate(s.bancada ? '/admin/bancada' : '/conversas')}>
          {s.bancada ? 'Voltar à bancada' : isAdmin ? 'Voltar aos retornos da equipe' : 'Voltar a Meus retornos'}
        </button>
        {pronto && <button className="btn btn-outline" onClick={baixar}>Baixar a conversa e o retorno (.md)</button>}
        {isAdmin && !s.bancada && !rodando && <button className="btn btn-outline btn-excluir" onClick={() => setConfirmarExcluir(true)}>Excluir conversa</button>}
      </div>

      {retornoPronto && !s.bancada && (
        <footer className="res-rodape">
          <p>Como foi avaliada: uma IA leu a conversa e avaliou cada um dos {A.criterios.length} critérios{modoPb ? ' e cada etapa do playbook' : ''}; depois escreveu o retorno.</p>
          <p>{souDono ? 'Quem vê: você e os gestores da equipe, que veem todas as conversas e notas.' : 'Quem vê: o vendedor e os gestores da equipe.'}</p>
        </footer>
      )}

      {confirmarExcluir && (
        <div className="modal-overlay" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmarExcluir(false); }} onClick={(e) => { if (e.target === e.currentTarget) setConfirmarExcluir(false); }}>
          <div className="modal" style={{ maxWidth: 460 }} role="dialog" aria-modal="true" aria-labelledby="titulo-excluir">
            <h3 id="titulo-excluir">Excluir esta conversa?</h3>
            <p className="modal-sub">Ela sai do histórico e não volta, com a avaliação e o retorno.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" autoFocus onClick={() => setConfirmarExcluir(false)}>Manter</button>
              <button type="button" className="btn btn-primary btn-perigo" onClick={excluir}>Excluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
