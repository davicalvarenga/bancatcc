import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { paginaInicial } from '../models/Usuario';
import { authService } from '../services/authService';
import { usuarioService } from '../services/usuarioService';
import Alert from '../components/Alert';
import Button from '../components/Button';
import Input from '../components/Input';

interface ErrosLogin {
  email?: string;
  senha?: string;
}

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<ErrosLogin>({});
  const [erroLogin, setErroLogin] = useState('');
  const [carregando, setCarregando] = useState(false);

  function validar(): ErrosLogin {
    const novosErros: ErrosLogin = {};

    if (!email.trim()) {
      novosErros.email = 'Informe o e-mail';
    }

    if (!senha.trim()) {
      novosErros.senha = 'Informe a senha';
    }

    return novosErros;
  }

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErroLogin('');

    const novosErros = validar();
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    setCarregando(true);
    try {
      const usuarios = await usuarioService.login(
        email.trim().toLowerCase(),
        senha
      );

      if (usuarios.length === 0) {
        setErroLogin('E-mail ou senha inválidos');
        return;
      }

      const usuario = usuarios[0];

      if (!usuario.ativo) {
        setErroLogin('Usuário inativo');
        return;
      }

      authService.entrar(usuario);
      navigate(paginaInicial(usuario.perfil));
    } catch {
      setErroLogin('Não foi possível conectar ao servidor. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  // Quem já está logado vai direto para a página inicial do seu perfil.
  const logado = authService.usuarioLogado();
  if (logado) {
    return <Navigate to={paginaInicial(logado.perfil)} replace />;
  }

  return (
    <div className="bt-login">
      <header className="d-flex align-items-center justify-content-between gap-3 px-3 px-md-5 py-4">
        <span className="bt-logo">
          banca<span>/</span>tcc
        </span>
        <span className="bt-mono small text-muted">PUC GOIÁS · CIÊNCIA DA COMPUTAÇÃO</span>
      </header>

      <main className="flex-grow-1 d-flex flex-wrap align-items-center gap-5 px-3 px-md-5 pb-5">
        <section className="flex-grow-1" style={{ flexBasis: 480, minWidth: 0 }}>
          <h1 className="bt-login-titulo">
            Defenda
            <br />
            seu <span className="bt-destaque">TCC.</span>
          </h1>
          <p className="fs-5 mt-4 mb-0" style={{ maxWidth: 520 }}>
            Envie o PDF, marque a banca sem conflito de sala e acompanhe nota
            e ata no mesmo lugar.
          </p>
        </section>

        <form className="bt-login-form" onSubmit={entrar} noValidate>
          <div className="d-flex align-items-baseline justify-content-between">
            <h2 className="mb-1">Entrar</h2>
            <span className="bt-mono small text-muted">RF01</span>
          </div>
          <p className="text-muted small">Use seu e-mail institucional.</p>

          {erroLogin && <Alert variant="danger">{erroLogin}</Alert>}

          <Input
            label="E-mail"
            name="email"
            type="email"
            placeholder="nome.sobrenome@pucgo.edu.br"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={erros.email}
          />

          <Input
            label="Senha"
            name="senha"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            error={erros.senha}
          />

          <Button type="submit" className="w-100 py-2" disabled={carregando}>
            {carregando && (
              <span className="spinner-border spinner-border-sm me-2" />
            )}
            {carregando ? 'Entrando...' : 'Entrar →'}
          </Button>
        </form>
      </main>

      <footer className="bt-faixa-etapas" aria-label="Etapas do processo">
        <span>01 CADASTRO</span>
        <span>02 PDF PRÉ-BANCA</span>
        <span>03 APROVAÇÃO</span>
        <span style={{ color: 'var(--bt-limao)' }}>04 BANCA</span>
        <span>05 ATA</span>
        <span>06 VERSÃO FINAL</span>
      </footer>
    </div>
  );
}
