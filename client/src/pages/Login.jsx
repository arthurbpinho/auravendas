import { useState } from 'react';
import { api } from '../api';
import '../ux/navegacao.css';

// Login direto: sem cadastro, sem visitante. As contas são criadas pelo gestor.
export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await api.login(username, password);
      onLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-container">
      <section className="login-marca">
        <img src="/brand/aura-saude-negativo.png" alt="Aura Saúde" />
        <div className="login-marca-texto">
          <div className="login-eyebrow">Simulações com IA · Aura Saúde</div>
          <h1>Aura Simulações</h1>
          <p className="login-desc nav-login-desc">
            Treine conversas de venda com compradores simulados por IA e receba uma avaliação e um
            retorno escrito sobre cada uma.
          </p>
          <p className="login-slogan nav-login-slogan">Saúde de qualidade, pertinho de você.</p>
        </div>
        <div className="login-rodape">Aura Saúde · uso interno</div>
      </section>

      <div className="login-form-lado">
        <div className="login-card">
          <h2>Entrar</h2>
          <p className="subtitle">Use o usuário e a senha que o seu gestor criou para você.</p>

          <form onSubmit={handleSubmit}>
            <div>
              <label htmlFor="username">Usuário</label>
              <input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                required
              />
            </div>
            <div>
              <label htmlFor="password">Senha</label>
              <div className="nav-senha">
                <input
                  id="password"
                  type={mostrarSenha ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="nav-senha-botao"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-pressed={mostrarSenha}
                  aria-controls="password"
                >
                  {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            {error && <div className="alert error" role="alert">{error}</div>}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          <p className="nav-login-ajuda">
            Esqueceu a senha ou ainda não tem acesso? Fale com o seu gestor: é ele quem cria as contas e
            troca as senhas.
          </p>
        </div>
      </div>
    </div>
  );
}
