import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import Markdown from '../components/Markdown';
import { Turnos, PalcoTopo, lerCfg, gravarCfg, MODO_AVAL_ROTULO } from '../treino';
import '../ux/conversa.css';
import '../ux/v2_conversa.css';

// Conversa de exemplo: o que reparar em cada fase. A fase é estimada pelo andamento
// da conversa (trocas feitas sobre o máximo do caso).
const FASES_DEMO = [
  { id: 'abertura', nome: 'Abertura', texto: 'Repare como o vendedor se apresenta e diz, em poucas linhas, por que está falando com essa pessoa agora.' },
  { id: 'descoberta', nome: 'Descoberta', texto: 'Antes de oferecer, ele pergunta: a situação, o que motiva a compra, os prazos e quem decide.' },
  { id: 'recomendacao', nome: 'Recomendação', texto: 'A oferta vem amarrada ao que o comprador contou, com os planos e preços do portfólio.' },
  { id: 'objecoes', nome: 'Objeções', texto: 'Quando o comprador resiste, ele nomeia a dúvida e propõe um caminho, sem empurrar nem prometer o que não pode.' },
  { id: 'fechamento', nome: 'Fechamento', texto: 'A conversa termina num compromisso concreto: o quê, quem e quando.' },
  { id: 'avaliacao', nome: 'Avaliação', texto: 'Com a conversa encerrada, clique em "Avaliar a conversa": é a mesma avaliação que você recebe nas suas conversas.' },
];

function faseDaDemo(sessao) {
  if (sessao.fim) return 'avaliacao';
  const r = sessao.trocas / Math.max(1, sessao.comprador.maxTrocas || 10);
  if (sessao.trocas <= 1 || r < 0.15) return 'abertura';
  if (r < 0.4) return 'descoberta';
  if (r < 0.6) return 'recomendacao';
  if (r < 0.8) return 'objecoes';
  return 'fechamento';
}

function GuiaDaDemo({ sessao }) {
  const atual = faseDaDemo(sessao);
  const iAtual = FASES_DEMO.findIndex((f) => f.id === atual);
  return (
    <details className="lado-bloco guia-demo" open>
      <summary>O que reparar nesta conversa de exemplo</summary>
      <ol className="guia-fases">
        {FASES_DEMO.map((f, i) => (
          <li key={f.id} className={i === iAtual ? 'atual' : i < iAtual ? 'feita' : ''} aria-current={i === iAtual ? 'step' : undefined}>
            <b>{f.nome}</b>
            {i === iAtual && <p>{f.texto}</p>}
          </li>
        ))}
      </ol>
      <p className="lado-info">As fases são uma referência: uma boa conversa não segue o relógio.</p>
    </details>
  );
}

// Janela de confirmação: anuncia-se como diálogo, prende o foco, fecha com Esc
// e devolve o foco a quem a abriu.
function Dialogo({ titulo, children, onFechar, acoes }) {
  const ref = useRef(null);
  const fecharRef = useRef(onFechar);
  fecharRef.current = onFechar;
  const tituloId = useId();
  useEffect(() => {
    const anterior = document.activeElement;
    const focaveis = () => [...(ref.current?.querySelectorAll('button, [href], input, textarea, select') || [])].filter((x) => !x.disabled);
    focaveis()[0]?.focus();
    function tecla(e) {
      if (e.key === 'Escape') { e.preventDefault(); fecharRef.current(); return; }
      if (e.key !== 'Tab') return;
      const lista = focaveis();
      if (!lista.length) return;
      const pri = lista[0];
      const ult = lista[lista.length - 1];
      if (e.shiftKey && document.activeElement === pri) { e.preventDefault(); ult.focus(); }
      else if (!e.shiftKey && document.activeElement === ult) { e.preventDefault(); pri.focus(); }
    }
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('keydown', tecla); anterior?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="modal" style={{ maxWidth: 460 }} role="dialog" aria-modal="true" aria-labelledby={tituloId} ref={ref}>
        <h3 id={tituloId}>{titulo}</h3>
        <p className="modal-sub">{children}</p>
        <div className="modal-actions">{acoes}</div>
      </div>
    </div>
  );
}

// Material de consulta durante a conversa. No computador ocupa a coluna ao
// lado (a conversa continua à vista); no celular é uma folha na metade de baixo.
const MATERIAL = [
  { id: 'ficha', aba: 'Ficha do caso', titulo: 'Ficha do caso' },
  { id: 'portfolio', aba: 'Portfólio', titulo: 'Portfólio Aura Saúde' },
  { id: 'playbook', aba: 'Playbook', titulo: 'Playbook de vendas' },
];

function PainelMaterial({ tipo, texto, onTrocar, onFechar }) {
  const fecharRef = useRef(null);
  const tituloId = useId();
  useEffect(() => { fecharRef.current?.focus({ preventScroll: true }); }, []);
  const atual = MATERIAL.find((m) => m.id === tipo);
  return (
    <section className="painel-material" role="region" aria-labelledby={tituloId}>
      <div className="painel-material-topo">
        <h4 id={tituloId}>{atual.titulo}</h4>
        <button ref={fecharRef} type="button" className="btn btn-outline btn-sm" onClick={onFechar}>Fechar</button>
      </div>
      <div className="painel-material-abas" role="group" aria-label="Trocar o material">
        {MATERIAL.map((m) => (
          <button key={m.id} type="button" className={`aba-material${m.id === tipo ? ' ativa' : ''}`} aria-pressed={m.id === tipo} onClick={() => onTrocar(m.id)}>
            {m.aba}
          </button>
        ))}
      </div>
      <div className="painel-material-corpo">
        {texto === false
          ? <p className="lado-info">Não foi possível carregar este material. Recarregue a página para tentar de novo.</p>
          : texto ? <Markdown text={texto} semTituloPrincipal /> : <span className="carregando-linha" role="status"><span className="spinner spinner-sm" aria-hidden="true" /> Carregando…</span>}
      </div>
    </section>
  );
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const toque = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
const semMovimento = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

export default function Conversa({ user }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [sessao, setSessaoState] = useState(null);
  const [ficha, setFicha] = useState(''); // '' carregando · false falhou
  const [mat, setMat] = useState(null); // null carregando · false falhou
  const [input, setInput] = useState('');
  const [esperando, setEsperando] = useState(null); // 'comprador' | 'avatar' | null
  const [esperaLonga, setEsperaLonga] = useState(false);
  const [auto, setAuto] = useState(false);
  const [falha, setFalha] = useState('');
  const [error, setError] = useState('');
  const [cfg, setCfg] = useState(lerCfg);
  const [painel, setPainel] = useState(null); // 'ficha' | 'portfolio' | 'playbook'
  const [confirmar, setConfirmar] = useState(false);
  const [confirmarRecomeco, setConfirmarRecomeco] = useState(false);
  const [avaliando, setAvaliando] = useState(false);
  const [foco, setFoco] = useState(null); // critério mais fraco da tentativa anterior
  const sessaoRef = useRef(null);
  const rodandoRef = useRef(false);
  const msgsRef = useRef(null);
  const grudadoRef = useRef(true); // o vendedor está no fim da conversa?
  const textareaRef = useRef(null);
  const gatilhoRef = useRef(null);
  const esperavaRef = useRef(null);
  const isAdmin = user.role === 'admin';
  const bastidores = isAdmin && cfg.bastidores;

  const setSessao = useCallback((s) => { sessaoRef.current = s; setSessaoState(s); }, []);

  // Vendedor-IA: fala, o comprador responde, e assim até alguém encerrar ou pausar.
  const rodarAvatar = useCallback(async () => {
    if (rodandoRef.current) return;
    rodandoRef.current = true;
    setAuto(true);
    setFalha('');
    try {
      let s = sessaoRef.current;
      while (rodandoRef.current && s && !s.fim) {
        const ultimo = s.turnos[s.turnos.length - 1];
        if (!ultimo || ultimo.quem === 'C') {
          setEsperando('avatar');
          s = await api.avatar(id);
          setSessao(s);
          setEsperando(null);
          if (s.fim || !rodandoRef.current) break;
        }
        setEsperando('comprador');
        s = await api.responder(id);
        setSessao(s);
        setEsperando(null);
        await pausa(300);
      }
    } catch (e) {
      if (e.data?.sessao) setSessao(e.data.sessao);
      setFalha(e.message);
    } finally {
      rodandoRef.current = false;
      setAuto(false);
      setEsperando(null);
    }
  }, [id, setSessao]);

  useEffect(() => {
    let vivo = true;
    grudadoRef.current = true;
    api.sessao(id)
      .then(async (s) => {
        if (!vivo) return;
        if (s.legado || (s.status !== 'em_andamento' && s.status !== 'encerrada')) {
          navigate(`/conversas/${s.id}`, { replace: true });
          return;
        }
        setSessao(s);
        if (s.pendente && s.modo === 'manual') setFalha('A última mensagem ainda não teve resposta.');
        const [c, m] = await Promise.all([api.comprador(s.comprador.id).catch(() => null), api.materiais().catch(() => false)]);
        if (!vivo) return;
        setFicha(c ? c.ficha : false);
        setMat(m);
        if (s.modo === 'avatar' && !s.fim && s.turnos.length === 0) rodarAvatar();
      })
      .catch((e) => setError(e.message));
    return () => { vivo = false; rodandoRef.current = false; };
  }, [id, navigate, setSessao, rodarAvatar]);

  // Refazer com foco: na conversa própria, se já houve uma tentativa avaliada com
  // este comprador, lembrar o critério que ficou mais baixo (sem frase pronta).
  const sessaoId = sessao?.id;
  const compradorId = sessao?.comprador?.id;
  const ehPropria = !!sessao && !sessao.demo && sessao.modo === 'manual' && sessao.userId === user.id;
  useEffect(() => {
    if (!ehPropria) return undefined;
    let vivo = true;
    (async () => {
      try {
        const lista = await api.sessoes();
        const ant = lista.find((x) => x.id !== sessaoId && !x.legado && !x.demo && x.modo === 'manual'
          && x.userId === user.id && x.compradorId === compradorId && x.status === 'avaliada');
        if (!ant) return;
        const s = await api.sessao(ant.id);
        const notas = (s.avaliacao?.criterios || []).filter((x) => x.status === 'ok' && x.nota != null);
        if (!notas.length || !vivo) return;
        const fraco = notas.reduce((a, b) => (b.nota < a.nota ? b : a));
        setFoco({ nome: fraco.nome, nota: fraco.nota, definicao: fraco.definicao });
      } catch { /* sem foco: a conversa segue normal */ }
    })();
    return () => { vivo = false; };
  }, [ehPropria, sessaoId, compradorId, user.id]);

  // Rola só a área das mensagens, e só se o vendedor já estava no fim dela.
  function aoRolar() {
    const el = msgsRef.current;
    if (!el) return;
    grudadoRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }
  useEffect(() => {
    const el = msgsRef.current;
    if (!el || !grudadoRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: semMovimento() ? 'auto' : 'smooth' });
  }, [sessao, esperando, falha, esperaLonga]);

  // Espera longa: depois de uns segundos, a linha de espera muda.
  useEffect(() => {
    setEsperaLonga(false);
    if (!esperando) return undefined;
    const t = setTimeout(() => setEsperaLonga(true), 8000);
    return () => clearTimeout(t);
  }, [esperando]);

  // Quando a resposta chega, o foco volta ao campo (no computador; no celular
  // isso abriria o teclado sem pedido).
  useEffect(() => {
    const antes = esperavaRef.current;
    esperavaRef.current = esperando;
    if (antes && !esperando && !toque && sessaoRef.current?.modo === 'manual' && !sessaoRef.current?.fim) {
      textareaRef.current?.focus({ preventScroll: true });
    }
  }, [esperando]);

  // Textarea cresce com o texto, até um teto.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const fecharPainel = useCallback(() => {
    setPainel(null);
    gatilhoRef.current?.focus?.({ preventScroll: true });
    gatilhoRef.current = null;
  }, []);
  function abrirPainel(tipo) {
    if (painel === tipo) { fecharPainel(); return; }
    if (!painel) gatilhoRef.current = document.activeElement;
    setPainel(tipo);
  }
  useEffect(() => {
    if (!painel || confirmar || confirmarRecomeco) return undefined;
    function tecla(e) { if (e.key === 'Escape') fecharPainel(); }
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [painel, confirmar, confirmarRecomeco, fecharPainel]);

  async function enviar(e) {
    e?.preventDefault();
    const texto = input.trim();
    const s0 = sessaoRef.current;
    if (!texto || esperando || !s0 || s0.fim || falha) return;
    setError('');
    setInput('');
    grudadoRef.current = true;
    setSessao({ ...s0, turnos: [...s0.turnos, { quem: 'V', texto }] });
    setEsperando('comprador');
    try {
      setSessao(await api.enviar(id, texto));
    } catch (err) {
      if (err.data?.sessao) {
        setSessao(err.data.sessao);
        setFalha(err.message);
      } else {
        // A mensagem não foi registrada: volta para o campo, para reenviar.
        setSessao(s0);
        setInput((atual) => (atual.trim() ? `${texto}\n${atual}` : texto));
        setError(err.message);
      }
    } finally {
      setEsperando(null);
    }
  }

  async function tentarDeNovo() {
    setFalha('');
    if (sessaoRef.current?.modo === 'avatar') { rodarAvatar(); return; }
    setEsperando('comprador');
    try {
      setSessao(await api.responder(id));
    } catch (err) {
      if (err.data?.sessao) setSessao(err.data.sessao);
      setFalha(err.message);
    } finally {
      setEsperando(null);
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !toque) {
      e.preventDefault();
      enviar();
    }
  }

  async function avaliar() {
    setConfirmar(false);
    rodandoRef.current = false;
    setAvaliando(true);
    setError('');
    try {
      await api.avaliar(id, sessaoRef.current.modoAval);
      navigate(`/conversas/${id}`);
    } catch (e) {
      setError(e.message);
      setAvaliando(false);
    }
  }

  // Recomeçar: a conversa atual é encerrada (sem avaliação) para não ficar
  // "em andamento" no histórico, e uma nova começa do zero.
  async function recomecar() {
    setConfirmarRecomeco(false);
    const s = sessaoRef.current;
    rodandoRef.current = false;
    try {
      if (!s.fim && s.userId === user.id) await api.encerrar(s.id).catch(() => null);
      const nova = await api.iniciarSessao({
        compradorId: s.comprador.id, modo: s.modo, perfil: s.perfil?.id, modoAval: s.modoAval, rapido: cfg.rapido, demo: !!s.demo,
      });
      navigate(`/conversa/${nova.id}`);
    } catch (e) {
      setError(e.message);
    }
  }

  if (!sessao) {
    return (
      <div className="conversa-pagina v2-conversa">
        {error ? (
          <div className="v2-erro-inicial v3-card">
            <p className="v3-erro-msg" role="alert">{error}</p>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/inicio')}>Voltar ao início</button>
          </div>
        ) : (
          <>
          <div className="v3-espera-cabeca" aria-hidden="true">
            <span /><span />
            <div className="v3-card" />
          </div>
          <div className="conversa-grade v3-espera-grade">
            <div className="palco v2-palco-espera">
              <div className="palco-topo" aria-hidden="true" />
              <div className="v2-espera-corpo" role="status">
                <span className="spinner" aria-hidden="true" /> <span>Carregando a conversa…</span>
              </div>
            </div>
            <div className="v3-espera-lado" aria-hidden="true">
              <div className="v3-card v3-espera-ficha"><span /><span /><span /><span /></div>
              <div className="v3-card v3-espera-curto" />
            </div>
          </div>
          </>
        )}
      </div>
    );
  }

  const c = sessao.comprador;
  const pb = sessao.modoAval === 'playbook';
  const etapas = mat ? mat.etapas.filter((e) => e.contatos.includes(c.tipo)) : [];
  const vazio = sessao.turnos.length === 0 && !esperando;
  const podeAvaliar = sessao.trocas >= 2 && !esperando && !auto && !avaliando;
  const motivoAvaliar = avaliando || podeAvaliar ? ''
    : sessao.trocas < 2 ? `Disponível depois de 2 trocas (${sessao.trocas} de 2)`
      : auto ? 'Pause o vendedor-IA para encerrar'
        : esperando ? 'Disponível quando a resposta chegar' : '';
  const plural = !!(c.vozes && c.vozes.length > 1) && esperando !== 'avatar';
  const quemEspera = esperando === 'avatar' ? 'O vendedor-IA' : c.curto;
  const verbo = esperaLonga
    ? `ainda ${plural ? 'estão' : 'está'} pensando na resposta`
    : c.canal === 'whatsapp'
      ? (esperando === 'avatar' ? 'está escrevendo' : 'está digitando')
      : `${plural ? 'estão' : 'está'} respondendo`;
  const perfilNome = sessao.perfil?.nome;
  // Ligação e videochamada também acontecem por escrito: a tela diz isso.
  const escrito = c.canal !== 'whatsapp';
  const textoPainel = painel === 'ficha' ? (ficha === false ? false : ficha || null)
    : painel ? (mat === false ? false : mat ? mat[painel] : null) : null;
  const dica = sessao.modo !== 'manual' || sessao.fim ? ''
    : falha ? 'Use "Tentar de novo", acima, para continuar.'
      : esperando ? `Pode ir escrevendo: o envio libera quando ${c.curto} responder.`
        : toque ? '' : 'Enter envia · Shift+Enter quebra a linha';

  return (
    <div className="conversa-pagina v2-conversa">
      <div className="conversa-cabeca v2-cabeca">
        <button onClick={() => { rodandoRef.current = false; navigate(sessao.demo ? '/como-funciona' : '/inicio'); }} className="v2-voltar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
          {sessao.demo ? 'Como funciona' : 'Início'}
        </button>
        <div className="conversa-titulo v2-titulo">
          <p className="v2-sobre">
            {sessao.demo && <span className="v2-sobre-demo">Conversa de exemplo</span>}
            <span>{c.canalNome}{escrito ? ' por escrito' : ''}</span>
            <span>{MODO_AVAL_ROTULO[sessao.modoAval]}</span>
          </p>
          <h2>{c.nome}</h2>
          <div className="conversa-sub">{c.empresa} · {c.tipoRotulo}, {c.situacao}</div>
        </div>
        <div className="avaliar-grupo">
          <button
            className="btn btn-primary btn-sm"
            disabled={!podeAvaliar}
            aria-describedby={motivoAvaliar ? 'motivo-avaliar' : undefined}
            onClick={() => (sessao.fim ? avaliar() : setConfirmar(true))}
          >
            {avaliando ? 'Enviando para avaliação…' : 'Encerrar e avaliar'}
          </button>
          {motivoAvaliar && <span id="motivo-avaliar" className="motivo-botao">{motivoAvaliar}</span>}
        </div>
      </div>

      {error && (
        <div className="alert error" role="alert">
          {error}
          <button onClick={() => setError('')} className="close" aria-label="Fechar aviso">×</button>
        </div>
      )}

      {foco && (
        <p className="foco-tentativa">
          <span className="foco-rotulo">Foco desta tentativa</span>
          Na sua conversa anterior com {c.curto}, o critério mais baixo foi <strong>{foco.nome}</strong> ({num(foco.nota)} de 10). Repare nele desta vez.
          {foco.definicao && <small>{foco.definicao}</small>}
        </p>
      )}

      <div className="material-barra" role="group" aria-label="Consultar durante a conversa">
        <span className="material-rotulo">Consultar:</span>
        {MATERIAL.map((m) => (
          <button key={m.id} type="button" className={`btn btn-outline btn-sm${painel === m.id ? ' ativo' : ''}`} aria-pressed={painel === m.id} onClick={() => abrirPainel(m.id)}>
            {m.aba}
          </button>
        ))}
      </div>

      <div className={`conversa-grade${painel ? ' com-painel' : ''}`}>
        <section className={`palco ${c.canal}`} aria-label={`Conversa com ${c.nome}`}>
          <PalcoTopo sessao={sessao} esperando={esperando} />
          {escrito && (
            <p className="v2-escrito">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></svg>
              <span>
                <b>{c.canal === 'video' ? 'Videochamada' : 'Ligação'} por escrito, sem áudio:</b>{' '}
                {sessao.modo === 'manual' ? 'você escreve o que diria e as respostas chegam em texto.' : 'as falas aparecem aqui em texto.'}
              </span>
            </p>
          )}
          <div className="palco-msgs" ref={msgsRef} onScroll={aoRolar} role="log" aria-live="polite" aria-label="Mensagens">
            {vazio ? (
              <>
                {c.previa && <Turnos sessao={sessao} />}
                <p className="palco-vazio">
                  {sessao.modo === 'avatar'
                    ? 'O vendedor-IA está pronto para abrir o contato.'
                    : (c.inicio || (c.canal === 'whatsapp' ? 'Você manda a primeira mensagem.' : 'A conversa começa quando você escrever o que diria.'))}
                </p>
              </>
            ) : (
              <Turnos sessao={sessao} bastidores={bastidores} nomeVendedor="Você" />
            )}
            {esperando && <div className="digitando">{quemEspera} {verbo}…</div>}
            {falha && (
              <div className="falha" role="alert">
                <span>{falha}</span>
                <button className="btn btn-outline btn-sm" type="button" onClick={tentarDeNovo}>Tentar de novo</button>
              </div>
            )}
          </div>

          {sessao.modo === 'avatar' && (
            <div className="avatar-box">
              <span>
                {sessao.demo
                  ? <>Conversa de exemplo: quem vende é o vendedor-IA <strong>{perfilNome}</strong>.{' '}</>
                  : <>Vendedor-IA com o perfil <strong>{perfilNome}</strong>.{' '}</>}
                {auto ? 'Conversando.' : sessao.fim ? 'A conversa terminou.' : 'Pausado.'}
              </span>
              {auto && <button className="btn btn-outline btn-sm" onClick={() => { rodandoRef.current = false; }}>Pausar</button>}
              {!auto && !sessao.fim && !falha && <button className="btn btn-primary btn-sm" onClick={rodarAvatar}>Continuar</button>}
            </div>
          )}

          {sessao.fim && !auto ? (
            <div className="conversa-fim-painel">
              <span>A conversa terminou.</span>
              <button className="btn btn-primary" onClick={avaliar} disabled={avaliando}>
                {avaliando ? 'Enviando para avaliação…' : 'Avaliar a conversa'}
              </button>
            </div>
          ) : sessao.modo === 'manual' && (
            <>
              <form className="compositor" onSubmit={enviar}>
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={c.canal === 'whatsapp' ? 'Escreva sua mensagem' : c.canal === 'video' ? 'Escreva o que você diria na chamada' : 'Escreva o que você diria na ligação'}
                  rows={1}
                  aria-label="Sua mensagem"
                  aria-describedby={dica ? 'dica-compositor' : undefined}
                />
                <button
                  type="submit"
                  className="icon-btn primary"
                  disabled={!input.trim() || !!esperando || !!falha}
                  title="Enviar"
                  aria-label="Enviar mensagem"
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </button>
              </form>
              {dica && <p id="dica-compositor" className="compositor-dica">{dica}</p>}
            </>
          )}
        </section>

        <aside className={`conversa-lado${painel ? ' com-painel' : ''}`}>
          {painel && (
            <PainelMaterial tipo={painel} texto={textoPainel} onTrocar={(t) => setPainel(t)} onFechar={fecharPainel} />
          )}
          {pb || sessao.demo ? null : (
            <p className="dica-geral">
              Converse do seu jeito. Ninguém espera que você conheça o playbook.
            </p>
          )}
          {sessao.demo && <GuiaDaDemo sessao={sessao} />}
          <div className="v3-card v3-ficha">
            <details className="lado-bloco" open>
              <summary>Ficha do caso</summary>
              {ficha === false
                ? <p className="lado-info">Não foi possível carregar a ficha. Recarregue a página para tentar de novo.</p>
                : ficha ? <Markdown text={ficha} semTituloPrincipal /> : <span className="carregando-linha" role="status"><span className="spinner spinner-sm" aria-hidden="true" /> Carregando a ficha…</span>}
            </details>
            <p className="nota-ilustrativa">
              Os preços e as regras desta simulação são ilustrativos: use os do portfólio.{' '}
              <button type="button" className="btn btn-link" onClick={() => abrirPainel('portfolio')}>Abrir o portfólio</button>
            </p>
          </div>
          {pb && (
            <details className="lado-bloco">
              <summary>Etapas do playbook nesta conversa</summary>
              <ul className="etapas-lembrete">
                {etapas.map((e) => <li key={e.id}><b>{e.nome}</b> {e.lembrete}</li>)}
              </ul>
              <button type="button" className="btn btn-link" onClick={() => abrirPainel('playbook')}>Abrir o playbook</button>
            </details>
          )}
          <details className="lado-bloco">
            <summary>Ajustes</summary>
            {isAdmin && (
              <label className="toggle-estado">
                <input type="checkbox" checked={cfg.bastidores} onChange={(e) => setCfg(gravarCfg({ bastidores: e.target.checked }))} />
                Mostrar bastidores do comprador
              </label>
            )}
            {sessao.rapido && <p className="lado-info">Respostas rápidas ligadas nesta conversa.</p>}
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmarRecomeco(true)}>Recomeçar esta conversa</button>
          </details>
        </aside>
      </div>

      {confirmar && (
        <Dialogo
          titulo="Encerrar e avaliar"
          onFechar={() => setConfirmar(false)}
          acoes={(
            <>
              <button type="button" className="btn btn-outline" onClick={() => setConfirmar(false)}>Continuar conversando</button>
              <button type="button" className="btn btn-primary" onClick={avaliar}>Encerrar e avaliar</button>
            </>
          )}
        >
          Depois de encerrar, ninguém manda mais mensagens. A avaliação lê a conversa como ela está
          e leva alguns minutos.
        </Dialogo>
      )}

      {confirmarRecomeco && (
        <Dialogo
          titulo="Recomeçar esta conversa?"
          onFechar={() => setConfirmarRecomeco(false)}
          acoes={(
            <>
              <button type="button" className="btn btn-outline" onClick={() => setConfirmarRecomeco(false)}>Continuar esta</button>
              <button type="button" className="btn btn-primary" onClick={recomecar}>Recomeçar do zero</button>
            </>
          )}
        >
          {sessao.fim
            ? `Uma conversa nova com ${c.curto} começa do zero. Esta continua guardada como está.`
            : `Esta conversa será encerrada sem avaliação e uma nova com ${c.curto} começa do zero.`}
        </Dialogo>
      )}
    </div>
  );
}
