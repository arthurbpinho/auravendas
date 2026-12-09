import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, salvarArquivo } from '../api';
import '../ux/v2_bancada.css';

function fmt1(x) { return x == null ? '–' : (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); }
function pct(x) { return x == null ? '–' : `${Math.round(x * 100)}%`; }
function nr(x) { return x == null ? '–' : Math.round(x); }

const CFG_PADRAO = { compradores: null, perfis: ['intuitivo', 'exemplar', 'iniciante'], reps: 1, aval: 'geral', rapidoConversa: true, paralelo: 1 };

// Bancada de testes: roda conversas inteiras do vendedor-IA com os compradores,
// avalia e junta os números. Serve para ver se a avaliação separa os perfis e se
// os compradores andam quando o trabalho é bom. Roda no servidor: dá para sair
// da tela e voltar.
export default function Bancada() {
  const [b, setB] = useState(null);
  const [compradores, setCompradores] = useState([]);
  const [perfis, setPerfis] = useState([]);
  const [cfg, setCfg] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const carregar = useCallback(() => api.bancada().then(setB).catch((e) => setError(e.message)), []);

  useEffect(() => {
    Promise.all([api.compradores(), api.materiais(), api.bancada()])
      .then(([cs, m, banc]) => {
        setCompradores(cs);
        setPerfis(m.perfis);
        setB(banc);
        const base = banc.cfg || CFG_PADRAO;
        setCfg({ ...CFG_PADRAO, ...base, compradores: base.compradores || cs.map((c) => c.id) });
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!b?.rodando) return undefined;
    const t = setInterval(carregar, 3000);
    return () => clearInterval(t);
  }, [b?.rodando, carregar]);

  const nome = (id) => (compradores.find((c) => c.id === id) || { nome: id }).nome;
  const curto = (id) => (compradores.find((c) => c.id === id) || { curto: id }).curto;
  const perfilNome = (id) => (perfis.find((p) => p.id === id) || { nome: id }).nome;

  function alternar(campo, valor) {
    setCfg((c) => ({ ...c, [campo]: c[campo].includes(valor) ? c[campo].filter((x) => x !== valor) : [...c[campo], valor] }));
  }

  async function rodar() {
    setError('');
    try { await api.rodarBancada(cfg); await carregar(); } catch (e) { setError(e.message); }
  }
  async function parar() {
    try { await api.pararBancada(); await carregar(); } catch (e) { setError(e.message); }
  }
  async function limpar() {
    if (!window.confirm('Limpar os resultados e apagar as conversas da bancada?')) return;
    try { await api.limparBancada(); await carregar(); } catch (e) { setError(e.message); }
  }
  async function baixar(formato) {
    try { salvarArquivo(await api.relatorioBancada(formato), formato === 'json' ? 'application/json' : 'text/markdown'); } catch (e) { setError(e.message); }
  }

  if (!b || !cfg) {
    return error
      ? <div className="alert error">{error}</div>
      : <div className="nav-carregando v2bc-carregando" role="status"><span className="spinner" aria-hidden="true" /> <span>Carregando a bancada…</span></div>;
  }

  const n = cfg.compradores.length * cfg.perfis.length * cfg.reps;
  const porConversa = 30 + (cfg.aval === 'nenhuma' ? 0 : cfg.aval === 'ambas' ? 12 : 8);

  // O resumo vem ordenado por comprador: o nome aparece só na primeira linha
  // de cada grupo, e um fio mais forte separa um comprador do seguinte.
  const inicioDoGrupo = (i) => i === 0 || b.resumo[i - 1].comprador !== b.resumo[i].comprador;
  const temLinhas = b.linhas.length > 0;

  return (
    <div className="v2-bancada">
      <div className="page-header">
        <div className="eyebrow">Gestão</div>
        <h2>Bancada de <span className="accent">testes</span></h2>
        <p>
          Conversas inteiras do vendedor-IA com os compradores, avaliadas e resumidas. Serve para ver se a
          avaliação separa os perfis e se os compradores andam quando o trabalho é bom. As conversas da
          bancada não entram no histórico e não ganham retorno escrito.
        </p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error">{error}</div>}

      <section className="v2bc-montar" aria-labelledby="v2bc-montar-titulo">
        <h3 id="v2bc-montar-titulo" className="v2bc-titulo">Montar a rodada</h3>
        <div className="v2bc-grupos">
          <fieldset className="v2bc-grupo">
            <legend><span className="v2bc-num">1</span> Compradores</legend>
            <div className="v2bc-opcoes">
              {compradores.map((c) => (
                <label key={c.id} className={cfg.compradores.includes(c.id) ? 'marcado' : ''}>
                  <input type="checkbox" checked={cfg.compradores.includes(c.id)} onChange={() => alternar('compradores', c.id)} disabled={b.rodando} />
                  <span>{c.nome}<small>{c.tipo}, {c.canalNome}</small></span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="v2bc-grupo">
            <legend><span className="v2bc-num">2</span> Perfis do vendedor-IA</legend>
            <div className="v2bc-opcoes">
              {perfis.map((p) => (
                <label key={p.id} className={cfg.perfis.includes(p.id) ? 'marcado' : ''}>
                  <input type="checkbox" checked={cfg.perfis.includes(p.id)} onChange={() => alternar('perfis', p.id)} disabled={b.rodando} />
                  <span>{p.nome}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="v2bc-grupo">
            <legend><span className="v2bc-num">3</span> Rodada</legend>
            <div className="v2bc-campos">
              <label className="v2bc-campo">
                <span>Repetições de cada combinação</span>
                <select value={cfg.reps} onChange={(e) => setCfg({ ...cfg, reps: Number(e.target.value) })} disabled={b.rodando}>
                  {[1, 2, 3].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
              <label className="v2bc-campo">
                <span>Avaliação</span>
                <select value={cfg.aval} onChange={(e) => setCfg({ ...cfg, aval: e.target.value })} disabled={b.rodando}>
                  <option value="geral">Geral</option>
                  <option value="ambas">Geral e pelo playbook</option>
                  <option value="nenhuma">Só conversar</option>
                </select>
              </label>
              <label className="v2bc-campo">
                <span>Conversas ao mesmo tempo</span>
                <select value={cfg.paralelo} onChange={(e) => setCfg({ ...cfg, paralelo: Number(e.target.value) })} disabled={b.rodando}>
                  {[1, 2, 3].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>
            </div>
            <div className="v2bc-opcoes">
              <label className={cfg.rapidoConversa ? 'marcado' : ''}>
                <input type="checkbox" checked={cfg.rapidoConversa} onChange={(e) => setCfg({ ...cfg, rapidoConversa: e.target.checked })} disabled={b.rodando} />
                <span>Conversas com respostas rápidas<small>A avaliação usa o modelo padrão</small></span>
              </label>
            </div>
          </fieldset>
        </div>

        <div className="v2bc-rodar">
          <div className="v2bc-estimativa">
            {n ? (
              <>
                <p><b>{n} conversa{n > 1 ? 's' : ''}</b>, cerca de <b>{n * porConversa} chamadas</b> ao modelo.</p>
                <p className="v2bc-dica">Uma conversa leva de 3 a 10 minutos. Comece pequeno: dois perfis e um comprador já mostram bastante.</p>
              </>
            ) : (
              <p className="v2bc-falta">Escolha pelo menos um comprador e um perfil.</p>
            )}
          </div>
          {!b.rodando && <button className="btn btn-primary" disabled={!n} onClick={rodar}>Rodar a bancada</button>}
          {b.rodando && <button className="btn btn-secondary" onClick={parar}>Parar depois da conversa atual</button>}
        </div>
        {b.status && (
          <div className={`v2bc-status${b.rodando ? ' rodando' : ''}`} role="status">
            {b.rodando && <span className="spinner spinner-sm" aria-hidden="true" />}
            <span>{b.status}</span>
          </div>
        )}
      </section>

      <section className="v2bc-resultados" aria-labelledby="v2bc-resultados-titulo">
        <div className="v2bc-resultados-cabeca">
          <h3 id="v2bc-resultados-titulo" className="v2bc-titulo">Resultados</h3>
          {temLinhas && (
            <div className="v2bc-acoes">
              <button className="btn btn-link" onClick={() => baixar('md')}>Baixar relatório (.md)</button>
              <button className="btn btn-link" onClick={() => baixar('json')}>Baixar dados (.json)</button>
              <button className="btn btn-link v2bc-limpar" disabled={b.rodando} onClick={limpar}>Limpar resultados</button>
            </div>
          )}
        </div>

        {!temLinhas ? (
          <p className="v2bc-vazio">Ainda não há resultados. Monte a rodada acima e rode a bancada; as conversas aparecem aqui conforme terminam.</p>
        ) : (
          <>
            <div className="v2bc-bloco">
              <h4>Resumo</h4>
              <p className="v2bc-sub">Média por combinação. Passo é a parte das conversas em que o comprador aceitou um próximo passo concreto.</p>
              {b.leitura.length > 0 && (
                <ul className="v2bc-leitura">{b.leitura.map((l, i) => <li key={i}>{l}</li>)}</ul>
              )}
              <div className="v2bc-tabela" tabIndex={0} role="region" aria-label="Resumo por combinação">
                <table>
                  <thead>
                    <tr>
                      <th>Comprador</th><th>Perfil</th><th className="num">Conversas</th><th className="num v2bc-col-geral">Nota geral</th><th className="num">Pelo playbook</th>
                      <th className="num">Passo</th><th className="num">Trocas</th><th className="num">Portões</th><th className="num">Objeção real</th><th className="num">Linhas recuperadas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.resumo.map((r, i) => (
                      <tr key={`${r.comprador}-${r.perfil}`} className={inicioDoGrupo(i) ? 'v2bc-grupo-inicio' : ''}>
                        <td className="v2bc-comprador">{inicioDoGrupo(i) ? nome(r.comprador) : <span className="v2bc-sr">{nome(r.comprador)}</span>}</td>
                        <td>{perfilNome(r.perfil)}</td><td className="num">{r.n}</td>
                        <td className="num v2bc-col-geral">
                          <span className="v2bc-nota">
                            <span className="v2bc-nota-trilho" aria-hidden="true"><span style={{ width: `${r.geral == null ? 0 : Math.max(0, Math.min(100, r.geral))}%` }} /></span>
                            <b>{nr(r.geral)}</b>
                          </span>
                        </td>
                        <td className="num">{nr(r.playbook)}</td><td className="num">{pct(r.passo)}</td>
                        <td className="num">{fmt1(r.trocas)}</td><td className="num">{fmt1(r.portoes)}</td><td className="num">{pct(r.objecao)}</td><td className="num">{fmt1(r.recuperadas)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="v2bc-bloco">
              <h4>Cada conversa</h4>
              <div className="v2bc-tabela v2bc-densa" tabIndex={0} role="region" aria-label="Cada conversa da bancada">
                <table>
                  <thead>
                    <tr>
                      <th className="num">#</th><th>Comprador</th><th>Perfil</th><th className="num">Trocas</th><th>Terminou</th><th>Passo combinado</th>
                      <th className="num">Portões</th><th>Confiança</th><th className="num">Geral</th><th className="num">Playbook</th>
                      <th className="num">Agress.</th><th className="num">Avisos</th><th className="num">Refeitos</th><th><span className="v2bc-sr">Abrir</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.linhas.map((l, i) => {
                      const m = l.m;
                      return (
                        <tr key={l.sessaoId} className={m.erro ? 'v2bc-linha-erro' : ''}>
                          <td className="num v2bc-indice">{i + 1}</td><td>{curto(m.comprador)}</td><td>{perfilNome(m.perfil)}</td><td className="num">{m.trocas}</td>
                          <td className={m.terminou ? '' : 'v2bc-nao'}>{m.terminou ? 'sim' : 'não'}</td><td className="v2bc-passo">{m.erro || m.passo}</td><td className="num">{m.portoes}</td><td>{m.confianca}</td>
                          <td className="num v2bc-forte">{m.geral ?? '–'}</td><td className="num">{m.playbook ?? '–'}</td><td className="num">{m.posicao || '–'}</td>
                          <td className={`num${m.avisos ? ' v2bc-alerta' : ''}`}>{m.avisos}</td><td className="num">{m.refeitos}</td>
                          <td><button className="btn btn-link v2bc-ver" onClick={() => navigate(`/conversas/${l.sessaoId}`)}>ver</button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
