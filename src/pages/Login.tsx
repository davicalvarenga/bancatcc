import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { usuarioService } from '../services/usuarioService';
import Alert from '../components/Alert';
import Button from '../components/Button';
import Card from '../components/Card';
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

      switch (usuario.perfil) {
        case 'ALUNO':
          navigate('/aluno');
          break;
        case 'PROFESSOR':
          navigate('/professor');
          break;
        case 'COORDENADOR':
          navigate('/salas');
          break;
      }
    } catch {
      setErroLogin('Não foi possível conectar ao servidor. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div className="container-fluid">
      <div className="row min-vh-100">
        <div
          className="col-md-6 d-none d-md-flex flex-column justify-content-center p-5 text-white"
          style={{ background: 'linear-gradient(135deg, #14284b, #2b5aa8)' }}
        >
          <h1 className="fw-bold">BancaTCC</h1>
          <p className="fs-5 text-white-50">
            Agende sua banca de TCC, envie o PDF e acompanhe a avaliação em um
            só lugar.
          </p>
        </div>
        <div className="col-12 col-md-6 d-flex align-items-center justify-content-center bg-body-tertiary p-4">
          <div className="w-100" style={{ maxWidth: 420 }}>
            <Card title="Entrar">
              <p className="text-muted small">Use seu e-mail institucional</p>
              {erroLogin && <Alert variant="danger">{erroLogin}</Alert>}

              <form onSubmit={entrar}>
                <Input
                  label="E-mail"
                  name="email"
                  type="email"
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

                <Button type="submit" className="w-100" disabled={carregando}>
                  {carregando && (
                    <span className="spinner-border spinner-border-sm me-2" />
                  )}
                  {carregando ? 'Entrando...' : 'Entrar'}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}