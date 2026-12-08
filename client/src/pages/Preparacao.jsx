import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../api';
import Markdown from '../components/Markdown';
import { lerCfg, gravarCfg, ICONE_CANAL, iniciais, Fala } from '../treino';
import '../ux/preparo_material.css';

// Setas, Home e End movem a escolha num grupo (abas e opções).
function proximoPorTecla(tecla, atual, total) {
  if (tecla === 'ArrowRight' || tecla === 'ArrowDown') return (atual + 1) % total;
  if (tecla === 'ArrowLeft' || tecla === 'ArrowUp') return (atual - 1 + total) % total;
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return total - 1;
  return null;
}

// Antes da conversa: a ficha do caso (o que o vendedor sabe), o portfólio, o
// playbook e como a conversa vai ser avaliada. Os critérios ficam sempre à
// vista e o botão de começar fica preso ao pé da tela.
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
  // A mesma conversa de exemplo do «Como funciona», neste comprador.
  const verExemplar = () => abrir({ modo: 'avatar', perfil: 'exemplar', modoAval: 'geral', demo: true });

  if (error && !comprador) return <div className="alert error">{error}</div>;
  if (!comprador || !mat) {
    return <div className="card carregando" role="status"><span className="spinner" aria-hidden="true" /> Carregando a preparação…</div>;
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

  return (
    <div className="prep-pagina">
      <div className="page-header">
        <div className="eyebrow"><Link to="/simulacoes">Simular</Link> · Preparação</div>
        <div className="prep-titulo">
          <span className="comprador-avatar grande" aria-hidden="true">{iniciais(comprador)}</span>
          <div>
            <p className="funil-rotulo"><strong>{comprador.tipoRotulo}</strong> <span>· {comprador.situacao}</span></p>
            <h2>{comprador.nome}</h2>
            <p style={{ margin: 0 }}>{comprador.empresa}</p>
            <div className="comprador-tags">
              <span className="tag-pill tag-canal">{ICONE_CANAL[comprador.canal]} {comprador.canalNome}, {comprador.duracao}</span>
              <span className="tag-pill">Dificuldade: {comprador.dificuldade}</span>
            </div>
          </div>
        </div>
        <div className="ornament" />
      </div>

      {previa && (
        <section className="prep-previa" aria-labelledby="prep-previa-titulo">
          <h3 id="prep-previa-titulo">
            Mensagem que chegou {previa.dia}{previa.hora ? `, às ${previa.hora}` : ''}
          </h3>
          <div className="prep-previa-bolha"><Fala texto={previa.texto} /></div>
          <p>A conversa começa a partir daqui.</p>
        </section>
      )}

      <div className="prep-grade">
        <div className="prep-principal">
          <div className="prep-abas" role="tablist" aria-label="Material de preparo">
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
                className={`prep-aba ${aba === k ? 'ativa' : ''}`}
                onClick={() => setAba(k)}
                onKeyDown={(e) => teclaAbas(e, i)}
              >
                {rotulo}
              </button>
            ))}
          </div>

          <div className="card prep-conteudo" role="tabpanel" id="prep-painel" aria-labelledby={`prep-aba-${aba}`} tabIndex={0}>
            {aba === 'ficha' && <Markdown text={comprador.ficha} />}
            {aba === 'portfolio' && <Markdown text={mat.portfolio} />}
            {aba === 'playbook' && (
              <>
                {!pb && <p className="dica-geral">Na avaliação geral ninguém espera que você conheça o playbook. Ele está aqui para consulta.</p>}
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
                <ol className="criterios-lista">
                  {mat.criterios.map((c) => (
                    <li key={c.id}><strong className="criterio-nome">{c.nome}:</strong> {c.definicao}</li>
                  ))}
                </ol>
                {pb && (
                  <>
                    <h5>As etapas do playbook nesta conversa</h5>
                    <ul className="etapas-lembrete">
                      {etapas.map((e) => <li key={e.id}><b>{e.nome}</b> {e.lembrete}</li>)}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <aside className="prep-lado" aria-labelledby="prep-criterios-titulo">
          <h3 id="prep-criterios-titulo">O que vai ser avaliado</h3>
          <p className="prep-lado-sub">
            {pb ? 'Oito critérios (30% da nota) e as etapas do playbook (70%).' : 'Oito critérios de venda, cada um de 0 a 10.'}
          </p>
          <ol className="prep-criterios">
            {mat.criterios.map((c) => <li key={c.id}>{c.nome}</li>)}
          </ol>
          {pb && etapas.length > 0 && (
            <>
              <h4>Etapas do playbook</h4>
              <ul className="prep-criterios prep-etapas">
                {etapas.map((e) => <li key={e.id}>{e.nome}</li>)}
              </ul>
            </>
          )}
          <button type="button" className="prep-lado-link" onClick={() => { setAba('avaliacao'); abasRef.current[3]?.focus(); }}>
            Ver a definição de cada critério
          </button>
        </aside>
      </div>

      <section className="prep-antes" aria-labelledby="prep-antes-titulo">
        <h3 id="prep-antes-titulo" className="sr-titulo">Antes de começar</h3>
        <div className="prep-modo">
          <span id="prep-modo-rotulo">Avaliação:</span>
          <div className="seg" role="radiogroup" aria-labelledby="prep-modo-rotulo">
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
          <p>
            {comprador.inicio || 'Quem começa é você.'} A conversa termina quando o comprador encerra ou quando você
            clica em «Encerrar e avaliar», que fica disponível a partir da segunda troca.
          </p>
        </div>
        {mat.prontos.avatar && (
          <div className="prep-exemplo">
            <p>Quer ver antes como uma boa conversa com {comprador.curto || comprador.nome} pode ir?</p>
            <button type="button" className="btn prep-exemplo-btn" onClick={verExemplar} disabled={iniciando}>
              Ver o vendedor-IA exemplar neste caso
            </button>
          </div>
        )}
      </section>

      <div className="prep-barra">
        <p className="prep-barra-regras">
          Comprador simulado por IA · você digita o que diria · até {comprador.maxTrocas} trocas · seu gestor vê a conversa e a nota
        </p>
        {!mat.prontos.conversa && (
          <p className="prep-barra-aviso">A conversa ainda não pode começar: o gestor precisa concluir a configuração do treino.</p>
        )}
        {error && <div className="alert error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-lg prep-comecar" onClick={iniciar} disabled={iniciando || !mat.prontos.conversa}>
          {iniciando ? 'Abrindo…' : 'Começar a conversa'}
        </button>
      </div>
    </div>
  );
}
