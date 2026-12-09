import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, salvarArquivo } from '../api';
import Markdown from '../components/Markdown';
import '../ux/v2_gestao.css';

function tamanhoLegivel(n) {
  if (!n) return '';
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

// Documentação do pacote (leia-me, decisões, implementação e testes), lida do
// pacote completo que o gestor subiu. Só o gestor: as decisões contam os casos
// por dentro.
export default function Documentacao() {
  const [d, setD] = useState(null);
  const [aba, setAba] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.documentacao()
      .then((r) => { setD(r); setAba(r.docs[0]?.id || null); })
      .catch((e) => setError(e.message));
  }, []);

  async function baixar() {
    setError('');
    try { salvarArquivo(await api.pacote()); } catch (e) { setError(e.message); }
  }

  // Trocar de parte leva a leitura de volta ao começo do texto.
  function abrir(id) {
    setAba(id);
    const alvo = document.getElementById('g-doc-texto');
    if (alvo && alvo.getBoundingClientRect().top < 0) alvo.scrollIntoView({ block: 'start' });
  }

  // Setas do teclado entre as partes, como numa lista de abas.
  function teclaAbas(e) {
    if (!d) return;
    const ids = d.docs.map((x) => x.id);
    const i = ids.indexOf(aba);
    const mapa = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    let j = null;
    if (e.key in mapa) j = (i + mapa[e.key] + ids.length) % ids.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = ids.length - 1;
    if (j === null) return;
    e.preventDefault();
    abrir(ids[j]);
    document.getElementById(`g-aba-${ids[j]}`)?.focus();
  }

  const atual = d?.docs.find((x) => x.id === aba);

  return (
    <div className="v2-gestao">
      <div className="page-header">
        <div className="eyebrow">Gestão</div>
        <h2><span className="accent">Documentação</span></h2>
        <p>
          O leia-me, as decisões e os porquês, o brief de implementação e os testes do pacote. O pacote
          completo traz também todos os prompts, num arquivo só.
        </p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {!d && !error && <div className="carregando-linha" role="status"><span className="spinner spinner-sm" aria-hidden="true" /> Carregando…</div>}

      {d && !d.pacote && (
        <div className="g-vazio-bloco">
          <h3>O pacote completo ainda não foi enviado.</h3>
          <p>Suba o arquivo <code>…-completo.md</code> em Gestão → Prompts. A documentação aparece aqui logo depois.</p>
          <Link className="btn btn-outline" to="/admin/prompts">Ir para Prompts</Link>
        </div>
      )}

      {d && d.pacote && (
        <div className="g-docs">
          <aside className="g-docs-indice">
            <div className="g-docs-rotulo" id="g-docs-rotulo">Partes</div>
            <div className="g-abas" role="tablist" aria-labelledby="g-docs-rotulo" aria-orientation="vertical" onKeyDown={teclaAbas}>
              {d.docs.map((x, i) => (
                <button
                  key={x.id}
                  id={`g-aba-${x.id}`}
                  type="button"
                  role="tab"
                  aria-selected={aba === x.id}
                  aria-controls="g-doc-texto"
                  tabIndex={aba === x.id ? 0 : -1}
                  className={`g-aba ${aba === x.id ? 'ativa' : ''}`}
                  onClick={() => abrir(x.id)}
                >
                  <span className="g-aba-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span>{x.titulo}</span>
                </button>
              ))}
            </div>
            <div className="g-pacote-info">
              <span className="g-pacote-nome" title={d.pacote.nome}>{d.pacote.nome}</span>
              {d.pacote.tamanho ? <span>{tamanhoLegivel(d.pacote.tamanho)}</span> : null}
              <button className="btn btn-outline btn-sm" onClick={baixar}>Baixar o pacote completo (.md)</button>
            </div>
          </aside>

          <article
            id="g-doc-texto"
            className="g-doc material"
            role="tabpanel"
            aria-labelledby={atual ? `g-aba-${atual.id}` : undefined}
            tabIndex={0}
          >
            {atual ? <Markdown text={atual.texto} /> : <p className="g-vazio">O pacote não tem partes de leitura.</p>}
          </article>
        </div>
      )}
    </div>
  );
}
