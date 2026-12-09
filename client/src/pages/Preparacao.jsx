import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../api';
import Markdown from '../components/Markdown';
import { lerCfg, gravarCfg, ICONE_CANAL, iniciais, Fala } from '../treino';
import '../ux/preparo_material.css';
import '../ux/v2_preparacao.css';

// Setas, Home e End movem a escolha num grupo (abas e opções).
function proximoPorTecla(tecla, atual, total) {
  if (tecla === 'ArrowRight' || tecla === 'ArrowDown') return (atual + 1) % total;
  if (tecla === 'ArrowLeft' || tecla === 'ArrowUp') return (atual - 1 + total) % total;
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return total - 1;
  return null;
}

// Antes da conversa: a ficha do caso (o que o vendedor sabe), o portfólio, o
// playbook e como a conversa vai ser avaliada. Os critérios e a escolha da
// avaliação ficam juntos ao lado; o botão de começar fica preso ao pé da tela.
export default function Preparacao() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [comprador, setComprador] = useState(null);
  const [mat, setMat] = useState(null);
  const [cfg, setCfg] = useState(lerCfg);
  const [aba, setAba] = useState('ficha');
  const [error, setError] = useState('');
  const [iniciando, setIniciando] = useState(false);
  const abasRef = useRef([]);
  const modosRef = useRef([]);

  useEffect(() => {
    Promise.all([api.comprador(id), api.materiais()])
      .then(([c, m]) => { setComprador(c); setMat(m); })
      .catch((e) => setError(e.message));
  }, [id]);

  async function abrir(dados) {
    setIniciando(true);
    setError('');
    try {
      const s = await api.iniciarSessao({ compradorId: id, ...dados });
      navigate(`/conversa/${s.id}`);
    } catch (e) {
      setError(e.message);
      setIniciando(false);
    }
  }
  const iniciar = () => abrir({ modo: 'manual', modoAval: cfg.modoAval, rapido: cfg.rapido });
  // A mesma conversa de exemplo do "Como funciona", neste comprador.
  const verExemplar = () => abrir({ modo: 'avatar', perfil: 'exemplar', modoAval: 'geral', demo: true });

  // Carregando e erro mantêm o caminho de volta (Simular) no mesmo lugar da página pronta.
  const migalha = <div className="eyebrow"><Link to="/simulacoes">Simular</Link> · Preparação</div>;
  if (error && !comprador) {
    return (
      <div className="v2-preparacao v2p-estado">
        {migalha}
        <div className="alert error" role="alert">{error}</div>
      </div>
    );
  }
  if (!comprador || !mat) {
    return (
      <div className="v2-preparacao v2p-estado">
        {migalha}
        <p className="v2p-carregando" role="status"><span className="spinner" aria-hidden="true" /> Carregando a preparação…</p>
      </div>
    );
  }

  const pb = cfg.modoAval === 'playbook';
  const etapas = mat.etapas.filter((e) => e.contatos.includes(comprador.tipo));
  const abas = [
    ['ficha', 'Ficha do caso'],
    ['portfolio', 'Portfólio da Aura'],
    ['playbook', pb ? 'Playbook' : 'Playbook (opcional)'],
    ['avaliacao', 'Critérios em detalhe'],
  ];
  const modos = [
    { k: 'geral', rotulo: 'Geral', pode: true },
    { k: 'playbook', rotulo: 'Pelo playbook', pode: !!mat.prontos.playbook },
  ];
  // Opção que recebe o Tab: a marcada, se estiver disponível; senão a geral
  // (um modo guardado que ficou indisponível não pode prender o grupo).
  const modoComTab = modos.some((m) => m.k === cfg.modoAval && m.pode) ? cfg.modoAval : 'geral';
  const previa = comprador.previa;

  function teclaAbas(e, i) {
    const n = proximoPorTecla(e.key, i, abas.length);
    if (n == null) return;
    e.preventDefault();
    setAba(abas[n][0]);
    abasRef.current[n]?.focus();
  }

  function escolherModo(k) { setCfg(gravarCfg({ modoAval: k })); }
  function teclaModos(e, i) {
    const disponiveis = modos.map((m, j) => (m.pode ? j : null)).filter((j) => j != null);
    const pos = disponiveis.indexOf(i);
    const n = proximoPorTecla(e.key, pos, disponiveis.length);
    if (n == null) return;
    e.preventDefault();
    const j = disponiveis[n];
    escolherModo(modos[j].k);
    modosRef.current[j]?.focus();
  }

  // Ordem da página: quem é o comprador → o caso (e o material de consulta) →
  // o que vai ser avaliado, com a escolha da avaliação → como a conversa anda →
  // começar. A barra de começar fica presa ao pé da tela enquanto se lê.
  return (
    <div className="prep-pagina v2-preparacao">
      <header className="v2p-cabeca">
        {migalha}
        <div className="v2p-quem">
          <span className="comprador-avatar" aria-hidden="true">{iniciais(comprador)}</span>
          <div className="v2p-quem-texto">
            <p className="v2p-funil"><strong>{comprador.tipoRotulo}</strong> · {comprador.situacao}</p>
            <h2>{comprador.nome}</h2>
            <p className="v2p-empresa">{comprador.empresa}</p>
          </div>
        </div>
        <p className="v2p-meta">
          <span className="v2p-canal">{ICONE_CANAL[comprador.canal]} {comprador.canalNome}, {comprador.duracao}</span>
          <span className="v2p-sep" aria-hidden="true" />
          <span>Dificuldade: <strong>{comprador.dificuldade}</strong></span>
        </p>
      </header>

      <div className="v2p-grade">
        <div className="v2p-principal">
          {previa && (
            <section className="v2p-previa v2p-cartao" aria-labelledby="prep-previa-titulo">
              <h3 id="prep-previa-titulo">
                Mensagem que chegou {previa.dia}{previa.hora ? `, às ${previa.hora}` : ''}
              </h3>
              <div className="v2p-bolha"><Fala texto={previa.texto} /></div>
              <p>A conversa começa a partir daqui.</p>
            </section>
          )}

          <div className="v2p-caso v2p-cartao v2p-faixa">
            <div className="v2p-abas" role="tablist" aria-label="Material de preparo">
              {abas.map(([k, rotulo], i) => (
                <button
                  key={k}
                  ref={(el) => { abasRef.current[i] = el; }}
                  type="button"
                  role="tab"
                  id={`prep-aba-${k}`}
                  aria-selected={aba === k}
                  aria-controls="prep-painel"
                  tabIndex={aba === k ? 0 : -1}
                  className={`v2p-aba ${aba === k ? 'ativa' : ''}`}
                  onClick={() => setAba(k)}
                  onKeyDown={(e) => teclaAbas(e, i)}
                >
                  {rotulo}
                </button>
              ))}
            </div>

            <div
              className={`v2p-painel ${aba === 'ficha' ? 'v2p-painel-ficha' : ''}`}
              role="tabpanel"
              id="prep-painel"
              aria-labelledby={`prep-aba-${aba}`}
              tabIndex={0}
            >
              {aba === 'ficha' && <Markdown text={comprador.ficha} />}
              {aba === 'portfolio' && <Markdown text={mat.portfolio} />}
              {aba === 'playbook' && (
                <>
                  {!pb && <p className="v2p-nota">Na avaliação geral ninguém espera que você conheça o playbook. Ele está aqui para consulta.</p>}
                  <Markdown text={mat.playbook} />
                </>
              )}
              {aba === 'avaliacao' && (
                <div className="md">
                  <p>
                    {pb
                      ? 'Pelo playbook: oito critérios de venda (30% da nota) e as quatro etapas do playbook (70%).'
                      : 'Avaliação geral: oito critérios de venda, cada um de 0 a 10, avaliados pelo que funciona numa venda, do seu jeito. A nota é a média, de 0 a 100.'}
                  </p>
                  <h5>Os critérios</h5>
                  <ol className="v2p-definicoes">
                    {mat.criterios.map((c) => (
                      <li key={c.id}><strong>{c.nome}</strong> <span>{c.definicao}</span></li>
                    ))}
                  </ol>
                  {pb && (
                    <>
                      <h5>As etapas do playbook nesta conversa</h5>
                      <ul className="v2p-definicoes v2p-definicoes-etapas">
                        {etapas.map((e) => <li key={e.id}><strong>{e.nome}</strong> <span>{e.lembrete}</span></li>)}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="v2p-lado v2p-cartao" aria-labelledby="prep-criterios-titulo">
          <h3 id="prep-criterios-titulo">O que vai ser avaliado</h3>
          <div className="v2p-modo">
            <span id="prep-modo-rotulo">Avaliação</span>
            <div className="v2p-seg" role="radiogroup" aria-labelledby="prep-modo-rotulo">
              {modos.map((m, i) => {
                const on = cfg.modoAval === m.k;
                return (
                  <button
                    key={m.k}
                    ref={(el) => { modosRef.current[i] = el; }}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={m.k === modoComTab ? 0 : -1}
                    className={on ? 'on' : ''}
                    disabled={!m.pode}
                    onClick={() => escolherModo(m.k)}
                    onKeyDown={(e) => teclaModos(e, i)}
                  >
                    {m.rotulo}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="v2p-lado-sub">
            {pb ? 'Oito critérios (30% da nota) e as etapas do playbook (70%).' : 'Oito critérios de venda, cada um de 0 a 10.'}
          </p>
          <ol className="v2p-criterios">
            {mat.criterios.map((c, i) => (
              <li key={c.id}><span className="v2p-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{c.nome}</li>
            ))}
          </ol>
          {pb && etapas.length > 0 && (
            <>
              <h4>Etapas do playbook</h4>
              <ol className="v2p-criterios v2p-etapas">
                {etapas.map((e, i) => (
                  <li key={e.id}><span className="v2p-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{e.nome}</li>
                ))}
              </ol>
            </>
          )}
          <button type="button" className="v2p-link" onClick={() => { setAba('avaliacao'); abasRef.current[3]?.focus(); }}>
            Ver a definição de cada critério
          </button>
        </aside>
      </div>

      <section className="v2p-antes v2p-cartao" aria-labelledby="prep-antes-titulo">
        <h3 id="prep-antes-titulo">Antes de começar</h3>
        <p className="v2p-antes-texto">
          {comprador.inicio || 'Quem começa é você.'} A conversa termina quando o comprador encerra ou quando você
          clica em "Encerrar e avaliar", que fica disponível a partir da segunda troca.
        </p>
        {mat.prontos.avatar && (
          <div className="v2p-exemplo">
            <p>Quer ver antes como uma boa conversa com {comprador.curto || comprador.nome} pode ir?</p>
            <button type="button" className="v2p-link" onClick={verExemplar} disabled={iniciando}>
              Ver o vendedor-IA exemplar neste caso
            </button>
          </div>
        )}
      </section>

      <div className="prep-barra v2p-barra">
        <p className="v2p-barra-regras">
          Comprador simulado por IA · você digita o que diria · até {comprador.maxTrocas} trocas · seu gestor vê a conversa e a nota
        </p>
        {!mat.prontos.conversa && (
          <p className="v2p-barra-aviso">A conversa ainda não pode começar: o gestor precisa concluir a configuração do treino.</p>
        )}
        {error && <div className="alert error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-lg v2p-comecar" onClick={iniciar} disabled={iniciando || !mat.prontos.conversa}>
          {iniciando ? 'Abrindo…' : 'Começar a conversa'}
        </button>
      </div>
    </div>
  );
}
