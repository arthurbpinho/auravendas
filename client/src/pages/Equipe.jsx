import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import '../ux/v2_equipe.css';

const NOME_POSICAO = { 1: 'passivo', 2: 'contido', 3: 'assertivo', 4: 'insistente', 5: 'agressivo' };

const num = (x) => (x == null ? '—' : String(x).replace('.', ','));
const dataCurta = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const inteiro = (x) => (x == null ? '—' : Math.round(x));
const ancora = (id) => `vendedor-${String(id).replace(/[^a-z0-9-]/gi, '')}`;

// Intensidade de uma nota de 0 a 10 (0 a 1). A cor sai no CSS (.v2eq-celula):
// o teal da marca misturado à superfície, numa faixa em que o texto fica
// sempre na cor de tinta com contraste AA, nos dois temas.
function corDaNota(n) {
  return { '--f': (Math.max(0, Math.min(10, n)) / 10).toFixed(2) };
}

// Dados da equipe de vendas (gestor): ranking, mapa de critérios e uma ficha
// por vendedor, com a evolução, os critérios e o comentário.
export default function Equipe() {
  const [dados, setDados] = useState(null);
  const [exemplo, setExemplo] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDados(null);
    setError('');
    api.equipe(exemplo).then(setDados).catch((e) => setError(e.message));
  }, [exemplo]);

  const semDados = dados && !dados.exemplo && dados.equipe.avaliadas === 0;

  return (
    <div className="v2-equipe">
      <div className="page-header">
        <div className="eyebrow">Simulação de vendas · gestão</div>
        <h2>Dados da equipe de <span className="accent">vendas</span></h2>
        <p>
          Notas das conversas avaliadas de cada vendedor, os critérios em que cada um vai bem ou mal e um
          comentário sobre o próximo treino. Contam só as conversas próprias: as do vendedor-IA, as
          demonstrações e a bancada ficam de fora.
        </p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error">{error}</div>}

      {exemplo && (
        <div className="v2eq-exemplo" role="status">
          <p>Você está vendo <b>dados fictícios</b>, só para mostrar como o painel fica com uma equipe treinando.</p>
          <button className="btn btn-outline btn-sm" onClick={() => setExemplo(false)}>Voltar aos dados reais</button>
        </div>
      )}

      {!dados && !error && <div className="nav-carregando v2eq-carregando" role="status"><span className="spinner" aria-hidden="true" /> <span>Carregando os dados da equipe…</span></div>}

      {semDados && (
        <div className="v2eq-vazio">
          <h3>Ainda não há conversas avaliadas</h3>
          <p>
            O painel se monta sozinho conforme a equipe conversa e pede a avaliação. Até lá, dá para ver como
            ele fica com uma equipe fictícia.
          </p>
          <button className="btn btn-primary" onClick={() => setExemplo(true)}>Ver um exemplo</button>
        </div>
      )}
      {semDados && dados.vendedores.length > 0 && <Fichas dados={dados} />}

      {dados && !semDados && <Painel dados={dados} />}
    </div>
  );
}

function Painel({ dados }) {
  const { equipe, vendedores } = dados;
  const comNota = vendedores.filter((v) => v.media != null);
  return (
    <>
      <dl className="v2eq-resumo">
        <div className="v2eq-resumo-principal">
          <dt>Média da equipe</dt>
          <dd><b>{equipe.media ?? '—'}</b><small>de 100</small></dd>
        </div>
        <div>
          <dt>Vendedores treinando</dt>
          <dd><b>{equipe.ativos}</b><small>de {equipe.pessoas}</small></dd>
        </div>
        <div>
          <dt>Conversas avaliadas</dt>
          <dd><b>{equipe.avaliadas}</b><small>de {equipe.conversas}</small></dd>
        </div>
        <div className={equipe.avisos ? 'v2eq-resumo-alerta' : ''}>
          <dt>Avisos de credibilidade</dt>
          <dd><b>{equipe.avisos}</b>{equipe.avisos ? <small>para revisar</small> : <small>nenhum</small>}</dd>
        </div>
      </dl>

      <div className="v2eq-painel v2eq-duas">
        <section>
          <h3>Média por vendedor</h3>
          <p className="v2eq-legenda">Nota geral de 0 a 100. A linha tracejada é a média da equipe; abaixo dela, a barra fica clara.</p>
          <Ranking vendedores={comNota} mediaEquipe={equipe.media} />
        </section>
        <section>
          <h3>Critérios da equipe</h3>
          <p className="v2eq-legenda">Média de cada critério, de 0 a 10, em todas as conversas avaliadas.</p>
          <BarrasCriterios criterios={equipe.criterios} />
        </section>
      </div>

      <section className="v2eq-painel">
        <div className="v2eq-painel-cabeca">
          <div>
            <h3>Mapa de critérios por vendedor</h3>
            <p className="v2eq-legenda">Agressividade vale 10 no ponto assertivo e cai para os dois lados.</p>
          </div>
          <Escala />
        </div>
        <MapaCriterios vendedores={comNota} criterios={equipe.criterios} />
      </section>

      <div className="v2eq-secao">
        <h3>Cada vendedor</h3>
        <span>evolução, critérios e comentário</span>
      </div>
      <Fichas dados={dados} />
    </>
  );
}

function Fichas({ dados }) {
  return (
    <div className="v2eq-fichas">
      {dados.vendedores.map((v) => <FichaVendedor key={v.id} v={v} mediaEquipe={dados.equipe.media} exemplo={dados.exemplo} />)}
    </div>
  );
}

// A legenda do mapa: cinco amostras da mesma escala de cor, de 0 a 10.
function Escala() {
  return (
    <div className="v2eq-escala" aria-hidden="true">
      <span>0</span>
      {[1, 3, 5, 7, 9].map((n) => <i key={n} className="v2eq-celula" style={corDaNota(n)} />)}
      <span>10</span>
    </div>
  );
}

// Barras horizontais, uma por vendedor, com a média da equipe como referência.
function Ranking({ vendedores, mediaEquipe }) {
  if (!vendedores.length) return <p className="v2eq-legenda">Sem notas ainda.</p>;
  return (
    <div className="v2eq-ranking">
      {mediaEquipe != null && (
        <div className="v2eq-ranking-ref" style={{ '--pos': mediaEquipe / 100 }} aria-hidden="true">
          <span>média {mediaEquipe}</span>
        </div>
      )}
      {vendedores.map((v) => {
        const abaixo = mediaEquipe != null && v.media < mediaEquipe;
        return (
          <a key={v.id} href={`#${ancora(v.id)}`} className={`v2eq-ranking-linha${abaixo ? ' abaixo' : ''}`} title={`${v.nome}: média ${v.media} em ${v.avaliadas} conversas`}>
            <span className="v2eq-ranking-nome">{v.nome}</span>
            <span className="v2eq-trilho"><span className="v2eq-barra" style={{ width: `${v.media}%` }} /></span>
            <span className="v2eq-valor">{v.media}</span>
          </a>
        );
      })}
    </div>
  );
}

function BarrasCriterios({ criterios, compacto = false }) {
  if (!criterios.length) return <p className="v2eq-legenda">Sem critérios avaliados ainda.</p>;
  return (
    <div className={`v2eq-barras${compacto ? ' compacto' : ''}`}>
      {criterios.map((c) => {
        const titulo = c.formato === 'B' && c.posicao != null
          ? `${c.nome}: posição média ${num(c.posicao)} (${NOME_POSICAO[Math.round(c.posicao)]}), nota ${num(c.media)}`
          : `${c.nome}: ${num(c.media)} de 10`;
        return (
          <div key={c.id} className="v2eq-barra-linha" title={titulo}>
            <span className="v2eq-barra-nome">{c.nome}</span>
            <span className="v2eq-trilho"><span className="v2eq-barra" style={{ width: `${c.media * 10}%` }} /></span>
            <span className="v2eq-valor">
              {num(c.media)}
              {c.formato === 'B' && c.posicao != null && <small>{NOME_POSICAO[Math.round(c.posicao)]}</small>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function MapaCriterios({ vendedores, criterios }) {
  if (!vendedores.length) return <p className="v2eq-legenda">Sem notas ainda.</p>;
  return (
    <div className="v2eq-mapa-rolagem" tabIndex={0} role="region" aria-label="Mapa de critérios por vendedor">
      <table className="v2eq-mapa">
        <thead>
          <tr>
            <th scope="col">Vendedor</th>
            {criterios.map((c) => <th key={c.id} scope="col">{c.nome}</th>)}
            <th scope="col" className="v2eq-mapa-geral">Geral</th>
          </tr>
        </thead>
        <tbody>
          {vendedores.map((v) => {
            const meus = Object.fromEntries(v.criterios.map((c) => [c.id, c]));
            return (
              <tr key={v.id}>
                <th scope="row"><a href={`#${ancora(v.id)}`}>{v.nome}</a></th>
                {criterios.map((c) => {
                  const m = meus[c.id];
                  if (!m) return <td key={c.id} className="v2eq-mapa-vazio">—</td>;
                  const titulo = c.formato === 'B' && m.posicao != null
                    ? `${v.nome}, ${c.nome}: posição ${num(m.posicao)} (${NOME_POSICAO[Math.round(m.posicao)]})`
                    : `${v.nome}, ${c.nome}: ${num(m.media)} de 10`;
                  return <td key={c.id} className="v2eq-celula" style={corDaNota(m.media)} title={titulo}>{num(m.media)}</td>;
                })}
                <td className="v2eq-mapa-geral" title={`Nota ${inteiro(v.media)} de 100`}>{inteiro(v.media)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// Evolução das notas de um vendedor, conversa a conversa, com a média da equipe.
function Evolucao({ serie, mediaEquipe }) {
  const [foco, setFoco] = useState(null);
  const W = 320; const H = 132; const pe = 28; const pd = 10; const pt = 10; const pb = 22;
  if (serie.length === 0) return null;
  const x = (i) => (serie.length === 1 ? (pe + W - pd) / 2 : pe + (i * (W - pe - pd)) / (serie.length - 1));
  const y = (n) => pt + ((100 - n) * (H - pt - pb)) / 100;
  const caminho = serie.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.nota).toFixed(1)}`).join(' ');
  const p = foco != null ? serie[foco] : null;
  return (
    <div className="v2eq-evolucao" onMouseLeave={() => setFoco(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Notas: ${serie.map((s) => s.nota).join(', ')}`}>
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1={pe} x2={W - pd} y1={y(g)} y2={y(g)} className="v2eq-grade" />
            <text x={pe - 6} y={y(g) + 3.5} className="v2eq-eixo" textAnchor="end">{g}</text>
          </g>
        ))}
        {mediaEquipe != null && <line x1={pe} x2={W - pd} y1={y(mediaEquipe)} y2={y(mediaEquipe)} className="v2eq-ref" />}
        {serie.length > 1 && <path d={caminho} className="v2eq-linha" />}
        {serie.map((s, i) => (
          <g key={s.id} onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} onBlur={() => setFoco(null)} tabIndex={0}>
            <circle cx={x(i)} cy={y(s.nota)} r={12} className="v2eq-alvo" />
            <circle cx={x(i)} cy={y(s.nota)} r={foco === i ? 5.5 : 4} className="v2eq-ponto" />
          </g>
        ))}
        <text x={pe} y={H - 5} className="v2eq-eixo">{dataCurta(serie[0].data)}</text>
        {serie.length > 1 && <text x={W - pd} y={H - 5} className="v2eq-eixo" textAnchor="end">{dataCurta(serie[serie.length - 1].data)}</text>}
      </svg>
      {p && (
        <div className="v2eq-dica" style={{ left: `${(x(foco) / W) * 100}%`, top: `${(y(p.nota) / H) * 100}%` }}>
          <b>{p.nota}</b> · {p.comprador}
          <small>{dataCurta(p.data)}{p.tipo ? `, ${p.tipo}` : ''}{p.playbook != null ? ` · playbook ${p.playbook}` : ''}</small>
        </div>
      )}
    </div>
  );
}

function FichaVendedor({ v, mediaEquipe, exemplo }) {
  const c = v.comentario;
  const seta = v.tendencia == null || v.avaliadas < 3 ? null : v.tendencia >= 5 ? 'sobe' : v.tendencia <= -5 ? 'cai' : 'estavel';
  return (
    <article className="v2eq-ficha" id={ancora(v.id)}>
      <header className="v2eq-ficha-cabeca">
        <div className="v2eq-ficha-quem">
          <h4>{v.nome}</h4>
          <span>
            {v.conversas} {v.conversas === 1 ? 'conversa' : 'conversas'}, {v.avaliadas} {v.avaliadas === 1 ? 'avaliada' : 'avaliadas'}
            {v.papel === 'admin' ? ' · gestor' : ''}
          </span>
        </div>
        {v.media != null && (
          <dl className="v2eq-ficha-numeros">
            <div className="v2eq-ficha-media"><dt>Média</dt><dd>{v.media}</dd></div>
            <div><dt>Melhor</dt><dd>{v.melhor}</dd></div>
            <div><dt>Última</dt><dd>{v.ultima}</dd></div>
            <div>
              <dt>Tendência</dt>
              <dd className={seta ? `v2eq-tend ${seta}` : ''}>
                {seta === 'sobe' ? `↑ ${v.tendencia}` : seta === 'cai' ? `↓ ${-v.tendencia}` : seta === 'estavel' ? '→ estável' : '—'}
              </dd>
            </div>
            <div><dt>Playbook</dt><dd>{v.mediaPlaybook ?? '—'}</dd></div>
          </dl>
        )}
      </header>

      <div className={`v2eq-ficha-corpo${v.serie.length > 0 ? '' : ' so-comentario'}`}>
        {v.serie.length > 0 && (
          <div className="v2eq-ficha-graficos">
            <div>
              <h5>Evolução <small>tracejado: média da equipe</small></h5>
              <Evolucao serie={v.serie} mediaEquipe={mediaEquipe} />
            </div>
            <div>
              <h5>Critérios</h5>
              <BarrasCriterios criterios={v.criterios} compacto />
            </div>
          </div>
        )}

        <div className="v2eq-ficha-texto">
          <div className="v2eq-comentario">
            <h5>Comentário</h5>
            <p className="v2eq-comentario-resumo">{c.resumo}</p>
            <dl>
              {c.fortes.length > 0 && (
                <div className="forte"><dt>Pontos fortes</dt><dd>{c.fortes.join(', ')}.</dd></div>
              )}
              {c.desenvolver.length > 0 && (
                <div className="desenvolver"><dt>A desenvolver</dt><dd>{c.desenvolver.join('; ')}.</dd></div>
              )}
              <div className="proximo"><dt>Próximo treino</dt><dd>{c.proximo}</dd></div>
            </dl>
          </div>

          {!exemplo && v.serie.length > 0 && (
            <div className="v2eq-ultimas">
              <h5>Últimas conversas</h5>
              <ul>
                {v.serie.slice(-3).reverse().map((s) => (
                  <li key={s.id}>
                    <Link to={`/conversas/${s.id}`}>{s.comprador}</Link>
                    <span className="v2eq-ultimas-data">{dataCurta(s.data)}</span>
                    <span className="v2eq-ultimas-nota" title={`Nota ${inteiro(s.nota)} de 100`}>{inteiro(s.nota)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
