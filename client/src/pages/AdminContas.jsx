import { useEffect, useState } from 'react';
import { api } from '../api';
import { dataHora } from './Conversas';
import '../ux/v2_gestao.css';

// Contas da demonstração. Sem cadastro público: o gestor cria cada acesso.
export default function AdminContas({ user }) {
  const [lista, setLista] = useState([]);
  const [carregou, setCarregou] = useState(false);
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'vendedor' });
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregar = () => api.usuarios()
    .then(setLista)
    .catch((e) => setError(e.message))
    .finally(() => setCarregou(true));
  useEffect(() => { carregar(); }, []);

  async function criar(e) {
    e.preventDefault();
    setError(''); setAviso('');
    setSalvando(true);
    try {
      const u = await api.criarUsuario(form);
      setAviso(`Conta "${u.username}" criada.`);
      setForm({ name: '', username: '', password: '', role: 'vendedor' });
      carregar();
    } catch (err) {
      setError(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function trocarSenha(u) {
    const nova = window.prompt(`Nova senha para ${u.username} (mínimo 8 caracteres):`);
    if (!nova) return;
    setError(''); setAviso('');
    try {
      await api.trocarSenha(u.id, nova);
      setAviso(`Senha de "${u.username}" trocada.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function excluir(u) {
    if (!window.confirm(`Excluir a conta "${u.username}"? As conversas dela ficam no histórico.`)) return;
    setError(''); setAviso('');
    try {
      await api.excluirUsuario(u.id);
      carregar();
    } catch (err) {
      setError(err.message);
    }
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const gestores = lista.filter((u) => u.role === 'admin').length;
  const vendedores = lista.length - gestores;

  return (
    <div className="v2-gestao">
      <div className="page-header">
        <div className="eyebrow">Gestão</div>
        <h2><span className="accent">Contas</span></h2>
        <p>Crie os acessos de quem vai treinar. O vendedor entra direto na escolha do comprador.</p>
        <div className="ornament" />
      </div>

      {error && <div className="alert error" role="alert">{error}</div>}
      {aviso && <div className="alert" role="status">{aviso}</div>}

      <section className="g-secao" aria-labelledby="g-nova">
        <div className="g-secao-topo">
          <h3 id="g-nova">Nova conta</h3>
        </div>
        <form className="g-form" onSubmit={criar}>
          <div className="form-group">
            <label htmlFor="nome">Nome</label>
            <input id="nome" value={form.name} onChange={set('name')} autoComplete="off" required />
          </div>
          <div className="form-group">
            <label htmlFor="usuario">Usuário</label>
            <input id="usuario" value={form.username} onChange={set('username')} autoCapitalize="none" autoComplete="off" spellCheck={false} required />
          </div>
          <div className="form-group">
            <label htmlFor="senha">Senha</label>
            <input id="senha" type="text" value={form.password} onChange={set('password')} minLength={8} autoComplete="off" spellCheck={false} aria-describedby="senha-dica" required />
            <small id="senha-dica" className="g-dica">Mínimo de 8 caracteres.</small>
          </div>
          <div className="form-group">
            <label htmlFor="papel">Papel</label>
            <select id="papel" value={form.role} onChange={set('role')}>
              <option value="vendedor">Vendedor</option>
              <option value="admin">Gestor</option>
            </select>
          </div>
          <div className="g-form-acao">
            <button className="btn btn-primary" type="submit" disabled={salvando}>{salvando ? 'Criando…' : 'Criar conta'}</button>
          </div>
        </form>
      </section>

      <section className="g-secao" aria-labelledby="g-contas">
        <div className="g-secao-topo">
          <h3 id="g-contas">Contas</h3>
          {carregou && lista.length > 0 && (
            <span className="g-conta">
              {vendedores} vendedor{vendedores === 1 ? '' : 'es'} · {gestores} gestor{gestores === 1 ? '' : 'es'}
            </span>
          )}
        </div>

        {!carregou ? (
          <div className="carregando-linha" role="status"><span className="spinner spinner-sm" aria-hidden="true" /> Carregando…</div>
        ) : lista.length === 0 ? (
          <p className="g-vazio">Nenhuma conta ainda. Crie a primeira acima.</p>
        ) : (
          <table className="g-tabela g-tabela-contas">
            <thead>
              <tr><th scope="col">Conta</th><th scope="col">Papel</th><th scope="col">Criada em</th><th scope="col"><span className="g-oculto">Ações</span></th></tr>
            </thead>
            <tbody>
              {lista.map((u) => (
                <tr key={u.id}>
                  <td className="g-quem">
                    <b>{u.name}</b>
                    <span className="g-usuario"><code>{u.username}</code>{u.id === user.id ? ' · você' : ''}</span>
                  </td>
                  <td className={u.role === 'admin' ? 'g-papel gestor' : 'g-papel'}>{u.role === 'admin' ? 'Gestor' : 'Vendedor'}</td>
                  <td className="g-data">{dataHora(u.criadoEm)}</td>
                  <td className="g-acoes">
                    <div className="g-acoes-linha">
                      <button className="btn btn-outline btn-sm" onClick={() => trocarSenha(u)}>Trocar senha</button>
                      {u.id !== user.id ? (
                        <button className="btn btn-sm g-excluir" onClick={() => excluir(u)} aria-label={`Excluir a conta ${u.username}`}>Excluir</button>
                      ) : <span aria-hidden="true" />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
