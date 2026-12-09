import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { lerCfg, gravarCfg, ICONE_CANAL } from '../treino';
import { estadoPorComprador, frasePorComprador } from '../simulacoes';
import '../ux/navegacao.css';
import '../ux/v2_simular.css';

// "Simular": a escolha do comprador. Um botão por cartão; o vendedor-IA é um
// link. Os ajustes de bastidor (modo de avaliação, respostas rápidas,
// bastidores) ficam só para o gestor.
export default function Simulacoes({ user }) {
  const [compradores, setCompradores] = useState(null);
  const [mat, setMat] = useState(null);
  const [sessoes, setSessoes] = useState(null);
  const [cfg, setCfg] = useState(lerCfg);
  const [assistir, setAssistir] = useState(null); // comprador escolhido para o vendedor-IA
  const [perfil, setPerfil] = useState('intuitivo');
  const [abrindo, setAbrindo] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin';
  const modalRef = useRef(null);
  const voltarFocoRef = useRef(null);

  useEffect(() => {
    Promise.all([api.compradores(), api.materiais()])
      .then(([c, m]) => { setCompradores(c); setMat(m); })
      .catch((e) => setError(e.message));
    api.sessoes().then(setSessoes).catch(() => setSessoes([]));
  }, [user.id]);

  // Janela do vendedor-IA: foco dentro dela, Esc fecha, foco volta ao link.
  useEffect(() => {
    const caixa = assistir && modalRef.current;
    if (caixa) (caixa.querySelector('input:checked') || caixa.querySelector('input, button'))?.focus();
  }, [assistir]);
  useEffect(() => {
    if (!assistir) return undefined;
    const caixa = modalRef.current;
    function tecla(e) {
      if (e.key === 'Escape' && !abrindo) { e.preventDefault(); fecharAssistir(); return; }
      if (e.key !== 'Tab' || !caixa) return;
      // Do grupo de rádios, só o marcado recebe Tab.
      const foco = [...caixa.querySelectorAll('input:not([type=radio]), input[type=radio]:checked, button:not(:disabled), a[href]')];
      if (!foco.length) return;
      const primeiro = foco[0]; const ultimo = foco[foco.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [assistir, abrindo]);

  function abrirAssistir(c, e) {
    voltarFocoRef.current = e.currentTarget;
    setAssistir(c);
    setPerfil('intuitivo');
  }
  function fecharAssistir() {
    setAssistir(null);
    setTimeout(() => voltarFocoRef.current?.focus(), 0);
  }

  function mudar(parcial) { setCfg(gravarCfg(parcial)); }

  async function comecarAvatar() {
    setAbrindo(true);
    setError('');
    try {
      const s = await api.iniciarSessao({
        compradorId: assistir.id, modo: 'avatar', perfil, modoAval: cfg.modoAval, rapido: cfg.rapido,
      });
      navigate(`/conversa/${s.id}`);
    } catch (e) {
      setError(e.message);
      setAbrindo(false);
      setAssistir(null);
    }
  }

  const prontos = mat?.prontos || {};
  const playbookPronto = prontos.playbook !== false;
  const estados = sessoes ? estadoPorComprador(sessoes, user.id) : {};
  // A próxima parada do percurso (a primeira ainda não feita) leva o único
  // botão cheio; as outras ficam com o contorno. Só depois de saber o estado.
  const proxima = sessoes && compradores
    ? compradores.find((c) => !(estados[c.id] && estados[c.id].feitas > 0))
    : null;

  return (
    <div className="nav-pagina v2-simular">
      <header className="v2s-cabeca">
        <h2>Simular</h2>
        <p>Escolha o comprador. Cada simulação termina com uma avaliação e um retorno escrito.</p>
      </header>

      {error && <div className="alert error" role="alert">{error}</div>}

      {mat && !prontos.conversa && (
        <div className="alert warn">
          {isAdmin
            ? <>A simulação ainda não está liberada: suba os prompts em <Link to="/admin/prompts">Gestão → Prompts</Link>.</>
            : 'A simulação ainda não está liberada. Avise seu gestor.'}
        </div>
      )}

      {!compradores && !error ? (
        <div className="v2s-vazio" role="status"><span className="spinner" aria-hidden="true" /> <span>Carregando os compradores…</span></div>
      ) : compradores && compradores.length === 0 ? (
        <p className="v2s-vazio">
          {isAdmin
            ? 'Nenhum comprador cadastrado ainda. Suba os compradores em Gestão → Prompts.'
            : 'Ainda não há compradores para simular. Avise seu gestor.'}
        </p>
      ) : compradores ? (
        <section aria-labelledby="v2s-percurso-titulo">
          <h3 id="v2s-percurso-titulo" className="v2s-percurso-titulo">O caminho do cliente</h3>
          <ol className="v2s-percurso">
            {compradores.map((c, i) => {
              const e = estados[c.id];
              const feita = !!(e && e.feitas > 0);
              // O trecho até a parada seguinte só se pinta se as duas já foram feitas.
              const prox = compradores[i + 1] && estados[compradores[i + 1].id];
              const trechoFeito = feita && !!(prox && prox.feitas > 0);
              const destaque = proxima && proxima.id === c.id;
              return (
                <li key={c.id} className={`v2s-parada${feita ? ' feita' : ''}${trechoFeito ? ' trecho-feito' : ''}`}>
                  <span className="v2s-no" aria-hidden="true">{feita ? '✓' : ''}</span>
                  <div className="v2s-cartao">
                    <span className="v2s-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <div className="v2s-corpo">
                      <p className="v2s-etapa">
                        <span className="v2s-icone" aria-hidden="true">{ICONE_CANAL[c.canal]}</span>
                        {c.tipoRotulo}
                      </p>
                      <div className="v2s-quem">
                        <h4 className="v2s-nome">{c.nome}</h4>
                        <p className="v2s-empresa">{c.empresa}</p>
                      </div>
                      <p className="v2s-situacao">{c.situacao}</p>
                      <p className="v2s-resumo">{c.resumo}</p>
                      <dl className="v2s-meta">
                        <div><dt>Canal</dt><dd>{c.canalNome}, {c.duracao}</dd></div>
                        <div><dt>Dificuldade</dt><dd>{c.dificuldade}</dd></div>
                      </dl>
                      <p className="v2s-estado">{sessoes ? frasePorComprador(e) : ' '}</p>
                      <div className="v2s-acoes">
                        <button
                          className={`btn ${destaque ? 'btn-primary' : 'btn-outline'}`}
                          disabled={!prontos.conversa}
                          onClick={() => navigate(`/compradores/${c.id}`)}
                          aria-label={`Conversar com ${c.nome}`}
                        >
                          Conversar
                        </button>
                        {prontos.avatar && (
                          <button className="btn btn-link v2s-assistir" onClick={(ev) => abrirAssistir(c, ev)}>
                            Assistir o vendedor-IA nesta conversa
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {isAdmin && (
        <details className="v2s-gestor">
          <summary>
            <span className="v2s-gestor-titulo">Ajustes do gestor</span>
            <span className="v2s-gestor-nota">Valem para este navegador.</span>
          </summary>
          <div className="v2s-gestor-corpo">
            <fieldset className="modo-aval">
              <legend>Como avaliar</legend>
              <label className={cfg.modoAval === 'geral' ? 'ativo' : ''}>
                <input type="radio" name="modo-aval" value="geral" checked={cfg.modoAval === 'geral'} onChange={() => mudar({ modoAval: 'geral' })} />
                <span><b>Avaliação geral</b><small>Mede a venda feita do jeito de cada um, sem exigir o playbook.</small></span>
              </label>
              <label className={`${cfg.modoAval === 'playbook' ? 'ativo' : ''}${playbookPronto ? '' : ' desativado'}`}>
                <input type="radio" name="modo-aval" value="playbook" checked={cfg.modoAval === 'playbook'} disabled={!playbookPronto} onChange={() => mudar({ modoAval: 'playbook' })} />
                <span><b>Pelo playbook</b><small>A estrutura da conversa também é conferida contra o <Link to="/material/playbook">playbook</Link>.</small></span>
              </label>
            </fieldset>
            <fieldset className="v2s-gestor-testes">
              <legend>Para testar</legend>
              <label className="toggle-estado">
                <input type="checkbox" checked={cfg.rapido} onChange={(ev) => mudar({ rapido: ev.target.checked })} />
                Respostas rápidas, para testar
              </label>
              <label className="toggle-estado">
                <input type="checkbox" checked={cfg.bastidores} onChange={(ev) => mudar({ bastidores: ev.target.checked })} />
                Mostrar bastidores do comprador
              </label>
            </fieldset>
          </div>
        </details>
      )}

      <p className="nota-ilustrativa v2s-nota">
        Dados institucionais da apresentação da Aura Saúde (2026). Produtos, preços e regras comerciais
        ilustrativos, para o treino. <Link to="/material/portfolio">Abrir o portfólio</Link>
      </p>

      {assistir && mat && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget && !abrindo) fecharAssistir(); }}>
          <div className="modal" style={{ maxWidth: 560 }} role="dialog" aria-modal="true" aria-labelledby="assistir-titulo" ref={modalRef}>
            <h3 id="assistir-titulo">Assistir o vendedor-IA com {assistir.nome}</h3>
            <p className="modal-sub">
              Um vendedor simulado conversa no seu lugar, com o perfil que você escolher. Você assiste e,
              no fim, vê a avaliação.
            </p>
            <div className="perfis" role="radiogroup" aria-label="Perfil do vendedor-IA">
              {mat.perfis.map((p) => (
                <label key={p.id} className={perfil === p.id ? 'ativo' : ''}>
                  <input type="radio" name="perfil" value={p.id} checked={perfil === p.id} onChange={() => setPerfil(p.id)} />
                  <span><b>{p.nome}</b><small>{p.resumo}</small></span>
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={fecharAssistir} disabled={abrindo}>Cancelar</button>
              <button type="button" className="btn btn-primary" onClick={comecarAvatar} disabled={abrindo}>
                {abrindo ? 'Abrindo…' : 'Começar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
