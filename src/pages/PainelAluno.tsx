import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Aluno } from '../models/Aluno';
import { corStatusBanca, type Banca } from '../models/Banca';
import type { Periodo } from '../models/Periodo';
import type { ProfessorComUsuario } from '../models/Professor';
import { corStatusTcc, type Tcc } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { authService } from '../services/authService';
import { bancaService } from '../services/bancaService';
import { periodoService } from '../services/periodoService';
import { professorService } from '../services/professorService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Card from '../components/Card';
import Input from '../components/Input';
import Select from '../components/Select';
import Table from '../components/Table';
import TextArea from '../components/TextArea';

interface FormTcc {
  titulo: string;
  resumo: string;
  palavrasChave: string;
  orientadorId: string;
  coorientadorId: string;
  periodoId: string;
}

const vazio: FormTcc = {
  titulo: '',
  resumo: '',
  palavrasChave: '',
  orientadorId: '',
  coorientadorId: '',
  periodoId: '',
};

type ErrosTcc = Partial<Record<keyof FormTcc, string>>;

export default function PainelAluno() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [tcc, setTcc] = useState<Tcc | null>(null);
  const [bancas, setBancas] = useState<Banca[]>([]);
  const [professores, setProfessores] = useState<ProfessorComUsuario[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);

  const [form, setForm] = useState<FormTcc>(vazio);
  const [erros, setErros] = useState<ErrosTcc>({});
  const [erroForm, setErroForm] = useState('');

  async function carregar() {
    try {
      const usuario = authService.usuarioLogado();
      if (!usuario) return;

      const alunos = await alunoService.buscarPorUsuario(usuario.id);
      if (alunos.length === 0) {
        setErro('Cadastro de aluno não encontrado.');
        return;
      }

      setAluno(alunos[0]);

      const [tccs, listaProfessores, listaPeriodos] = await Promise.all([
        tccService.listarPorAluno(alunos[0].id),
        professorService.listarComUsuario(),
        periodoService.listar(),
      ]);

      setTcc(tccs[0] ?? null);
      if (tccs[0]) {
        setBancas(await bancaService.listarPorTcc(tccs[0].id));
      }
      setProfessores(listaProfessores);
      setPeriodos(listaPeriodos);
    } catch {
      setErro('Não foi possível carregar os dados do TCC. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function nomeProfessor(id: number | null): string {
    if (id === null) return 'Não possui';
    const prof = professores.find((p) => p.id === id);
    return prof ? prof.usuario.nome : 'Não possui';
  }

  function descricaoPeriodo(id: number): string {
    const periodo = periodos.find((p) => p.id === id);
    return periodo ? periodo.descricao : 'Não informado';
  }

  function validar(dados: FormTcc): ErrosTcc {
    const novosErros: ErrosTcc = {};

    if (!dados.titulo.trim()) {
      novosErros.titulo = 'Informe o título';
    }

    if (!dados.resumo.trim()) {
      novosErros.resumo = 'Informe o resumo';
    }

    if (!dados.palavrasChave.trim()) {
      novosErros.palavrasChave = 'Informe as palavras-chave';
    }

    if (dados.orientadorId === '') {
      novosErros.orientadorId = 'Selecione o orientador';
    }

    if (
      dados.coorientadorId !== '' &&
      dados.coorientadorId === dados.orientadorId
    ) {
      novosErros.coorientadorId =
        'O coorientador deve ser diferente do orientador';
    }

    if (dados.periodoId === '') {
      novosErros.periodoId = 'Selecione o período';
    }

    return novosErros;
  }

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novosErros = validar(form);
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;
    if (!aluno) return;

    setErroForm('');
    setSucesso('');

    try {
      const existentes = await tccService.listarPorAluno(aluno.id);
      if (existentes.length > 0) {
        setErroForm('Você já possui um TCC cadastrado.');
        setTcc(existentes[0]);
        return;
      }

      const novo = await tccService.criar({
        alunoId: aluno.id,
        orientadorId: Number(form.orientadorId),
        coorientadorId:
          form.coorientadorId === '' ? null : Number(form.coorientadorId),
        periodoId: Number(form.periodoId),
        titulo: form.titulo.trim(),
        resumo: form.resumo.trim(),
        palavrasChave: form.palavrasChave.trim(),
        status: 'EM_ANDAMENTO',
        criadoEm: new Date().toISOString(),
      });

      setTcc(novo);
      setSucesso('TCC cadastrado com sucesso');
    } catch {
      setErroForm('Não foi possível cadastrar o TCC.');
    }
  }

  return (
    <div className="py-4">
      <h2 className="mb-3">Meu TCC</h2>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : tcc ? (
        <>
          <Card title={tcc.titulo}>
            <div className="mb-3">
              <Badge variant={corStatusTcc(tcc.status)}>{tcc.status}</Badge>
            </div>
            <p>
              <strong>Resumo:</strong> {tcc.resumo}
            </p>
            <p>
              <strong>Palavras-chave:</strong> {tcc.palavrasChave}
            </p>
            <p>
              <strong>Orientador:</strong> {nomeProfessor(tcc.orientadorId)}
            </p>
            <p>
              <strong>Coorientador:</strong> {nomeProfessor(tcc.coorientadorId)}
            </p>
            <p>
              <strong>Período:</strong> {descricaoPeriodo(tcc.periodoId)}
            </p>
            <p className="mb-0">
              <strong>Cadastrado em:</strong>{' '}
              {new Date(tcc.criadoEm).toLocaleString('pt-BR')}
            </p>
          </Card>

          <h4 className="mt-4">Bancas</h4>
          <Table
            data={bancas}
            columns={[
              {
                header: 'Data e hora',
                render: (b) =>
                  new Date(b.dataHoraInicio).toLocaleString('pt-BR'),
              },
              { header: 'Modalidade', render: (b) => b.modalidade },
              {
                header: 'Status',
                render: (b) => (
                  <Badge variant={corStatusBanca(b.status)}>{b.status}</Badge>
                ),
              },
              {
                header: 'Nota final',
                render: (b) =>
                  b.notaFinal !== undefined ? b.notaFinal.toFixed(2) : '—',
              },
              {
                header: 'Resultado',
                render: (b) =>
                  b.resultado ? (
                    <Badge variant={corStatusTcc(b.resultado)}>
                      {b.resultado}
                    </Badge>
                  ) : (
                    '—'
                  ),
              },
              {
                header: 'Ata',
                render: (b) =>
                  b.status === 'REALIZADA' ? (
                    <Link to={`/ata/${b.id}`}>Ver ata</Link>
                  ) : (
                    '—'
                  ),
              },
            ]}
          />
        </>
      ) : (
        <>
          <Alert variant="info">Você ainda não cadastrou seu TCC.</Alert>

          <form onSubmit={salvar}>
            <Input
              label="Título"
              name="titulo"
              value={form.titulo}
              onChange={(e) => setForm({ ...form, titulo: e.target.value })}
              error={erros.titulo}
            />

            <TextArea
              label="Resumo"
              name="resumo"
              value={form.resumo}
              onChange={(e) => setForm({ ...form, resumo: e.target.value })}
              error={erros.resumo}
            />

            <Input
              label="Palavras-chave"
              name="palavrasChave"
              placeholder="separadas por vírgula"
              value={form.palavrasChave}
              onChange={(e) =>
                setForm({ ...form, palavrasChave: e.target.value })
              }
              error={erros.palavrasChave}
            />

            <Select
              label="Orientador"
              name="orientadorId"
              value={form.orientadorId}
              onChange={(e) =>
                setForm({
                  ...form,
                  orientadorId: e.target.value,
                  coorientadorId: '',
                })
              }
              options={professores.map((p) => ({
                value: p.id,
                label: p.usuario.nome,
              }))}
              error={erros.orientadorId}
            />

            <Select
              label="Coorientador (opcional)"
              name="coorientadorId"
              value={form.coorientadorId}
              onChange={(e) =>
                setForm({ ...form, coorientadorId: e.target.value })
              }
              options={professores
                .filter((p) => p.id !== Number(form.orientadorId))
                .map((p) => ({
                  value: p.id,
                  label: p.usuario.nome,
                }))}
              error={erros.coorientadorId}
            />

            <Select
              label="Período"
              name="periodoId"
              value={form.periodoId}
              onChange={(e) => setForm({ ...form, periodoId: e.target.value })}
              options={periodos.map((p) => ({
                value: p.id,
                label: p.descricao,
              }))}
              error={erros.periodoId}
            />

            {erroForm && <Alert variant="danger">{erroForm}</Alert>}

            <Button type="submit">Cadastrar TCC</Button>
          </form>
        </>
      )}
    </div>
  );
}