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
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-6 col-lg-4">
          <Card title="Acesso ao Sistema">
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
                {carregando ? 'Entrando...' : 'Entrar'}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}