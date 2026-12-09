import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { dataHora } from './Conversas';
import { ICONE_CANAL } from '../treino';
import '../ux/v2_gestao.css';

function lerArquivo(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
    r.readAsText(file, 'utf-8');
  });
}

function Enviado({ info }) {
  if (!info.enviadoEm) return null;
  return (
    <div className="prompt-enviado">
      {info.nomeArquivo ? <>{info.nomeArquivo} · </> : null}enviado em {dataHora(info.enviadoEm)}{info.por ? ` por ${info.por}` : ''}
    </div>
  );
}

const FUNCOES = [
  ['conversa', 'Conversar'],
  ['avatar', 'Vendedor-IA'],
  ['avaliacao', 'Avaliação geral'],
  ['playbook', 'Avaliação pelo playbook'],
];

// Estado de um prompt, em texto curto: a cor só marca o que pede ação.
function estadoSlot(s) {
  if (!s.carregado) return s.opcional ? ['opcional', 'opcional'] : ['falta', 'faltando'];
  return s.problema ? ['falta', 'com problema'] : ['ok', 'carregado'];
}

export default function AdminPrompts() {
  const [st, setSt] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(null); // id do slot, 'comprador' ou 'pacote'
  const slotInput = useRef(null);
  const slotAlvo = useRef(null);
  const compradorInput = useRef(null);
  const pacoteInput = useRef(null);

  const carregar = () => api.promptsStatus().then(setSt).catch((e) => setError(e.message));
  useEffect(() => { carregar(); }, []);
  // Os avisos ficam no topo: leva a tela até eles, que o botão pode estar lá embaixo.
  useEffect(() => {
    if (error || aviso) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [error, aviso]);

  function escolherSlot(slot) {
    slotAlvo.current = slot;
    slotInput.current.value = '';
    slotInput.current.click();
  }

  async function onArquivoSlot(e) {
    const file = e.target.files?.[0];
    const slot = slotAlvo.current;
    if (!file || !slot) return;
    setError(''); setAviso('');
    setEnviando(slot.id);
    try {
      await api.subirPrompt(slot.id, await lerArquivo(file), file.name);
      setAviso(`${slot.nome}: "${file.name}" enviado.`);
      carregar();
    } catch (err) {
      setError(`${slot.nome}: ${err.message}`);
    } finally {
      setEnviando(null);
    }
  }

  async function onArquivoPacote(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setAviso('');
    setEnviando('pacote');
    try {
      const r = await api.subirPacote(await lerArquivo(file), file.name);
      const partes = [`Pacote "${file.name}" enviado.`];
      if (r.prompts.length) partes.push(`Prompts atualizados: ${r.prompts.join(', ')}.`);
      if (r.compradores.length) partes.push(`Ficha e Bloco 1 atualizados: ${r.compradores.join(', ')}.`);
      if (r.ignorados.length) partes.push(`Ignorados: ${r.ignorados.join(', ')}.`);
      setAviso(partes.join(' '));
      carregar();
    } catch (err) {
      setError(err.message);
    } finally {
      pacoteInput.current.value = '';
      setEnviando(null);
    }
  }

  async function onArquivosComprador(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setError(''); setAviso('');
    setEnviando('comprador');
    const ok = [];
    const falhas = [];
    // Um por vez, para cada arquivo ter a sua resposta (e o seu erro).
    for (const file of files) {
      try {
        const r = await api.subirComprador(await lerArquivo(file), file.name);
        ok.push(`${r.nome}${r.substituiu ? ' (substituído)' : ''}`);
      } catch (err) {
        falhas.push(`${file.name}: ${err.message}`);
      }
    }
    if (ok.length) setAviso(`Comprador${ok.length > 1 ? 'es' : ''} enviado${ok.length > 1 ? 's' : ''}: ${ok.join(', ')}.`);
    if (falhas.length) setError(falhas.join(' · '));
    compradorInput.current.value = '';
    setEnviando(null);
    carregar();
  }

  async function excluir(c) {
    if (!window.confirm(`Tirar "${c.nome}" da lista de compradores? As conversas já feitas com ele continuam no histórico.`)) return;
    setError(''); setAviso('');
    try {
      await api.excluirComprador(c.id);
      carregar();
    } catch (err) {
      setError(err.message);
    }
  }

  // O resumo do topo: as quatro funções do treino e os compradores.
  const funcoes = st ? [
    ...FUNCOES.map(([k, rotulo]) => {
      const falta = st.faltando[k] || [];
      const nomes = falta.map((id) => (st.slots.find((s) => s.id === id) || { nome: id }).nome);
      return { k, rotulo, ok: !falta.length, texto: falta.length ? `falta: ${nomes.join(', ')}` : 'pronto' };
    }),
    {
      k: 'compradores',
      rotulo: 'Compradores',
      ok: st.compradores.length > 0,
      texto: st.compradores.length ? `${st.compradores.length} cadastrado${st.compradores.length > 1 ? 's' : ''}` : 'nenhum cadastrado',
    },
  ] : [];
  const prontas = funcoes.filter((f) => f.ok).length;
  const obrig = st ? st.slots.filter((s) => !s.opcional) : [];
  const obrigOk = obrig.filter((s) => s.carregado && !s.problema).length;

  return (
    <div className="v2-gestao">
      <div className="page-header">
        <div className="eyebrow">Gestão</div>
        <h2><span className="accent">Prompts</span></h2>
        <p>
          Os prompts do treino ficam só no servidor, nunca no repositório. Cada envio é validado, vale na
          hora, e a versão anterior fica guardada como backup. Para mudar o comportamento, mude o .md e
          suba de novo.
        </p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {aviso && <div className="alert" role="status">{aviso}</div>}

      {!st ? (
        !error && <div className="carregando-linha" role="status"><span className="spinner spinner-sm" aria-hidden="true" /> Carregando…</div>
      ) : (
        <>
          <section className="g-estado" aria-labelledby="g-estado-titulo">
            <div className="g-estado-topo">
              <h3 id="g-estado-titulo">O que já funciona</h3>
              <span className={prontas === funcoes.length ? 'g-conta' : 'g-conta falta'}>
                {prontas === funcoes.length ? 'Tudo pronto' : `${prontas} de ${funcoes.length} prontos`}
              </span>
            </div>
            <dl className="g-funcoes">
              {funcoes.map((f) => (
                <div key={f.k} className={f.ok ? 'ok' : 'falta'}>
                  <dt>{f.rotulo}</dt>
                  <dd>{f.texto}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="g-secao g-pacote" aria-labelledby="g-pacote-titulo">
            <div className="g-bloco">
              <div className="g-bloco-texto">
                <h3 id="g-pacote-titulo">Pacote completo</h3>
                <p className="g-lead">
                  Atualiza de uma vez todos os prompts reconhecidos, a ficha e o Bloco 1 dos compradores que
                  já existem, e a Documentação.
                </p>
                <p className="prompts-ajuda">
                  O arquivo único do pacote (<code>…-completo.md</code>), com os prompts entre as marcas{' '}
                  <code>===== INÍCIO</code> e <code>===== FIM</code>. Se um arquivo de dentro tiver problema,
                  nada é gravado.
                </p>
              </div>
              <button className="btn btn-primary" onClick={() => pacoteInput.current.click()} disabled={enviando === 'pacote'}>
                {enviando === 'pacote' ? 'Enviando…' : 'Subir o pacote completo'}
              </button>
            </div>
          </section>

          <section className="g-secao" aria-labelledby="g-comp-titulo">
            <div className="g-bloco">
              <div className="g-bloco-texto">
                <div className="g-secao-topo g-secao-topo-solto">
                  <h3 id="g-comp-titulo">Compradores</h3>
                  {st.compradores.length > 0 && <span className="g-conta">{st.compradores.length}</span>}
                </div>
                <p className="prompts-ajuda">
                  Um .md por comprador. Enviar de novo um comprador que já existe substitui o anterior. Dá
                  para escolher vários arquivos de uma vez.
                </p>
                <details className="g-formato">
                  <summary>Formato do arquivo</summary>
                  <p className="prompts-ajuda">
                    Um cabeçalho entre linhas <code>---</code> (id, nome, empresa, tipo, situação, canal,
                    maxTrocas, resumo e, quando houver, vozes e a mensagem anterior), depois{' '}
                    <code>=== FICHA ===</code> e <code>=== BLOCO 1 ===</code>.
                  </p>
                </details>
              </div>
              <button className="btn btn-outline" onClick={() => compradorInput.current.click()} disabled={enviando === 'comprador'}>
                {enviando === 'comprador' ? 'Enviando…' : 'Subir comprador (.md)'}
              </button>
            </div>

            {st.compradores.length === 0 ? (
              <p className="g-vazio">Nenhum comprador cadastrado. Suba um .md por comprador ou o pacote completo.</p>
            ) : (
              <table className="g-tabela g-tabela-compradores">
                <thead>
                  <tr>
                    <th scope="col">Comprador</th><th scope="col">Situação</th><th scope="col">Canal</th>
                    <th scope="col" className="g-num">Limite</th><th scope="col">Arquivo</th>
                    <th scope="col"><span className="g-oculto">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {st.compradores.map((c) => (
                    <tr key={c.id}>
                      <td className="g-quem">
                        <b>{c.nome}</b>
                        <span className="g-usuario">{c.empresa}{c.vozes ? ` · vozes: ${c.vozes.join(', ')}` : ''}</span>
                      </td>
                      <td className="g-situacao">{c.tipoRotulo}, {c.situacao}</td>
                      <td className="g-canal"><span className="tag-canal">{ICONE_CANAL[c.canal]} {c.canalNome}</span></td>
                      <td className="g-num">{c.maxTrocas} trocas</td>
                      <td className="g-arquivo"><Enviado info={c} /></td>
                      <td className="g-acoes">
                        <button className="btn btn-sm g-excluir" onClick={() => excluir(c)} aria-label={`Excluir o comprador ${c.nome}`}>Excluir</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="g-secao" aria-labelledby="g-slots-titulo">
            <div className="g-secao-topo">
              <h3 id="g-slots-titulo">Prompts, um a um</h3>
              <span className={obrigOk === obrig.length ? 'g-conta' : 'g-conta falta'}>
                {obrigOk === obrig.length ? 'Todos os obrigatórios carregados' : `${obrigOk} de ${obrig.length} obrigatórios carregados`}
              </span>
            </div>
            <ol className="g-slots">
              {st.slots.map((s, i) => {
                const [classe, rotulo] = estadoSlot(s);
                return (
                  <li key={s.id} className={`g-slot ${classe}`}>
                    <span className="g-slot-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <div className="g-slot-info">
                      <div className="g-slot-nome">
                        <b>{s.nome}</b>
                        <span className={`g-slot-estado ${classe}`}>{rotulo}</span>
                      </div>
                      <div className="prompts-ajuda">{s.descricao}</div>
                      {s.problema && <div className="prompt-problema">{s.problema}</div>}
                      <Enviado info={s} />
                    </div>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => escolherSlot(s)}
                      disabled={enviando === s.id}
                      aria-label={`${s.carregado ? 'Substituir' : 'Subir'} o prompt ${s.nome}`}
                    >
                      {enviando === s.id ? 'Enviando…' : s.carregado ? 'Substituir' : 'Subir .md'}
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}

      <input ref={slotInput} type="file" accept=".md,text/markdown,text/plain" onChange={onArquivoSlot} style={{ display: 'none' }} />
      <input ref={pacoteInput} type="file" accept=".md,text/markdown,text/plain" onChange={onArquivoPacote} style={{ display: 'none' }} />
      <input ref={compradorInput} type="file" accept=".md,text/markdown,text/plain" multiple onChange={onArquivosComprador} style={{ display: 'none' }} />
    </div>
  );
}
