import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { ICONE_CANAL } from '../treino';
import '../ux/como_funciona.css';

const PASSOS = [
  {
    titulo: 'Escolha o comprador',
    texto: 'São três, um por momento do cliente: prospecção, proposta e renovação.',
  },
  {
    titulo: 'Leia a ficha',
    texto: 'Ela diz o que você sabe antes de falar. O portfólio, com planos e preços, fica à mão durante a conversa.',
  },
  {
    titulo: 'Escreva o que você diria',
    texto: 'A conversa é por escrito, mesmo quando o canal é ligação ou videochamada. O comprador reage ao que você faz; não há roteiro para decorar.',
  },
  {
    titulo: 'Encerre quando quiser',
    texto: 'O botão "Encerrar e avaliar" libera depois de duas trocas. A conversa também acaba quando o comprador decide ou no limite de trocas.',
  },
  {
    titulo: 'Leia o retorno',
    texto: 'Um retorno escrito aponta o momento da conversa, o porquê e o que fazer diferente. Junto vêm a análise de cada critério e uma nota de 0 a 100.',
  },
];

// Como funciona: a primeira porta do vendedor novo. Três cards sobre o fundo
// tingido: os passos com o caminho para a primeira simulação, uma conversa de
// exemplo conduzida pelo vendedor-IA e, recolhido, o que conta na avaliação.
export default function ComoJogar() {
  const [compradores, setCompradores] = useState(null);
  const [mat, setMat] = useState(null);
  const [escolhido, setEscolhido] = useState(null);
  const [abrindo, setAbrindo] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.compradores(), api.materiais()])
      .then(([c, m]) => { setCompradores(c); setMat(m); setEscolhido(c[0]?.id || null); })
      .catch((e) => setError(e.message));
  }, []);

  async function assistir() {
    setAbrindo(true);
    setError('');
    try {
      const s = await api.iniciarSessao({ compradorId: escolhido, modo: 'avatar', perfil: 'exemplar', modoAval: 'geral', demo: true });
      navigate(`/conversa/${s.id}`);
    } catch (e) {
      setError(e.message);
      setAbrindo(false);
    }
  }

  const pronto = mat?.prontos?.avatar;

  return (
    <div className="como-funciona">
      <div className="page-header">
        <div className="eyebrow">Primeiros passos</div>
        <h2>Como <span className="accent">funciona</span></h2>
        <p>Você conversa por escrito com um comprador simulado e recebe um retorno sobre o que fez. São cinco passos.</p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error">{error}</div>}

      {/* Card dos passos: a lista lida de cima a baixo (número, título, texto,
          separados por fios finos dentro do card) e, no pé do card, o botão principal. */}
      <div className="cf-card cf-card-faixa cf-passos-card">
        <ol className="cf-passos" aria-label="Os cinco passos">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <span className="cf-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>

        <div className="cf-comecar">
          <Link to="/simulacoes" className="btn btn-primary btn-lg">Fazer a primeira simulação</Link>
          <a href="#conversa-de-exemplo" className="cf-link">Prefere ver antes? Veja uma conversa de exemplo</a>
        </div>
      </div>

      <section id="conversa-de-exemplo" className="cf-card cf-card-faixa cf-exemplo" aria-labelledby="cf-exemplo-titulo">
        <div className="cf-exemplo-texto">
          <div className="eyebrow">Conversa de exemplo</div>
          <h3 id="cf-exemplo-titulo">Veja uma conversa inteira antes de fazer a sua</h3>
          <p>
            Um vendedor simulado conduz a conversa seguindo o playbook. Você assiste e, ao lado, lê o que
            reparar em cada fase. No fim, vê a avaliação, como numa conversa sua.
          </p>
          <p className="cf-exemplo-nota">Ela fica no seu histórico como conversa assistida e não conta como tentativa sua.</p>
        </div>

        <div className="cf-exemplo-escolha">
          {!compradores && !error ? (
            <span className="carregando-linha" role="status"><span className="spinner spinner-sm" aria-hidden="true" /> Carregando os compradores…</span>
          ) : compradores && compradores.length > 0 ? (
            <>
              <div className="cf-compradores" role="radiogroup" aria-labelledby="cf-compradores-rotulo">
                <span id="cf-compradores-rotulo" className="cf-compradores-rotulo">Com qual comprador</span>
                {compradores.map((c) => (
                  <label key={c.id} className={escolhido === c.id ? 'ativo' : ''}>
                    <input type="radio" name="comprador-demo" value={c.id} checked={escolhido === c.id} onChange={() => setEscolhido(c.id)} />
                    <span className="cf-radio" aria-hidden="true" />
                    <span className="cf-comprador">
                      <b>{c.nome}</b>
                      <small>{c.tipoRotulo}, {c.canalNome}</small>
                    </span>
                    <span className="cf-canal" aria-hidden="true">{ICONE_CANAL[c.canal]}</span>
                  </label>
                ))}
              </div>
              <div className="cf-exemplo-acoes">
                <button className="btn btn-outline" onClick={assistir} disabled={!pronto || !escolhido || abrindo}>
                  {abrindo ? 'Abrindo…' : 'Ver uma conversa de exemplo'}
                </button>
                {mat && !pronto && <span className="cf-aviso">A conversa de exemplo ainda não está disponível. Avise o seu gestor.</span>}
              </div>
            </>
          ) : (
            <p className="cf-aviso">Nenhum comprador cadastrado ainda.</p>
          )}
        </div>
      </section>

      {mat && mat.criterios.length > 0 && (
        <details className="cf-card cf-criterios">
          <summary>
            <span className="cf-criterios-titulo">O que conta na avaliação</span>
            <small>{mat.criterios.length} critérios</small>
            <span className="cf-seta" aria-hidden="true" />
          </summary>
          <dl className="cf-criterios-lista">
            {mat.criterios.map((c) => (
              <div key={c.id}>
                <dt>{c.nome}</dt>
                <dd>{c.definicao}</dd>
              </div>
            ))}
          </dl>
          <p className="nota-ilustrativa cf-criterios-nota">
            Na avaliação pelo playbook, a estrutura da conversa também conta (Intro, Disco, Pitch e Close).{' '}
            <Link to="/material/playbook">Abrir o playbook</Link>
          </p>
        </details>
      )}

      <p className="cf-fim">
        <Link to="/simulacoes" className="cf-link">Fazer a primeira simulação</Link>
      </p>
    </div>
  );
}
