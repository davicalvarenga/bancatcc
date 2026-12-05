import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Aluno } from '../models/Aluno';
import {
  corStatusArquivo,
  tamanhoEmMb,
  type ArquivoTcc,
} from '../models/ArquivoTcc';
import { corStatusBanca, type Banca } from '../models/Banca';
import type { MembroBanca } from '../models/MembroBanca';
import type { Periodo } from '../models/Periodo';
import type { ProfessorComUsuario } from '../models/Professor';
import type { Sala } from '../models/Sala';
import { corStatusTcc, type Tcc } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { arquivoService } from '../services/arquivoService';
import { authService } from '../services/authService';
import { bancaService } from '../services/bancaService';
import { membroBancaService } from '../services/membroBancaService';
import { periodoService } from '../services/periodoService';
import { professorService } from '../services/professorService';
import { salaService } from '../services/salaService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import CabecalhoPagina from '../components/CabecalhoPagina';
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

interface Etapa {
  rotulo: string;
  detalhe: string;
  feita: boolean;
}

// A banca "ativa" é a mais recente que não foi cancelada.
function escolherBancaAtiva(lista: Banca[]): Banca | null {
  const validas = lista
    .filter((b) => b.status !== 'CANCELADA')
    .sort((a, b) => b.dataHoraInicio.localeCompare(a.dataHoraInicio));
  return validas[0] ?? null;
}

const DIAS_SEMANA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

// "2026-12-10T14:00:00" -> "10.12"
function diaMes(dataIso: string): string {
  const d = new Date(dataIso);
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return `${dia}.${mes}`;
}

// "2026-12-10T14:00:00" -> "14H00"
function hora(dataIso: string): string {
  const d = new Date(dataIso);
  return `${String(d.getHours()).padStart(2, '0')}H${String(d.getMinutes()).padStart(2, '0')}`;
}

function horaFim(banca: Banca): string {
  const fim = new Date(
    new Date(banca.dataHoraInicio).getTime() + banca.duracaoMinutos * 60000
  );
  return `${String(fim.getHours()).padStart(2, '0')}H${String(fim.getMinutes()).padStart(2, '0')}`;
}

function textoContagem(dataIso: string): string {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const dia = new Date(dataIso);
  dia.setHours(0, 0, 0, 0);
  const dias = Math.round((dia.getTime() - hoje.getTime()) / 86400000);

  if (dias > 1) return `FALTAM ${dias} DIAS`;
  if (dias === 1) return 'É AMANHÃ';
  if (dias === 0) return 'É HOJE';
  return 'JÁ ACONTECEU';
}

const STATUS_COM_RESULTADO = [
  'APROVADO',
  'APROVADO_COM_RESSALVAS',
  'REPROVADO',
  'CONCLUIDO',
];

function montarEtapas(
  tcc: Tcc,
  arquivos: ArquivoTcc[],
  banca: Banca | null,
  periodo: Periodo | undefined
): Etapa[] {
  const ultima = arquivos[arquivos.length - 1];
  const aprovado = arquivos.some((a) => a.status === 'APROVADO_ORIENTADOR');
  const temResultado = STATUS_COM_RESULTADO.includes(tcc.status);

  return [
    { rotulo: 'Cadastro', detalhe: diaMes(tcc.criadoEm), feita: true },
    {
      rotulo: 'PDF pré-banca',
      detalhe: ultima
        ? `V${ultima.versao} · ${diaMes(ultima.enviadoEm)}`
        : 'ENVIE O PDF',
      feita: arquivos.length > 0,
    },
    {
      rotulo: 'Aprovação do orientador',
      detalhe: aprovado ? 'APROVADO' : ultima ? ultima.status : 'AGUARDANDO',
      feita: aprovado,
    },
    {
      rotulo: tcc.status === 'AGENDADO' ? 'Banca agendada' : 'Banca',
      detalhe: banca
        ? `${diaMes(banca.dataHoraInicio)} · ${hora(banca.dataHoraInicio)}`
        : 'SOLICITE A BANCA',
      feita: temResultado,
    },
    {
      rotulo: 'Avaliação e ata',
      detalhe: temResultado ? tcc.status : 'APÓS A BANCA',
      feita: temResultado,
    },
    {
      rotulo: 'Versão final',
      detalhe: periodo
        ? `ATÉ ${diaMes(`${periodo.prazoEnvioVersaoFinal}T00:00:00`)}`
        : 'APÓS A BANCA',
      feita: tcc.status === 'CONCLUIDO',
    },
  ];
}

export default function PainelAluno() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [tcc, setTcc] = useState<Tcc | null>(null);
  const [bancas, setBancas] = useState<Banca[]>([]);
  const [professores, setProfessores] = useState<ProfessorComUsuario[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [arquivos, setArquivos] = useState<ArquivoTcc[]>([]);
  const [sala, setSala] = useState<Sala | null>(null);
  const [membros, setMembros] = useState<MembroBanca[]>([]);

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
        const [listaBancas, listaArquivos] = await Promise.all([
          bancaService.listarPorTcc(tccs[0].id),
          arquivoService.listarPorTcc(tccs[0].id),
        ]);
        setBancas(listaBancas);
        setArquivos(
          [...listaArquivos].sort((a, b) => a.versao - b.versao)
        );

        const ativa = escolherBancaAtiva(listaBancas);
        if (ativa) {
          const [listaMembros, salaAtiva] = await Promise.all([
            membroBancaService.listarPorBanca(ativa.id),
            ativa.salaId !== undefined
              ? salaService.buscarPorId(ativa.salaId)
              : Promise.resolve(null),
          ]);
          setMembros(listaMembros);
          setSala(salaAtiva);
        }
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

    if (!dados.palavrasChave.split(',').some((p) => p.trim())) {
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
        palavrasChave: form.palavrasChave
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
          .join(', '),
        status: 'EM_ANDAMENTO',
        criadoEm: new Date().toISOString(),
      });

      setTcc(novo);
      setSucesso('TCC cadastrado com sucesso');
    } catch {
      setErroForm('Não foi possível cadastrar o TCC.');
    }
  }

  const bancaAtiva = escolherBancaAtiva(bancas);
  const periodoTcc = tcc
    ? periodos.find((p) => p.id === tcc.periodoId)
    : undefined;
  const etapas = tcc
    ? montarEtapas(tcc, arquivos, bancaAtiva, periodoTcc)
    : [];
  const indiceAtual = etapas.findIndex((e) => !e.feita);

  function nomeMembro(professorId: number): string {
    return (
      professores.find((p) => p.id === professorId)?.usuario.nome ??
      'Professor não encontrado'
    );
  }

  return (
    <div>
      {sucesso && <Alert variant="success">{sucesso}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : tcc ? (
        <div className="d-flex flex-column gap-4">
          <section className="d-flex flex-wrap gap-4 align-items-stretch">
            <div
              className="d-flex flex-column justify-content-center gap-3 flex-grow-1"
              style={{ flexBasis: 520, minWidth: 0 }}
            >
              <div className="d-flex flex-wrap align-items-center gap-2">
                <span className="bt-sobretitulo">
                  TCC #{tcc.id} · PERÍODO {descricaoPeriodo(tcc.periodoId)}
                </span>
                <Badge variant={corStatusTcc(tcc.status)}>{tcc.status}</Badge>
              </div>
              <h1 className="bt-titulo-pagina">{tcc.titulo}</h1>
              <p className="mb-0">
                Orientação de <strong>{nomeProfessor(tcc.orientadorId)}</strong>
                {tcc.coorientadorId !== null && (
                  <>
                    , coorientação de{' '}
                    <strong>{nomeProfessor(tcc.coorientadorId)}</strong>
                  </>
                )}
              </p>
            </div>

            {bancaAtiva ? (
              <aside
                className="bt-ingresso d-flex flex-column"
                style={{ flex: '0 1 380px', minWidth: 0 }}
                aria-label="Sua banca"
              >
                <div className="p-4 d-flex flex-column gap-2">
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <span className="bt-rotulo">SUA BANCA</span>
                    <span className="bt-chip-limao">
                      {bancaAtiva.status === 'REALIZADA'
                        ? 'BANCA REALIZADA'
                        : textoContagem(bancaAtiva.dataHoraInicio)}
                    </span>
                  </div>
                  <span className="bt-ingresso-data">
                    {diaMes(bancaAtiva.dataHoraInicio)}
                  </span>
                  <span className="bt-mono">
                    {DIAS_SEMANA[new Date(bancaAtiva.dataHoraInicio).getDay()]}{' '}
                    · {hora(bancaAtiva.dataHoraInicio)} às{' '}
                    {horaFim(bancaAtiva)}
                  </span>
                </div>
                <div className="bt-ingresso-rodape px-4 py-3 row g-2 m-0 bt-mono small">
                  <div className="col-6 d-flex flex-column">
                    <small>LOCAL</small>
                    <strong>
                      {sala
                        ? `${sala.nome} / ${sala.bloco}`.toUpperCase()
                        : 'REMOTA'}
                    </strong>
                  </div>
                  <div className="col-6 d-flex flex-column">
                    <small>STATUS</small>
                    <strong>{bancaAtiva.status}</strong>
                  </div>
                </div>
              </aside>
            ) : (
              <aside
                className="bt-caixa d-flex flex-column justify-content-center gap-2"
                style={{ flex: '0 1 380px', minWidth: 0 }}
              >
                <span className="bt-rotulo">SUA BANCA</span>
                <p className="mb-2">Você ainda não tem banca marcada.</p>
                {tcc.status === 'APTO_BANCA' ? (
                  <Link to="/solicitar-banca" className="btn btn-primary">
                    Solicitar banca
                  </Link>
                ) : (
                  <p className="small text-muted mb-0">
                    A banca pode ser solicitada depois que o orientador aprovar
                    a versão pré-banca.
                  </p>
                )}
              </aside>
            )}
          </section>

          <div className="d-flex flex-wrap gap-4 align-items-start">
            <section
              aria-label="Trilha do TCC"
              style={{ flex: '0 1 280px', minWidth: 0 }}
            >
              <h2 className="bt-rotulo mb-3">Trilha</h2>
              <ol className="bt-trilha">
                {etapas.map((etapa, i) => (
                  <li
                    key={etapa.rotulo}
                    className={
                      etapa.feita ? 'feito' : i === indiceAtual ? 'atual' : ''
                    }
                    aria-current={i === indiceAtual ? 'step' : undefined}
                  >
                    <span className="bt-trilha-marca">
                      {etapa.feita ? '✓' : String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="bt-trilha-texto">
                      <span className="fw-semibold">{etapa.rotulo}</span>
                      <span className="bt-mono small">{etapa.detalhe}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            <div
              className="flex-grow-1"
              style={{
                flexBasis: 600,
                minWidth: 0,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '1.5rem',
              }}
            >
              <section className="bt-caixa d-flex flex-column gap-2">
                <h2 className="bt-rotulo mb-1">Banca examinadora</h2>
                {membros.length === 0 ? (
                  <p className="text-muted mb-0">
                    Os membros aparecem aqui quando a banca for marcada.
                  </p>
                ) : (
                  membros.map((m) => (
                    <div
                      key={m.id}
                      className="d-flex align-items-center gap-2 py-2 border-top"
                    >
                      <span className="flex-grow-1 fw-semibold">
                        {nomeMembro(m.professorId)}
                      </span>
                      <span className="bt-tag">{m.papel}</span>
                      <span className="bt-mono small text-muted">
                        {m.statusConvite}
                      </span>
                    </div>
                  ))
                )}
              </section>

              <section className="bt-caixa d-flex flex-column gap-3">
                <div className="d-flex justify-content-between align-items-center gap-2">
                  <h2 className="bt-rotulo mb-0">Versões do PDF</h2>
                  <Link to="/envio-pdf" className="fw-semibold small">
                    + Nova versão
                  </Link>
                </div>
                {arquivos.length === 0 ? (
                  <p className="text-muted mb-0">Nenhuma versão enviada.</p>
                ) : (
                  [...arquivos].reverse().map((a) => (
                    <div
                      key={a.id}
                      className="d-flex gap-3 align-items-start p-3 rounded"
                      style={{ background: 'var(--bt-fundo)' }}
                    >
                      <span
                        className="fw-bold"
                        style={{
                          fontFamily: 'var(--bt-fonte-titulo)',
                          fontSize: 28,
                          lineHeight: 1,
                        }}
                      >
                        v{a.versao}
                      </span>
                      <div className="flex-grow-1" style={{ minWidth: 0 }}>
                        <div className="fw-semibold small text-break">
                          {a.nomeOriginal}
                        </div>
                        <div className="bt-mono small text-muted">
                          {tamanhoEmMb(a.tamanhoBytes)} ·{' '}
                          {diaMes(a.enviadoEm)} {hora(a.enviadoEm)}
                        </div>
                        {a.observacaoAluno && (
                          <div className="small mt-1 text-muted">
                            Você: "{a.observacaoAluno}"
                          </div>
                        )}
                        {a.observacao && (
                          <div className="small mt-1">
                            Orientador: "{a.observacao}"
                          </div>
                        )}
                      </div>
                      <Badge variant={corStatusArquivo(a.status)}>
                        {a.status}
                      </Badge>
                    </div>
                  ))
                )}
              </section>

              {periodoTcc && (
                <section className="bt-caixa-escura d-flex flex-column gap-2">
                  <h2
                    className="bt-rotulo mb-1"
                    style={{ color: 'var(--bt-limao)' }}
                  >
                    Prazos {periodoTcc.descricao}
                  </h2>
                  <div className="d-flex justify-content-between gap-2">
                    <span>Pré-banca</span>
                    <strong className="bt-mono">
                      {diaMes(`${periodoTcc.prazoEnvioPreBanca}T00:00:00`)}
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between gap-2">
                    <span>Agendamento</span>
                    <strong className="bt-mono">
                      {diaMes(`${periodoTcc.inicioAgendamento}T00:00:00`)} a{' '}
                      {diaMes(`${periodoTcc.fimAgendamento}T00:00:00`)}
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between gap-2">
                    <span>Versão final</span>
                    <strong className="bt-mono">
                      {diaMes(`${periodoTcc.prazoEnvioVersaoFinal}T00:00:00`)}
                    </strong>
                  </div>
                </section>
              )}

              <section className="bt-caixa d-flex flex-column gap-2">
                <h2 className="bt-rotulo mb-1">Resumo</h2>
                <p className="mb-2">{tcc.resumo}</p>
                <div className="d-flex flex-wrap gap-2">
                  {tcc.palavrasChave
                    .split(',')
                    .map((p) => p.trim())
                    .filter((p) => p !== '')
                    .map((p) => (
                      <span key={p} className="bt-tag">
                        #{p.toLowerCase().replace(/\s+/g, '-')}
                      </span>
                    ))}
                </div>
              </section>
            </div>
          </div>

          <section>
            <h2 className="bt-rotulo mb-3">Histórico de bancas</h2>
            <Table
              data={bancas}
              columns={[
                {
                  header: 'Data e hora',
                  render: (b) => (
                    <span className="bt-mono fw-bold">
                      {new Date(b.dataHoraInicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  ),
                },
                { header: 'Modalidade', render: (b) => b.modalidade },
                {
                  header: 'Status',
                  render: (b) => (
                    <Badge variant={corStatusBanca(b.status)}>
                      {b.status}
                    </Badge>
                  ),
                },
                {
                  header: 'Nota final',
                  render: (b) =>
                    b.notaFinal !== undefined ? b.notaFinal.toFixed(2) : '-',
                },
                {
                  header: 'Resultado',
                  render: (b) =>
                    b.resultado ? (
                      <Badge variant={corStatusTcc(b.resultado)}>
                        {b.resultado}
                      </Badge>
                    ) : (
                      '-'
                    ),
                },
                {
                  header: 'Ata',
                  render: (b) =>
                    b.status === 'REALIZADA' ? (
                      <Link to={`/ata/${b.id}`}>Ver ata</Link>
                    ) : (
                      '-'
                    ),
                },
              ]}
            />
          </section>
        </div>
      ) : (
        <>
          <CabecalhoPagina sobretitulo="ALUNO · CADASTRO DO TCC" titulo="Meu TCC" />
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