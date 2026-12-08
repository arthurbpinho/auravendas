import { useEffect, useMemo, useState } from 'react';
import { useParams, Navigate, NavLink, Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import Markdown, { titulosDe, normalizar } from '../components/Markdown';
import '../ux/preparo_material.css';

const TEXTO = {
  playbook: {
    eyebrow: 'Material de consulta',
    titulo: <>Playbook de <span className="accent">vendas</span></>,
    sub: 'O jeito de vender que a avaliação pelo playbook confere. Na avaliação geral, ninguém espera que você o conheça.',
  },
  portfolio: {
    eyebrow: 'Material de consulta',
    titulo: <>Portfólio da <span className="accent">Aura</span></>,
    sub: 'A parte 1 traz dados institucionais da apresentação da Aura Saúde. A parte 2, produtos, preços e regras comerciais ilustrativos, para o treino.',
  },
};

// Aceita quando o título da seção traz o nome da etapa (ou começa pelo id dela).
function etapaDaSecao(secao, etapas, usadas) {
  const t = normalizar(secao.titulo);
  return etapas.find((e) => !usadas.has(e.id) && (t.includes(normalizar(e.nome)) || t.startsWith(normalizar(e.id))));
}

function Praticar({ etapa, compradores, rotulo = true }) {
  const lista = compradores.filter((c) => etapa.contatos.includes(c.tipo));
  if (!lista.length) return null;
  return (
    <div className="praticar">
      {rotulo && <span className="praticar-rotulo">Praticar esta etapa</span>}
      <div className="praticar-links">
        {lista.map((c) => (
          <Link key={c.id} className="praticar-link" to={`/compradores/${c.id}`}>
            Praticar com {c.nome}
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function Material() {
  const { qual } = useParams();
  const location = useLocation();
  const [mat, setMat] = useState(null);
  const [compradores, setCompradores] = useState([]);
  const [error, setError] = useState('');
  const [busca, setBusca] = useState('');
  // Índice aberto no computador; no celular começa fechado para não empurrar o texto.
  const [indiceAberto] = useState(() => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 900px)').matches);

  useEffect(() => { api.materiais().then(setMat).catch((e) => setError(e.message)); }, []);
  // Só para os atalhos «Praticar com…»; se falhar, o playbook segue sem eles.
  useEffect(() => { api.compradores().then(setCompradores).catch(() => {}); }, []);
  useEffect(() => { setBusca(''); }, [qual]);

  const texto = mat && TEXTO[qual] ? mat[qual] : '';
  const prefixo = `${qual}-`;
  const secoes = useMemo(() => titulosDe(texto, { semTituloPrincipal: true, prefixo }), [texto, prefixo]);

  // Endereço com #seção: rolar até ela quando o texto chega.
  useEffect(() => {
    if (!texto || !location.hash) return;
    let alvoId;
    try { alvoId = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const alvo = document.getElementById(alvoId);
    if (alvo) alvo.scrollIntoView();
  }, [texto, location.hash]);

  // «Praticar com…» no fim de cada seção que corresponde a uma etapa do playbook.
  const praticarPorSecao = useMemo(() => {
    const m = new Map();
    if (qual !== 'playbook' || !mat || !compradores.length) return m;
    const usadas = new Set();
    for (const s of secoes) {
      const e = etapaDaSecao(s, mat.etapas || [], usadas);
      if (e) { usadas.add(e.id); m.set(s.id, e); }
    }
    return m;
  }, [qual, mat, compradores, secoes]);
  const etapasSemSecao = qual === 'playbook' && mat && compradores.length
    ? (mat.etapas || []).filter((e) => ![...praticarPorSecao.values()].includes(e))
    : [];

  const termo = normalizar(busca.trim());
  const achados = termo.length >= 2
    ? secoes.filter((s) => normalizar(`${s.titulo} ${s.texto}`).includes(termo))
    : [];

  function trecho(s) {
    const puro = s.texto.trim();
    // Normaliza letra a letra para o índice valer no texto original (o NFD
    // de normalizar() muda o comprimento quando há acento).
    const chave = puro.split('').map((ch) => (normalizar(ch) || ' ')[0]).join('');
    const i = chave.indexOf(termo);
    if (i < 0) return puro.slice(0, 140);
    const ini = Math.max(0, i - 50);
    return `${ini > 0 ? '…' : ''}${puro.slice(ini, i + termo.length + 90)}…`;
  }

  if (!TEXTO[qual]) return <Navigate to="/inicio" replace />;
  const t = TEXTO[qual];
  const indice = secoes.filter((s) => s.nivel <= 3);

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">{t.eyebrow}</div>
        <h2>{t.titulo}</h2>
        <p>{t.sub}</p>
        <div className="ornament" />
      </div>

      <nav className="prep-abas material-trocar" aria-label="Materiais">
        <NavLink to="/material/playbook" className={({ isActive }) => `prep-aba ${isActive ? 'ativa' : ''}`}>Playbook</NavLink>
        <NavLink to="/material/portfolio" className={({ isActive }) => `prep-aba ${isActive ? 'ativa' : ''}`}>Portfólio</NavLink>
      </nav>

      {error && <div className="alert error">{error}</div>}
      {!mat && !error && (
        <div className="card carregando" role="status"><span className="spinner" aria-hidden="true" /> Carregando o material…</div>
      )}
      {mat && !texto && <div className="card" style={{ color: 'var(--ink-soft)' }}>Este material ainda não foi enviado pelo gestor.</div>}
      {mat && texto && (
        <div className="material-grade">
          <aside className="material-lado" aria-label="Busca e índice">
            <div className="material-busca">
              <label htmlFor="busca-material">Buscar no {qual === 'playbook' ? 'playbook' : 'portfólio'}</label>
              <input
                id="busca-material"
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Ex.: objeção, preço, renovação"
                autoComplete="off"
              />
              {termo.length >= 2 && (
                <div className="material-achados" role="status">
                  <p className="achados-total">
                    {achados.length === 0 ? 'Nada encontrado.' : achados.length === 1 ? '1 seção encontrada.' : `${achados.length} seções encontradas.`}
                  </p>
                  {achados.length > 0 && (
                    <ul>
                      {achados.slice(0, 12).map((s) => (
                        <li key={s.id}>
                          <a href={`#${s.id}`}><strong>{s.titulo}</strong></a>
                          <span>{trecho(s)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            {indice.length > 1 && (
              <details className="material-indice" open={indiceAberto}>
                <summary>Nesta página</summary>
                <ol>
                  {indice.map((s) => (
                    <li key={s.id} className={`nivel-${s.nivel}`}><a href={`#${s.id}`}>{s.titulo}</a></li>
                  ))}
                </ol>
              </details>
            )}
          </aside>

          <div className="card material material-doc">
            <Markdown
              text={texto}
              semTituloPrincipal
              ancoras
              prefixo={prefixo}
              fimDaSecao={(s) => (praticarPorSecao.has(s.id) ? <Praticar etapa={praticarPorSecao.get(s.id)} compradores={compradores} /> : null)}
            />
            {etapasSemSecao.length > 0 && (
              <section className="praticar-fim" aria-labelledby="praticar-titulo">
                <h4 id="praticar-titulo">Praticar cada etapa</h4>
                {etapasSemSecao.map((e) => (
                  <div key={e.id} className="praticar-etapa">
                    <strong>{e.nome}</strong>
                    <Praticar etapa={e} compradores={compradores} rotulo={false} />
                  </div>
                ))}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
