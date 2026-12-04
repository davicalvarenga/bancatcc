import type { ReactNode } from 'react';
import { Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import type { PerfilUsuario } from './models/Usuario';
import { authService } from './services/authService';
import Navbar from './components/Navbar';
import Sidebar, { type MenuItem } from './components/Sidebar';
import AgendaBancas from './pages/AgendaBancas';
import AvaliacaoBanca from './pages/AvaliacaoBanca';
import EnvioPdf from './pages/EnvioPdf';
import Login from './pages/Login';
import Painel from './pages/Painel';
import PainelAluno from './pages/PainelAluno';
import PainelProfessor from './pages/PainelProfessor';
import Periodos from './pages/Periodos';
import Professores from './pages/Professores';
import Salas from './pages/Salas';
import SolicitarBanca from './pages/SolicitarBanca';
import AtaBanca from './pages/AtaBanca';

interface RotaProtegidaProps {
  perfis: PerfilUsuario[];
  children: ReactNode;
}

function RotaProtegida({ perfis, children }: RotaProtegidaProps) {
  const usuario = authService.usuarioLogado();

  if (!usuario || !perfis.includes(usuario.perfil)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function Layout() {
  const navigate = useNavigate();
  const usuario = authService.usuarioLogado();

  if (!usuario) {
    return <Navigate to="/" replace />;
  }

  let itensMenu: MenuItem[] = [];

  switch (usuario.perfil) {
    case 'COORDENADOR':
      itensMenu = [
        { rotulo: 'Painel', caminho: '/painel' },
        { rotulo: 'Salas', caminho: '/salas' },
        { rotulo: 'Períodos', caminho: '/periodos' },
        { rotulo: 'Professores', caminho: '/professores' },
        { rotulo: 'Agenda de bancas', caminho: '/agenda' },
      ];
      break;
    case 'ALUNO':
      itensMenu = [
        { rotulo: 'Painel', caminho: '/painel' },
        { rotulo: 'Meu TCC', caminho: '/aluno' },
        { rotulo: 'Envio de PDF', caminho: '/envio-pdf' },
        { rotulo: 'Solicitar banca', caminho: '/solicitar-banca' },
      ];
      break;
    case 'PROFESSOR':
      itensMenu = [
        { rotulo: 'Painel', caminho: '/painel' },
        { rotulo: 'Orientações', caminho: '/professor' },
        { rotulo: 'Avaliações', caminho: '/avaliacoes' },
      ];
      break;
  }

  function sair() {
    authService.sair();
    navigate('/');
  }

  return (
    <div className="container-fluid">
      <div className="row min-vh-100">
        <aside
          className="col-12 col-md-3 col-lg-2 p-3"
          style={{ backgroundColor: '#14284b' }}
        >
          <h4 className="text-white fw-bold px-2 my-3">BancaTCC</h4>
          <Sidebar itens={itensMenu} />
        </aside>
        <div className="col-12 col-md-9 col-lg-10 p-0 bg-body-tertiary">
          <Navbar
            nomeUsuario={usuario.nome}
            perfil={usuario.perfil}
            onSair={sair}
          />
          <main className="px-4">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />

      <Route
        path="/ata/:bancaId"
        element={
          <RotaProtegida perfis={['COORDENADOR', 'ALUNO']}>
            <AtaBanca />
          </RotaProtegida>
        }
      />

      <Route element={<Layout />}>
        <Route
          path="/painel"
          element={
            <RotaProtegida perfis={['ALUNO', 'PROFESSOR', 'COORDENADOR']}>
              <Painel />
            </RotaProtegida>
          }
        />
        <Route
          path="/salas"
          element={
            <RotaProtegida perfis={['COORDENADOR']}>
              <Salas />
            </RotaProtegida>
          }
        />
        <Route
          path="/periodos"
          element={
            <RotaProtegida perfis={['COORDENADOR']}>
              <Periodos />
            </RotaProtegida>
          }
        />
        <Route
          path="/professores"
          element={
            <RotaProtegida perfis={['COORDENADOR']}>
              <Professores />
            </RotaProtegida>
          }
        />
        <Route
          path="/agenda"
          element={
            <RotaProtegida perfis={['COORDENADOR']}>
              <AgendaBancas />
            </RotaProtegida>
          }
        />
        <Route
          path="/aluno"
          element={
            <RotaProtegida perfis={['ALUNO']}>
              <PainelAluno />
            </RotaProtegida>
          }
        />
        <Route
          path="/envio-pdf"
          element={
            <RotaProtegida perfis={['ALUNO']}>
              <EnvioPdf />
            </RotaProtegida>
          }
        />
        <Route
          path="/solicitar-banca"
          element={
            <RotaProtegida perfis={['ALUNO']}>
              <SolicitarBanca />
            </RotaProtegida>
          }
        />
        <Route
          path="/professor"
          element={
            <RotaProtegida perfis={['PROFESSOR']}>
              <PainelProfessor />
            </RotaProtegida>
          }
        />
        <Route
          path="/avaliacoes"
          element={
            <RotaProtegida perfis={['PROFESSOR']}>
              <AvaliacaoBanca />
            </RotaProtegida>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}