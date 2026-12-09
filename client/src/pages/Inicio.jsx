import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { ICONE_CANAL } from '../treino';
import { ICONS } from '../icons';
import {
  SIMULACOES, ATENDIMENTO_REAL, estadoPorComprador, frasePorComprador, proximoPasso,
  retornoVisto, marcarRetornoVisto,
} from '../simulacoes';
import '../ux/navegacao.css';

function Carregando({ texto = 'Carregando…' }) {
  return (
    <div className="nav-carregando" role="status">
      <span className="spinner" aria-hidden="true" /> <span>{texto}</span>
    </div>
  );
}

// O bloco "Próximo passo": a única ação que importa agora, pelo estado real.
function ProximoPasso({ passo, primeiro, liberado, isAdmin }) {
  if (!liberado) {
    return (
      <section className="nav-proximo nav-proximo-aviso" aria-labelledby="proximo-titulo">
        <h3 id="proximo-titulo" className="nav-proximo-rotulo">Próximo passo</h3>
        {isAdmin ? (
          <p className="nav-proximo-frase">A simulação ainda não está liberada: suba os prompts em <Link to="/admin/prompts">Gestão → Prompts</Link>.</p>
        ) : (
          <p className="nav-proximo-frase">A simulação ainda não está liberada. Avise seu gestor.</p>
        )}
      </section>
    );
  }

  const s = passo.sessao;
  const nome = s?.compradorNome;
  let frase; let acoes;
  switch (passo.tipo) {
    case 'continuar':
      frase = <>Você parou no meio da simulação com <b>{nome}</b>.</>;
      acoes = <Link className="btn btn-primary" to={`/conversa/${s.id}`}>Continuar a simulação</Link>;
      break;
    case 'avaliar':
      frase = <>A simulação com <b>{nome}</b> terminou e ainda não foi avaliada.</>;
      acoes = <Link className="btn btn-primary" to={`/conversa/${s.id}`}>Pedir a avaliação</Link>;
      break;
    case 'aguardar':
      frase = <>O retorno da simulação com <b>{nome}</b> está sendo escrito. Leva alguns minutos.</>;
      acoes = <Link className="btn btn-primary" to={`/conversas/${s.id}`}>Acompanhar o retorno</Link>;
      break;
    case 'falhou':
      frase = <>A avaliação da simulação com <b>{nome}</b> não terminou. Dá para pedir de novo.</>;
      acoes = <Link className="btn btn-primary" to={`/conversas/${s.id}`}>Ver e avaliar de novo</Link>;
      break;
    case 'retorno': {
      const visto = retornoVisto(s.id);
      const ler = (
        <Link className={visto ? 'btn btn-link' : 'btn btn-primary'} to={`/conversas/${s.id}`} onClick={() => marcarRetornoVisto(s.id)}>
          {visto ? 'Reler o retorno' : 'Ler o retorno'}
        </Link>
      );
      const refazer = (
        <Link className={visto ? 'btn btn-primary' : 'btn btn-link'} to={`/compradores/${s.compradorId}`}>
          Refazer com {nome}
        </Link>
      );
      frase = visto
        ? <>Você já leu o retorno da simulação com <b>{nome}</b>. Refazer agora fixa o que ele apontou.</>
        : <>O retorno da sua simulação com <b>{nome}</b> está pronto.</>;
      acoes = visto ? <>{refazer}{ler}</> : <>{ler}{refazer}</>;
      break;
    }
    default:
      frase = primeiro
        ? <>Comece pela primeira conversa do caminho do cliente: <b>{primeiro.nome}</b>, {primeiro.tipoRotulo?.toLowerCase()}.</>
        : <>Comece pela sua primeira simulação.</>;
      acoes = (
        <>
          <Link className="btn btn-primary" to={primeiro ? `/compradores/${primeiro.id}` : '/simulacoes'}>Fazer a primeira simulação</Link>
          <Link className="btn btn-link" to="/como-funciona">Ver antes como funciona</Link>
        </>
      );
  }

  return (
    <section className="nav-proximo" aria-labelledby="proximo-titulo">
      <h3 id="proximo-titulo" className="nav-proximo-rotulo">Próximo passo</h3>
      <p className="nav-proximo-frase">{frase}</p>
      <div className="nav-proximo-acoes">{acoes}</div>
    </section>
  );
}

// Início do vendedor: o próximo passo, o caminho do cliente com o estado de
// cada parada e, no fim, o que ainda está em produção.
export default function Inicio({ user }) {
  const [compradores, setCompradores] = useState(null);
  const [mat, setMat] = useState(null);
  const [sessoes, setSessoes] = useState(null);
  const [error, setError] = useState('');
  const [erroSessoes, setErroSessoes] = useState('');
  const isAdmin = user.role === 'admin';

  useEffect(() => {
    Promise.all([api.compradores(), api.materiais()])
      .then(([c, m]) => { setCompradores(c); setMat(m); })
      .catch((e) => setError(e.message));
    api.sessoes()
      .then(setSessoes)
      .catch((e) => { setSessoes([]); setErroSessoes(e.message); });
  }, [user.id]);

  const primeiroNome = String(user.name || '').trim().split(/\s+/)[0];
  const carregado = compradores && mat && sessoes;
  const estados = sessoes ? estadoPorComprador(sessoes, user.id) : {};
  const passo = sessoes ? proximoPasso(sessoes, user.id) : null;
  const liberado = !!mat?.prontos?.conversa;
  const emProducao = SIMULACOES.filter((s) => s.status === 'em_producao');

  return (
    <div className="nav-pagina nav-inicio">
      <div className="nav-abertura">
        <header className="nav-abertura-cabeca">
          <h2>{primeiroNome ? `Olá, ${primeiroNome}` : 'Início'}</h2>
          <Link to="/como-funciona" className="nav-abertura-link">{ICONS.comoJogar} Como funciona</Link>
        </header>
        {!carregado && !error && <Carregando />}
        {carregado && (
          <ProximoPasso passo={passo} primeiro={compradores[0]} liberado={liberado} isAdmin={isAdmin} />
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      {carregado && (
        <>
          {erroSessoes && (
            <p className="nav-nota">Não deu para carregar suas simulações anteriores ({erroSessoes}). O resto da página funciona.</p>
          )}

          {compradores.length > 0 && (
            <section className="nav-caminho" aria-labelledby="caminho-titulo">
              <div className="secao-titulo">
                <h3 id="caminho-titulo">O caminho do cliente</h3>
                <Link to="/simulacoes">Ver os compradores em detalhe</Link>
              </div>
              <ol className="nav-caminho-lista">
                {compradores.map((c, i) => {
                  const e = estados[c.id];
                  const feita = !!(e && e.feitas > 0);
                  // O trecho até a parada seguinte só se pinta se as duas já foram feitas.
                  const prox = compradores[i + 1] && estados[compradores[i + 1].id];
                  const trechoFeito = feita && !!(prox && prox.feitas > 0);
                  return (
                    <li key={c.id} className={`nav-parada${feita ? ' feita' : ''}${trechoFeito ? ' trecho-feito' : ''}`}>
                      <span className="nav-parada-no" aria-hidden="true">{feita ? '✓' : ''}</span>
                      <div className="nav-parada-cartao">
                        <span className="nav-parada-marco" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                        <div className="nav-parada-corpo">
                          <p className="nav-parada-etapa">
                            <span className="nav-parada-icone" aria-hidden="true">{ICONE_CANAL[c.canal]}</span>
                            {c.tipoRotulo}
                          </p>
                          <h4 className="nav-parada-nome">{c.nome}</h4>
                          <p className="nav-parada-empresa">{c.empresa}</p>
                          <p className="nav-parada-estado">{frasePorComprador(e)}</p>
                          {liberado && (
                            <Link className="btn btn-outline nav-parada-botao" to={`/compradores/${c.id}`} aria-label={`Simular com ${c.nome}`}>
                              {feita ? 'Simular de novo' : 'Simular'}
                            </Link>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          <p className="nav-nota">
            Material de apoio: <Link to="/material/playbook">playbook</Link> e <Link to="/material/portfolio">portfólio da Aura</Link>.
          </p>
        </>
      )}

      <section className="nav-em-breve" aria-labelledby="em-breve-titulo">
        <div className="secao-titulo">
          <h3 id="em-breve-titulo">O que vem aí</h3>
          <span>em produção, ainda sem data</span>
        </div>
        <ul className="nav-em-breve-lista">
          {[ATENDIMENTO_REAL, ...emProducao].map((s) => (
            <li key={s.nome}>
              <h4>{s.nome}</h4>
              <p>{s.resumo}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
