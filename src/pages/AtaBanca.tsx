import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { AlunoComUsuario } from '../models/Aluno';
import type { Ata } from '../models/Ata';
import type { Avaliacao } from '../models/Avaliacao';
import type { Banca } from '../models/Banca';
import type { MembroBanca } from '../models/MembroBanca';
import type { ProfessorComUsuario } from '../models/Professor';
import type { Sala } from '../models/Sala';
import { corStatusTcc, type Tcc } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { ataService } from '../services/ataService';
import { authService } from '../services/authService';
import { avaliacaoService } from '../services/avaliacaoService';
import { bancaService } from '../services/bancaService';
import { membroBancaService } from '../services/membroBancaService';
import { professorService } from '../services/professorService';
import { salaService } from '../services/salaService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Card from '../components/Card';
import Table from '../components/Table';

export default function AtaBanca() {
  const { bancaId } = useParams();
  const navigate = useNavigate();
  const id = Number(bancaId);

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [salvando, setSalvando] = useState(false);

  const [banca, setBanca] = useState<Banca | null>(null);
  const [tcc, setTcc] = useState<Tcc | null>(null);
  const [sala, setSala] = useState<Sala | null>(null);
  const [membros, setMembros] = useState<MembroBanca[]>([]);
  const [professores, setProfessores] = useState<ProfessorComUsuario[]>([]);
  const [alunos, setAlunos] = useState<AlunoComUsuario[]>([]);
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [ata, setAta] = useState<Ata | null>(null);

  useEffect(() => {
    async function carregar() {
      if (Number.isNaN(id)) {
        setErro('Identificador de banca inválido.');
        setCarregando(false);
        return;
      }

      try {
        const [
          bancaAtual,
          listaMembros,
          listaProfessores,
          listaAlunos,
          atas,
        ] = await Promise.all([
          bancaService.buscarPorId(id),
          membroBancaService.listarPorBanca(id),
          professorService.listarComUsuario(),
          alunoService.listarComUsuario(),
          ataService.listarPorBanca(id),
        ]);

        const [tccAtual, salaAtual, listasAvaliacoes] = await Promise.all([
          tccService.buscarPorId(bancaAtual.tccId),
          bancaAtual.salaId !== undefined
            ? salaService.buscarPorId(bancaAtual.salaId)
            : Promise.resolve(null),
          Promise.all(
            listaMembros.map((m) => avaliacaoService.listarPorMembro(m.id))
          ),
        ]);

        setBanca(bancaAtual);
        setMembros(listaMembros);
        setProfessores(listaProfessores);
        setAlunos(listaAlunos);
        setAta(atas[0] ?? null);
        setTcc(tccAtual);
        setSala(salaAtual);
        setAvaliacoes(listasAvaliacoes.flat());
      } catch {
        setErro('Não foi possível carregar os dados da ata. A API está rodando?');
      } finally {
        setCarregando(false);
      }
    }

    carregar();
  }, [id]);

  function nomeProfessor(professorId: number): string {
    const prof = professores.find((p) => p.id === professorId);
    return prof ? prof.usuario.nome : '—';
  }

  function notaDoMembro(membroId: number): Avaliacao | undefined {
    return avaliacoes.find((a) => a.membroBancaId === membroId);
  }

  async function registrar() {
    setErroAcao('');
    setSalvando(true);

    try {
      const nova = await ataService.criar({
        bancaId: id,
        caminhoPdf: `atas/ata-banca-${id}.pdf`,
        geradaEm: new Date().toISOString(),
        assinada: false,
      });
      setAta(nova);
    } catch {
      setErroAcao('Não foi possível registrar a ata.');
    } finally {
      setSalvando(false);
    }
  }

  const usuario = authService.usuarioLogado();
  const nomeAluno = tcc
    ? (alunos.find((a) => a.id === tcc.alunoId)?.usuario.nome ?? '—')
    : '—';

  return (
    <div className="container py-4">
      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <>
          <Alert variant="danger">{erro}</Alert>
          <div className="d-print-none">
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Voltar
            </Button>
          </div>
        </>
      ) : !banca || banca.status !== 'REALIZADA' || !tcc ? (
        <>
          <Alert variant="warning">
            A ata só fica disponível depois que a banca é realizada.
          </Alert>
          <div className="d-print-none">
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Voltar
            </Button>
          </div>
        </>
      ) : (
        <>
          <h2 className="mb-3">Ata de defesa de TCC</h2>

          {erroAcao && <Alert variant="danger">{erroAcao}</Alert>}

          <Card title={tcc.titulo}>
            <p className="mb-1">
              <strong>Aluno:</strong> {nomeAluno}
            </p>
            <p className="mb-1">
              <strong>Data e hora:</strong>{' '}
              {new Date(banca.dataHoraInicio).toLocaleString('pt-BR')}
            </p>
            <p className="mb-1">
              <strong>Modalidade:</strong> {banca.modalidade}
            </p>
            <p className="mb-0">
              <strong>Local:</strong>{' '}
              {sala
                ? `${sala.nome} (${sala.bloco})`
                : banca.linkRemoto || '—'}
            </p>
          </Card>

          <h4 className="mt-4">Membros da banca</h4>
          <Table
            data={membros}
            columns={[
              { header: 'Nome', render: (m) => nomeProfessor(m.professorId) },
              { header: 'Papel', render: (m) => m.papel },
              {
                header: 'Nota',
                render: (m) => {
                  const avaliacao = notaDoMembro(m.id);
                  return avaliacao ? avaliacao.nota.toFixed(2) : '—';
                },
              },
              {
                header: 'Parecer',
                render: (m) => notaDoMembro(m.id)?.parecer || '—',
              },
            ]}
          />

          <div className="mt-4">
            <Card title="Resultado">
              <p className="mb-2">
                <strong>Nota final:</strong>{' '}
                {banca.notaFinal !== undefined
                  ? banca.notaFinal.toFixed(2)
                  : '—'}
              </p>
              <p className="mb-2">
                <strong>Resultado:</strong>{' '}
                {banca.resultado ? (
                  <Badge variant={corStatusTcc(banca.resultado)}>
                    {banca.resultado}
                  </Badge>
                ) : (
                  '—'
                )}
              </p>
              {banca.prazoCorrecoes && (
                <p className="mb-2">
                  <strong>Prazo de correções:</strong>{' '}
                  {banca.prazoCorrecoes
                    .slice(0, 10)
                    .split('-')
                    .reverse()
                    .join('/')}
                </p>
              )}
              {ata && (
                <p className="mb-0 text-muted">
                  Ata registrada em{' '}
                  {new Date(ata.geradaEm).toLocaleString('pt-BR')}
                </p>
              )}
            </Card>
          </div>

          <div className="d-flex gap-2 mt-4 d-print-none">
            <Button variant="secondary" onClick={() => navigate(-1)}>
              Voltar
            </Button>
            <Button variant="primary" onClick={() => window.print()}>
              Imprimir
            </Button>
            {usuario?.perfil === 'COORDENADOR' && ata === null && (
              <Button
                variant="success"
                onClick={registrar}
                disabled={salvando}
              >
                {salvando ? 'Registrando...' : 'Registrar ata'}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}