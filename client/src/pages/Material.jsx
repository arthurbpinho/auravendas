import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Navigate, NavLink, Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import Markdown, { titulosDe, normalizar } from '../components/Markdown';
import '../ux/preparo_material.css';
import '../ux/v2_material.css';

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

// Chave letra a letra: o mesmo comprimento do texto original, para o índice
// achado na chave valer no texto (o NFD de normalizar() muda o comprimento quando há acento).
function chaveDe(puro) {
  return puro.split('').map((ch) => (normalizar(ch) || ' ')[0]).join('');
}

function Praticar({ etapa, compradores, rotulo = true }) {
  const lista = compradores.filter((c) => etapa.contatos.includes(c.tipo));
  if (!lista.length) return null;
  return (
    <div className="v2-praticar">
      {rotulo && <span className="v2-praticar-rotulo">Praticar esta etapa</span>}
      <div className="v2-praticar-links">
        {lista.map((c) => (
          <Link key={c.id} className="v2-praticar-link" to={`/compradores/${c.id}`}>
            Praticar com {c.nome}<span className="v2-praticar-seta" aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

// Linha a partir da qual uma seção conta como "a que está sendo lida".
const LINHA_DE_LEITURA = 120;

export default function Material() {
  const { qual } = useParams();
  const location = useLocation();
  const [mat, setMat] = useState(null);
  const [compradores, setCompradores] = useState([]);
  const [error, setError] = useState('');
  const [busca, setBusca] = useState('');
  const [ativa, setAtiva] = useState('');
  const indiceRef = useRef(null);
  // Índice aberto no computador; no celular começa fechado para não empurrar o texto.
  const [indiceAberto] = useState(() => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 900px)').matches);

  useEffect(() => { api.materiais().then(setMat).catch((e) => setError(e.message)); }, []);
  // Só para os atalhos "Praticar com…"; se falhar, o playbook segue sem eles.
  useEffect(() => { api.compradores().then(setCompradores).catch(() => {}); }, []);
  useEffect(() => { setBusca(''); }, [qual]);

  const texto = mat && TEXTO[qual] ? mat[qual] : '';
  const prefixo = `${qual}-`;
  const secoes = useMemo(() => titulosDe(texto, { semTituloPrincipal: true, prefixo }), [texto, prefixo]);
  const indice = useMemo(() => secoes.filter((s) => s.nivel <= 3), [secoes]);
  const nivelTopo = secoes.length ? Math.min(...secoes.map((s) => s.nivel)) : 0;
  const idsIndice = indice.map((s) => s.id).join('|');

  // Endereço com #seção: rolar até ela quando o texto chega.
  useEffect(() => {
    if (!texto || !location.hash) return;
    let alvoId;
    try { alvoId = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const alvo = document.getElementById(alvoId);
    if (alvo) alvo.scrollIntoView();
  }, [texto, location.hash]);

  // Marca no índice a seção que está sendo lida.
  useEffect(() => {
    if (!texto || !idsIndice) return undefined;
    const ids = idsIndice.split('|');
    let quadro = 0;
    function medir() {
      quadro = 0;
      let atual = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= LINHA_DE_LEITURA) atual = id;
        else break;
      }
      const doc = document.documentElement;
      if (atual && window.innerHeight + window.scrollY >= doc.scrollHeight - 2) atual = ids[ids.length - 1];
      setAtiva(atual);
    }
    function aoRolar() { if (!quadro) quadro = requestAnimationFrame(medir); }
    medir();
    window.addEventListener('scroll', aoRolar, { passive: true });
    window.addEventListener('resize', aoRolar);
    return () => {
      window.removeEventListener('scroll', aoRolar);
      window.removeEventListener('resize', aoRolar);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, [texto, idsIndice]);

  // "Praticar com…" no fim de cada seção que corresponde a uma etapa do playbook.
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
    const i = chaveDe(puro).indexOf(termo);
    if (i < 0) return puro.slice(0, 140);
    const ini = Math.max(0, i - 50);
    return `${ini > 0 ? '…' : ''}${puro.slice(ini, i + termo.length + 90)}…`;
  }

  // O termo buscado em destaque dentro do trecho.
  function realcar(txt) {
    const i = chaveDe(txt).indexOf(termo);
    if (i < 0) return txt;
    return <>{txt.slice(0, i)}<mark>{txt.slice(i, i + termo.length)}</mark>{txt.slice(i + termo.length)}</>;
  }

  function abrirIndice() {
    if (indiceRef.current) indiceRef.current.open = true;
  }

  function fimDaSecao(s) {
    const praticar = praticarPorSecao.has(s.id)
      ? <Praticar etapa={praticarPorSecao.get(s.id)} compradores={compradores} />
      : null;
    // No celular o índice fica lá em cima: cada seção principal termina com a volta a ele.
    const volta = s.nivel === nivelTopo && indice.length > 1
      ? <a className="v2-mat-volta" href="#material-indice" onClick={abrirIndice}>Voltar ao índice</a>
      : null;
    if (!praticar && !volta) return null;
    return <>{praticar}{volta}</>;
  }

  if (!TEXTO[qual]) return <Navigate to="/inicio" replace />;
  const t = TEXTO[qual];
  const nomeDoMaterial = qual === 'playbook' ? 'playbook' : 'portfólio';

  return (
    <div className="v2-material">
      <div className="page-header v2-mat-cabeca">
        <div className="eyebrow">{t.eyebrow}</div>
        <h2>{t.titulo}</h2>
        <p>{t.sub}</p>
      </div>

      <nav className="v2-mat-abas" aria-label="Materiais">
        <NavLink to="/material/playbook" className={({ isActive }) => `v2-mat-aba ${isActive ? 'ativa' : ''}`}>Playbook</NavLink>
        <NavLink to="/material/portfolio" className={({ isActive }) => `v2-mat-aba ${isActive ? 'ativa' : ''}`}>Portfólio</NavLink>
      </nav>

      {error && <div className="alert error">{error}</div>}
      {!mat && !error && (
        <p className="v2-mat-estado" role="status"><span className="spinner spinner-sm" aria-hidden="true" /> Carregando o material…</p>
      )}
      {mat && !texto && <p className="v2-mat-estado">Este material ainda não foi enviado pelo gestor.</p>}
      {mat && texto && (
        <div className="v2-mat-grade">
          <aside className="v2-mat-lado" aria-label="Busca e índice">
            <div className="v2-mat-busca">
              <label htmlFor="busca-material">Buscar no {nomeDoMaterial}</label>
              <input
                id="busca-material"
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Ex.: objeção, preço"
                autoComplete="off"
              />
              {termo.length >= 2 && (
                <div className="v2-mat-achados" role="status">
                  <p className="v2-mat-achados-total">
                    {achados.length === 0 ? 'Nada encontrado.' : achados.length === 1 ? '1 seção encontrada.' : `${achados.length} seções encontradas.`}
                  </p>
                  {achados.length > 0 && (
                    <ul>
                      {achados.slice(0, 12).map((s) => (
                        <li key={s.id}>
                          <a href={`#${s.id}`}>
                            <strong>{s.titulo}</strong>
                            <span>{realcar(trecho(s))}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            {indice.length > 1 && (
              <details className="v2-mat-indice" id="material-indice" ref={indiceRef} open={indiceAberto}>
                <summary>Nesta página</summary>
                <ol>
                  {indice.map((s) => (
                    <li key={s.id} className={`nivel-${s.nivel}`}>
                      <a href={`#${s.id}`} aria-current={ativa === s.id ? 'location' : undefined}>{s.titulo}</a>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </aside>

          <article className="v2-mat-doc">
            <div className="v2-mat-folha">
              <Markdown
                text={texto}
                semTituloPrincipal
                ancoras
                prefixo={prefixo}
                fimDaSecao={fimDaSecao}
              />
            </div>
            {etapasSemSecao.length > 0 && (
              <section className="v2-praticar-fim" aria-labelledby="praticar-titulo">
                <h4 id="praticar-titulo">Praticar cada etapa</h4>
                {etapasSemSecao.map((e) => (
                  <div key={e.id} className="v2-praticar-etapa">
                    <strong>{e.nome}</strong>
                    <Praticar etapa={e} compradores={compradores} rotulo={false} />
                  </div>
                ))}
              </section>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
