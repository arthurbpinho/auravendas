import { useState, useEffect, useRef } from 'react';
import { Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import Login from './pages/Login';
import Simulacoes from './pages/Simulacoes';
import Inicio from './pages/Inicio';
import ComoJogar from './pages/ComoJogar';
import Equipe from './pages/Equipe';
import Preparacao from './pages/Preparacao';
import Conversa from './pages/Conversa';
import Conversas from './pages/Conversas';
import Resultado from './pages/Resultado';
import Material from './pages/Material';
import Bancada from './pages/Bancada';
import Documentacao from './pages/Documentacao';
import AdminContas from './pages/AdminContas';
import AdminPrompts from './pages/AdminPrompts';
import ThemeToggle from './components/ThemeToggle';
import { api, getToken, getSavedUser, clearAuth, onSessionExpired } from './api';
import { ICONS } from './icons';
import './ux/navegacao.css';
import './ux/v2_moldura.css';

const MARCA = 'Aura Simulações';

// Título da aba por tela (o leitor de tela anuncia a troca; o histórico do
// navegador fica legível).
function tituloDaTela(p, isAdmin) {
  if (p.startsWith('/inicio')) return 'Início';
  if (p.startsWith('/simulacoes') || p.startsWith('/compradores')) return p.startsWith('/compradores/') ? 'Preparação' : 'Simular';
  if (p.startsWith('/conversa/')) return 'Simulação';
  if (p.startsWith('/conversas/')) return 'Retorno';
  if (p.startsWith('/conversas')) return isAdmin ? 'Retornos da equipe' : 'Meus retornos';
  if (p.startsWith('/material/portfolio')) return 'Portfólio';
  if (p.startsWith('/material')) return 'Playbook';
  if (p.startsWith('/como-funciona') || p.startsWith('/como-jogar')) return 'Como funciona';
  if (p.startsWith('/equipe')) return 'Dados da equipe';
  if (p.startsWith('/admin/bancada')) return 'Bancada de testes';
  if (p.startsWith('/admin/documentacao')) return 'Documentação';
  if (p.startsWith('/admin/prompts')) return 'Prompts';
  if (p.startsWith('/admin/contas')) return 'Contas';
  if (p.startsWith('/login')) return 'Entrar';
  return '';
}

// Shell do Aura Simulações: o login cai no início (painel do vendedor).
export default function App() {
  const [user, setUser] = useState(() => (getToken() ? getSavedUser() : null));
  const [checking, setChecking] = useState(!!getToken());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const sidebarRef = useRef(null);
  const hamburgerRef = useRef(null);
  const mainRef = useRef(null);
  const primeiraTela = useRef(true);

  // Confirma o token no servidor (conta excluída ou senha trocada derruba a sessão).
  useEffect(() => {
    if (!getToken()) return;
    let vivo = true;
    api.me()
      .then((u) => { if (vivo) setUser(u); })
      .catch(() => { if (vivo) { clearAuth(); setUser(null); } })
      .finally(() => { if (vivo) setChecking(false); });
    return () => { vivo = false; };
  }, []);

  useEffect(() => onSessionExpired(() => setUser(null)), []);
  useEffect(() => { setMobileNavOpen(false); }, [location.pathname]);

  // Título da aba e foco na troca de tela: se o foco estava no menu (ou em
  // lugar nenhum), vai para o conteúdo; se a tela já pôs o foco num campo, fica.
  useEffect(() => {
    const t = tituloDaTela(location.pathname, user?.role === 'admin');
    document.title = t ? `${t} · ${MARCA}` : MARCA;
    if (primeiraTela.current) { primeiraTela.current = false; return; }
    const ativo = document.activeElement;
    const noMenu = !ativo || ativo === document.body || ativo.closest?.('.sidebar, .nav-inferior');
    if (noMenu && mainRef.current) mainRef.current.focus({ preventScroll: true });
  }, [location.pathname, user]);

  // Gaveta do celular: foco no primeiro item ao abrir, Esc fecha e devolve o
  // foco ao botão, Tab não sai da gaveta enquanto ela está aberta.
  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const gaveta = sidebarRef.current;
    gaveta?.querySelector('a, button')?.focus();
    function tecla(e) {
      if (e.key === 'Escape') { e.preventDefault(); setMobileNavOpen(false); hamburgerRef.current?.focus(); return; }
      if (e.key !== 'Tab' || !gaveta) return;
      const foco = [...gaveta.querySelectorAll('a[href], button:not(:disabled)')];
      if (!foco.length) return;
      const primeiro = foco[0]; const ultimo = foco[foco.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    }
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [mobileNavOpen]);

  // Fechar a gaveta pelo botão de dentro dela: o foco volta ao "Menu".
  function fecharGaveta() {
    setMobileNavOpen(false);
    hamburgerRef.current?.focus();
  }

  function sair() {
    clearAuth();
    setUser(null);
    navigate('/login');
  }

  if (checking) {
    return (
      <div className="nav-carregando v2m-carregando" role="status">
        <span className="v2m-carregando-marca">{MARCA}</span>
        <span className="v2m-carregando-linha"><span className="spinner" aria-hidden="true" /> <span>Carregando…</span></span>
      </div>
    );
  }

  if (!user) {
    // Guarda o endereço pedido (ex.: link direto para um retorno) e volta a ele depois do login.
    const destinoPedido = location.state?.de;
    return (
      <Routes>
        <Route
          path="/login"
          element={<Login onLogin={(u) => { setUser(u); navigate(destinoPedido && destinoPedido !== '/' ? destinoPedido : '/inicio', { replace: true }); }} />}
        />
        <Route path="*" element={<Navigate to="/login" replace state={{ de: `${location.pathname}${location.search}` }} />} />
      </Routes>
    );
  }

  const isAdmin = user.role === 'admin';
  const isActive = (p) => location.pathname === p || location.pathname.startsWith(`${p}/`);
  const NavLink = ({ to, ativo, icone, children }) => (
    <Link to={to} className={ativo ? 'active' : ''} aria-current={ativo ? 'page' : undefined}>
      {icone}<span>{children}</span>
    </Link>
  );

  // Os quatro destinos do vendedor: os mesmos na barra lateral e na barra de baixo do celular.
  const destinos = [
    { to: '/inicio', rotulo: 'Início', icone: ICONS.home, ativo: isActive('/inicio') || isActive('/como-funciona') },
    { to: '/simulacoes', rotulo: 'Simular', icone: ICONS.characters, ativo: isActive('/simulacoes') || isActive('/compradores') || isActive('/conversa') },
    { to: '/conversas', rotulo: isAdmin ? 'Retornos da equipe' : 'Meus retornos', curto: isAdmin ? 'Retornos' : 'Meus retornos', icone: ICONS.log, ativo: isActive('/conversas') },
    { to: '/material/playbook', rotulo: 'Playbook', icone: ICONS.livro, ativo: isActive('/material') },
  ];
  // Durante a simulação a barra de baixo sai, para a conversa usar a tela toda.
  const comBarraInferior = !isActive('/conversa');

  return (
    <div className={`app-layout v2-moldura${comBarraInferior ? ' com-barra-inferior' : ''}`}>
      <a href="#conteudo" className="nav-pular">Pular para o conteúdo</a>
      <header className="app-topbar">
        <div className="mobile-topbar-logo">
          <img src="/brand/aura-saude-negativo.png" alt="" />
          <span>{MARCA}</span>
        </div>
        <button
          ref={hamburgerRef}
          className="hamburger-btn"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-label={mobileNavOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={mobileNavOpen}
          aria-controls="menu-lateral"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <line x1="4" y1="7" x2="20" y2="7" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="17" x2="20" y2="17" />
          </svg>
          <span>Menu</span>
        </button>
      </header>

      <div
        className={`mobile-nav-backdrop ${mobileNavOpen ? 'open' : ''}`}
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
      />

      <aside id="menu-lateral" ref={sidebarRef} className={`sidebar ${mobileNavOpen ? 'open' : ''}`}>
        <button type="button" className="v2m-fechar" onClick={fecharGaveta} aria-label="Fechar menu">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <line x1="6" y1="6" x2="18" y2="18" />
            <line x1="18" y1="6" x2="6" y2="18" />
          </svg>
          <span>Fechar</span>
        </button>
        <div className="sidebar-logo">
          <img src="/brand/aura-saude-negativo.png" alt="Aura Saúde" />
          <div className="marca-nome">
            <b>{MARCA}</b>
            <span>Simulações com IA</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Menu principal">
          {destinos.map((d) => (
            <NavLink key={d.to} to={d.to} ativo={d.ativo} icone={d.icone}>{d.rotulo}</NavLink>
          ))}
          {isAdmin && (
            <>
              <div className="nav-section">Gestão</div>
              <NavLink to="/equipe" ativo={isActive('/equipe')} icone={ICONS.grafico}>Dados da equipe</NavLink>
              <NavLink to="/admin/bancada" ativo={isActive('/admin/bancada')} icone={ICONS.bancada}>Bancada de testes</NavLink>
              <NavLink to="/admin/documentacao" ativo={isActive('/admin/documentacao')} icone={ICONS.docs}>Documentação</NavLink>
              <NavLink to="/admin/prompts" ativo={isActive('/admin/prompts')} icone={ICONS.evaluate}>Prompts</NavLink>
              <NavLink to="/admin/contas" ativo={isActive('/admin/contas')} icone={ICONS.admin}>Contas</NavLink>
            </>
          )}
        </nav>

        {/* Conta: quem está dentro e, abaixo, as duas ações da sessão em linhas
            do mesmo desenho dos itens do menu. */}
        <div className="v2m-conta">
          <div className="v2m-quem">
            <span className="v2m-nome">{user.name}</span>
            <span className="v2m-papel">{isAdmin ? 'Gestor' : 'Vendedor'}</span>
          </div>
          {/* A linha toda aciona o botão do tema; o rótulo visível repete o nome
              acessível do botão ("Modo escuro"), e a chave mostra o estado. */}
          <div className="v2m-tema">
            <ThemeToggle />
            <span className="v2m-tema-rotulo" aria-hidden="true">Modo escuro</span>
            <span className="v2m-chave" aria-hidden="true" />
          </div>
          <button type="button" className="v2m-sair" onClick={sair}>
            {ICONS.exit}<span>Sair</span>
          </button>
        </div>
        <div className="sidebar-rodape">Aura Saúde · uso interno</div>
      </aside>

      <main className="main-content" id="conteudo" ref={mainRef} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Navigate to="/inicio" replace />} />
          <Route path="/login" element={<Navigate to="/inicio" replace />} />
          <Route path="/simulacoes" element={<Simulacoes user={user} />} />
          <Route path="/inicio" element={<Inicio user={user} />} />
          <Route path="/como-funciona" element={<ComoJogar />} />
          <Route path="/como-jogar" element={<Navigate to="/como-funciona" replace />} />
          <Route path="/compradores" element={<Navigate to="/simulacoes" replace />} />
          <Route path="/compradores/:id" element={<Preparacao user={user} />} />
          <Route path="/conversa/:id" element={<Conversa user={user} />} />
          <Route path="/conversas" element={<Conversas user={user} />} />
          <Route path="/conversas/:id" element={<Resultado user={user} />} />
          <Route path="/material/:qual" element={<Material />} />
          {isAdmin && <Route path="/equipe" element={<Equipe />} />}
          {isAdmin && <Route path="/admin/bancada" element={<Bancada />} />}
          {isAdmin && <Route path="/admin/documentacao" element={<Documentacao />} />}
          {isAdmin && <Route path="/admin/contas" element={<AdminContas user={user} />} />}
          {isAdmin && <Route path="/admin/prompts" element={<AdminPrompts />} />}
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Routes>
      </main>

      {comBarraInferior && (
        <nav className="nav-inferior" aria-label="Destinos principais">
          {destinos.map((d) => (
            <Link key={d.to} to={d.to} className={d.ativo ? 'active' : ''} aria-current={d.ativo ? 'page' : undefined}>
              {d.icone}<span>{d.curto || d.rotulo}</span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
