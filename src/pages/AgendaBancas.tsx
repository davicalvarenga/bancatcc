import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  corStatusBanca,
  haConflito,
  validarDiaDaBanca,
  type Banca,
  type BancaDetalhada,
  type StatusBanca,
} from '../models/Banca';
import {
  corStatusConvite,
  pendenciaConvites,
  type MembroBanca,
} from '../models/MembroBanca';
import type { Periodo } from '../models/Periodo';
import type { ProfessorComUsuario } from '../models/Professor';
import type { Sala } from '../models/Sala';
import { bancaService } from '../services/bancaService';
import { membroBancaService } from '../services/membroBancaService';
import { notificacaoService } from '../services/notificacaoService';
import { periodoService } from '../services/periodoService';
import { professorService } from '../services/professorService';
import { salaService } from '../services/salaService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Select from '../components/Select';
import Table from '../components/Table';

function formatarData(dataIso: string): string {
  return dataIso.split('-').reverse().join('/');
}

interface FormReagendar {
  dataHoraInicio: string;
  duracaoMinutos: string;
  salaId: string;
}

const vazio: FormReagendar = {
  dataHoraInicio: '',
  duracaoMinutos: '',
  salaId: '',
};

type ErrosReagendar = Partial<Record<keyof FormReagendar, string>>;

const STATUS_INDICADORES: StatusBanca[] = [
  'SOLICITADA',
  'CONFIRMADA',
  'REAGENDADA',
  'REALIZADA',
  'CANCELADA',
];

// Sábado entra no quadro porque bancas são permitidas até 12h (validarDiaDaBanca).
const DIAS_SEMANA = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const ALTURA_HORA = 96; // pixels de cada hora na grade

// Segunda-feira 00:00 da semana da data informada.
function inicioDaSemana(data: Date): Date {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  const diaSemana = d.getDay(); // 0 = domingo
  const diferenca = diaSemana === 0 ? -6 : 1 - diaSemana;
  d.setDate(d.getDate() + diferenca);
  return d;
}

function somarDias(data: Date, dias: number): Date {
  const d = new Date(data);
  d.setDate(d.getDate() + dias);
  return d;
}

function mesmoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0');
}

function diaMes(d: Date): string {
  return `${doisDigitos(d.getDate())}.${doisDigitos(d.getMonth() + 1)}`;
}

function horaMinuto(d: Date): string {
  return `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;
}

function fimDaBanca(b: Banca): Date {
  return new Date(new Date(b.dataHoraInicio).getTime() + b.duracaoMinutos * 60000);
}

interface BlocoPosicionado {
  banca: BancaDetalhada;
  coluna: number;
  totalColunas: number;
}

// Distribui bancas que se sobrepõem no mesmo dia em colunas lado a lado.
function posicionarBlocos(lista: BancaDetalhada[]): BlocoPosicionado[] {
  const ordenadas = [...lista].sort((a, b) =>
    a.dataHoraInicio.localeCompare(b.dataHoraInicio)
  );
  const fimPorColuna: number[] = [];
  const resultado: BlocoPosicionado[] = [];

  for (const banca of ordenadas) {
    const inicio = new Date(banca.dataHoraInicio).getTime();
    let coluna = fimPorColuna.findIndex((fim) => fim <= inicio);
    if (coluna === -1) {
      coluna = fimPorColuna.length;
      fimPorColuna.push(0);
    }
    fimPorColuna[coluna] = fimDaBanca(banca).getTime();
    resultado.push({ banca, coluna, totalColunas: 0 });
  }

  return resultado.map((r) => ({ ...r, totalColunas: fimPorColuna.length }));
}

export default function AgendaBancas() {
  const navigate = useNavigate();

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [bancas, setBancas] = useState<BancaDetalhada[]>([]);
  const [salas, setSalas] = useState<Sala[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [filtro, setFiltro] = useState('TODAS');
  const [professores, setProfessores] = useState<ProfessorComUsuario[]>([]);
  const [semana, setSemana] = useState<Date | null>(null);
  const [selecionadaId, setSelecionadaId] = useState<number | null>(null);
  const [membros, setMembros] = useState<MembroBanca[]>([]);

  const [editando, setEditando] = useState<BancaDetalhada | null>(null);
  const [form, setForm] = useState<FormReagendar>(vazio);
  const [erros, setErros] = useState<ErrosReagendar>({});
  const [erroModal, setErroModal] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const [listaBancas, listaSalas, listaPeriodos, listaProfessores] =
        await Promise.all([
          bancaService.listarDetalhado(),
          salaService.listar(),
          periodoService.listar(),
          professorService.listarComUsuario(),
        ]);

      setBancas(listaBancas);
      setSalas(listaSalas);
      setPeriodos(listaPeriodos);
      setProfessores(listaProfessores);
    } catch {
      setErro(
        'Não foi possível carregar a agenda de bancas. A API está rodando?'
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  useEffect(() => {
    if (selecionadaId === null) {
      setMembros([]);
      return;
    }
    membroBancaService
      .listarPorBanca(selecionadaId)
      .then(setMembros)
      .catch(() => setMembros([]));
  }, [selecionadaId]);

  const bancasFiltradas =
    filtro === 'TODAS' || filtro === ''
      ? bancas
      : bancas.filter((b) => b.status === filtro);

  // Semana exibida: a escolhida pelo usuário, senão a da próxima banca ativa, senão a atual.
  const proximaAtiva = bancas.find(
    (b) =>
      b.status !== 'CANCELADA' &&
      fimDaBanca(b).getTime() >= Date.now()
  );
  const inicioSemana =
    semana ??
    inicioDaSemana(
      proximaAtiva ? new Date(proximaAtiva.dataHoraInicio) : new Date()
    );
  const diasDaSemana = DIAS_SEMANA.map((_, i) => somarDias(inicioSemana, i));
  const fimSemana = somarDias(inicioSemana, DIAS_SEMANA.length);

  // Canceladas só aparecem no quadro quando o filtro CANCELADA está ativo,
  // para não espremer as bancas válidas do mesmo horário.
  const bancasDaSemana = bancasFiltradas.filter((b) => {
    const inicio = new Date(b.dataHoraInicio);
    if (b.status === 'CANCELADA' && filtro !== 'CANCELADA') return false;
    return inicio >= inicioSemana && inicio < fimSemana;
  });

  let horaInicial = 13;
  let horaFinal = 17;
  for (const b of bancasDaSemana) {
    const inicio = new Date(b.dataHoraInicio);
    const fim = fimDaBanca(b);
    horaInicial = Math.min(horaInicial, inicio.getHours());
    horaFinal = Math.max(
      horaFinal,
      fim.getMinutes() > 0 ? fim.getHours() + 1 : fim.getHours()
    );
  }
  const horas = Array.from(
    { length: horaFinal - horaInicial },
    (_, i) => horaInicial + i
  );

  // A banca aberta no painel respeita o filtro: uma banca escondida pelo
  // filtro não fica selecionada.
  const selecionada =
    bancasFiltradas.find((b) => b.id === selecionadaId) ??
    bancasDaSemana.find(
      (b) => b.status !== 'CANCELADA' || filtro === 'CANCELADA'
    ) ??
    null;

  const temConflito =
    selecionada !== null &&
    selecionada.status !== 'CANCELADA' &&
    haConflito(selecionada, bancas, selecionada.id);

  function nomeProfessor(professorId: number): string {
    return (
      professores.find((p) => p.id === professorId)?.usuario.nome ??
      'Professor não encontrado'
    );
  }

  function selecionar(b: BancaDetalhada) {
    setSelecionadaId(b.id);
  }

  const idPainel = selecionada?.id ?? null;
  useEffect(() => {
    if (idPainel !== null && idPainel !== selecionadaId) {
      setSelecionadaId(idPainel);
    }
  }, [idPainel, selecionadaId]);

  function mudarSemana(dias: number) {
    setSemana(somarDias(inicioSemana, dias));
    setSelecionadaId(null);
  }

  // Leva o quadro até a semana da banca e abre os detalhes dela.
  function irParaBanca(b: BancaDetalhada) {
    setSemana(inicioDaSemana(new Date(b.dataHoraInicio)));
    setSelecionadaId(b.id);
  }

  // Filtra por status. Se a semana atual não tiver nenhuma banca do status,
  // o quadro pula para a próxima (ou a mais recente) que tiver.
  function filtrar(status: string) {
    const novoFiltro = filtro === status ? 'TODAS' : status;
    setFiltro(novoFiltro);
    setSelecionadaId(null);
    if (novoFiltro === 'TODAS') return;

    const doStatus = bancas.filter((b) => b.status === novoFiltro);
    const temNaSemana = doStatus.some((b) => {
      const inicio = new Date(b.dataHoraInicio);
      return inicio >= inicioSemana && inicio < fimSemana;
    });
    if (temNaSemana || doStatus.length === 0) return;

    const alvo =
      doStatus.find((b) => fimDaBanca(b).getTime() >= Date.now()) ??
      doStatus[doStatus.length - 1];
    irParaBanca(alvo);
  }

  const pendenciaSelecionada = pendenciaConvites(membros);

  const precisaSala =
    editando !== null &&
    (editando.modalidade === 'PRESENCIAL' || editando.modalidade === 'HIBRIDA');

  // Avisa os professores da banca (menos quem recusou o convite). Uma
  // gravação por vez: o JSON Server com --watch pode cair com várias
  // escritas simultâneas no db.json.
  async function notificarMembros(bancaId: number, mensagem: string) {
    const membrosBanca = await membroBancaService.listarPorBanca(bancaId);
    for (const m of membrosBanca) {
      if (m.statusConvite === 'RECUSADO') continue;
      const usuarioId = professores.find(
        (p) => p.id === m.professorId
      )?.usuarioId;
      if (usuarioId !== undefined) {
        await notificacaoService.notificar(
          usuarioId,
          bancaId,
          'AGENDAMENTO',
          mensagem
        );
      }
    }
  }

  async function confirmar(b: BancaDetalhada) {
    setErroAcao('');
    setSucesso('');

    try {
      const pendencia = pendenciaConvites(
        await membroBancaService.listarPorBanca(b.id)
      );
      if (pendencia) {
        setErroAcao(pendencia);
        return;
      }

      await bancaService.atualizar(b.id, { status: 'CONFIRMADA' });
      await tccService.atualizar(b.tccId, { status: 'AGENDADO' });
      const data = new Date(b.dataHoraInicio).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
      await notificacaoService.notificarAlunoDoTcc(
        b.tccId,
        b.id,
        'AGENDAMENTO',
        `Sua banca foi confirmada para ${data}.`
      );
      await notificarMembros(
        b.id,
        `A banca do TCC "${b.tcc.titulo}" foi confirmada para ${data}.`
      );
      setSucesso('Banca confirmada');
      await carregar();
    } catch {
      setErroAcao('Não foi possível confirmar a banca.');
    }
  }

  async function cancelar(b: BancaDetalhada) {
    if (!window.confirm(`Cancelar a banca do TCC "${b.tcc.titulo}"?`)) return;

    setErroAcao('');
    setSucesso('');

    try {
      await bancaService.atualizar(b.id, { status: 'CANCELADA' });
      await tccService.atualizar(b.tccId, { status: 'APTO_BANCA' });
      await notificacaoService.notificarAlunoDoTcc(
        b.tccId,
        b.id,
        'AGENDAMENTO',
        'Sua banca foi cancelada pela coordenação.'
      );
      await notificarMembros(
        b.id,
        `A banca do TCC "${b.tcc.titulo}" foi cancelada pela coordenação.`
      );
      setSucesso('Banca cancelada');
      await carregar();
    } catch {
      setErroAcao('Não foi possível cancelar a banca.');
    }
  }

  function abrirReagendar(b: BancaDetalhada) {
    setForm({
      dataHoraInicio: b.dataHoraInicio.slice(0, 16),
      duracaoMinutos: String(b.duracaoMinutos),
      salaId: b.salaId === undefined ? '' : String(b.salaId),
    });
    setEditando(b);
    setErros({});
    setErroModal('');
    setErroAcao('');
    setSucesso('');
  }

  function validar(dados: FormReagendar): ErrosReagendar {
    const novosErros: ErrosReagendar = {};
    const periodo = periodos.find((p) => p.id === editando?.tcc.periodoId);

    if (!dados.dataHoraInicio.trim()) {
      novosErros.dataHoraInicio = 'Informe a data e hora';
    } else if (new Date(dados.dataHoraInicio).getTime() < Date.now()) {
      novosErros.dataHoraInicio = 'A data não pode estar no passado';
    } else if (periodo) {
      const dia = dados.dataHoraInicio.slice(0, 10);
      if (dia < periodo.inicioAgendamento || dia > periodo.fimAgendamento) {
        novosErros.dataHoraInicio = `A data deve estar entre ${formatarData(periodo.inicioAgendamento)} e ${formatarData(periodo.fimAgendamento)}`;
      }
    }

    const duracao = Number(dados.duracaoMinutos);
    if (
      !dados.duracaoMinutos.trim() ||
      !Number.isInteger(duracao) ||
      duracao <= 0
    ) {
      novosErros.duracaoMinutos = 'Informe uma duração inteira maior que zero';
    }

    if (!novosErros.dataHoraInicio && !novosErros.duracaoMinutos) {
      const erroDia = validarDiaDaBanca(dados.dataHoraInicio, duracao);
      if (erroDia) novosErros.dataHoraInicio = erroDia;
    }

    if (precisaSala && dados.salaId === '') {
      novosErros.salaId = 'Selecione a sala';
    }

    return novosErros;
  }

  async function salvarReagendamento(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novosErros = validar(form);
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0 || editando === null) return;

    setErroModal('');
    setSalvando(true);

    try {
      const dataHoraInicio = `${form.dataHoraInicio}:00`;
      const duracaoMinutos = Number(form.duracaoMinutos);
      const dados: Partial<Banca> = {
        dataHoraInicio,
        duracaoMinutos,
        status: 'REAGENDADA',
      };

      if (precisaSala) {
        const salaId = Number(form.salaId);
        dados.salaId = salaId;
        const ocupadas = await bancaService.listarPorSala(salaId);
        if (
          haConflito(
            { salaId, dataHoraInicio, duracaoMinutos },
            ocupadas,
            editando.id
          )
        ) {
          setErros({ salaId: 'A sala já está reservada neste horário' });
          return;
        }
      }

      await bancaService.atualizar(editando.id, dados);
      const novaData = new Date(dataHoraInicio).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
      await notificacaoService.notificarAlunoDoTcc(
        editando.tccId,
        editando.id,
        'AGENDAMENTO',
        `Sua banca foi reagendada para ${novaData}.`
      );
      await notificarMembros(
        editando.id,
        `A banca do TCC "${editando.tcc.titulo}" foi reagendada para ${novaData}.`
      );
      setEditando(null);
      setSucesso('Banca reagendada com sucesso');
      await carregar();
    } catch {
      setErroModal('Não foi possível reagendar a banca.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-4">
      <section className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div className="d-flex flex-column gap-2">
          <span className="bt-sobretitulo">
            {periodos[0]
              ? `PERÍODO ${periodos[0].descricao} · AGENDAMENTO ${formatarData(periodos[0].inicioAgendamento)} A ${formatarData(periodos[0].fimAgendamento)}`
              : 'AGENDA DE BANCAS'}
          </span>
          <h1 className="bt-titulo-pagina">Quadro de defesas</h1>
        </div>
        <div className="d-flex align-items-center gap-2">
          <Button
            variant="outline-secondary"
            aria-label="Semana anterior"
            onClick={() => mudarSemana(-7)}
          >
            ‹
          </Button>
          <span className="bt-mono fw-bold px-2">
            {diaMes(diasDaSemana[0])} a {diaMes(diasDaSemana[diasDaSemana.length - 1])}
          </span>
          <Button
            variant="outline-secondary"
            aria-label="Próxima semana"
            onClick={() => mudarSemana(7)}
          >
            ›
          </Button>
        </div>
      </section>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}
      {erroAcao && <Alert variant="danger">{erroAcao}</Alert>}

      <section aria-label="Filtrar por status">
        <div className="bt-contadores">
          {STATUS_INDICADORES.map((status) => (
            <button
              key={status}
              type="button"
              className={`bt-contador ${filtro === status ? 'ativo' : ''}`.trim()}
              aria-pressed={filtro === status}
              onClick={() => filtrar(status)}
            >
              <span className="bt-rotulo">{status}S</span>
              <span className="bt-contador-numero">
                {doisDigitos(bancas.filter((b) => b.status === status).length)}
              </span>
            </button>
          ))}
        </div>
        {filtro !== 'TODAS' && (
          <button
            type="button"
            className="btn btn-link p-0 mt-2 small"
            onClick={() => setFiltro('TODAS')}
          >
            Mostrar todas
          </button>
        )}
      </section>

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <div className="d-flex flex-wrap gap-4 align-items-start">
          <section
            aria-label="Semana"
            className="bt-quadro"
            style={{ flex: '999 1 640px', minWidth: 0 }}
          >
            <div className="bt-quadro-grade">
              <div style={{ borderBottom: '2px solid var(--bt-tinta)' }} />
              {diasDaSemana.map((dia, i) => (
                <div
                  key={i}
                  className={`bt-quadro-cabeca ${mesmoDia(dia, new Date()) ? 'hoje' : ''}`.trim()}
                >
                  <div className="text-muted">{DIAS_SEMANA[i]}</div>
                  <div className="fs-5 fw-bold">{doisDigitos(dia.getDate())}</div>
                </div>
              ))}

              <div className="bt-quadro-horas">
                {horas.map((h) => (
                  <span key={h} style={{ height: ALTURA_HORA }}>
                    {doisDigitos(h)}H
                  </span>
                ))}
              </div>

              {diasDaSemana.map((dia, i) => {
                const doDia = bancasDaSemana.filter((b) =>
                  mesmoDia(new Date(b.dataHoraInicio), dia)
                );
                return (
                  <div
                    key={i}
                    className={`bt-quadro-dia ${mesmoDia(dia, new Date()) ? 'hoje' : ''}`.trim()}
                    style={
                      {
                        height: horas.length * ALTURA_HORA,
                        '--bt-hora': `${ALTURA_HORA}px`,
                      } as CSSProperties
                    }
                  >
                    {posicionarBlocos(doDia).map(
                      ({ banca, coluna, totalColunas }) => {
                        const inicio = new Date(banca.dataHoraInicio);
                        const topo =
                          (inicio.getHours() - horaInicial +
                            inicio.getMinutes() / 60) *
                          ALTURA_HORA;
                        const altura =
                          (banca.duracaoMinutos / 60) * ALTURA_HORA - 4;
                        const largura = 100 / totalColunas;
                        return (
                          <button
                            key={banca.id}
                            type="button"
                            className={`bt-bloco ${banca.status.toLowerCase()} ${selecionada?.id === banca.id ? 'selecionada' : ''}`.trim()}
                            style={{
                              top: topo + 2,
                              height: altura,
                              left: `calc(${coluna * largura}% + 6px)`,
                              width: `calc(${largura}% - 12px)`,
                              right: 'auto',
                            }}
                            onClick={() => selecionar(banca)}
                            aria-label={`Banca ${banca.id}, ${banca.status}, ${horaMinuto(inicio)}`}
                          >
                            <span className="bt-bloco-hora">
                              {horaMinuto(inicio).replace(':', 'H')}
                            </span>
                            {banca.sala && (
                              <span className="bt-bloco-hora">
                                {banca.sala.nome.toUpperCase()}
                              </span>
                            )}
                            <span className="bt-bloco-titulo">
                              {banca.status === 'CANCELADA'
                                ? 'CANCELADA'
                                : banca.tcc.titulo}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                );
              })}
            </div>
            {bancasDaSemana.length === 0 && (
              <p className="text-muted text-center py-3 mb-0 border-top">
                Nenhuma banca nesta semana.
              </p>
            )}
          </section>

          <aside
            aria-label="Banca selecionada"
            className="bt-caixa bt-sombra d-flex flex-column gap-3"
            style={{ flex: '1 1 340px', minWidth: 0 }}
          >
            {selecionada === null ? (
              <p className="text-muted mb-0">
                Selecione uma banca no quadro para ver os detalhes.
              </p>
            ) : (
              <>
                <div className="d-flex justify-content-between align-items-center gap-2">
                  <span className="bt-rotulo">Banca #{selecionada.id}</span>
                  <Badge variant={corStatusBanca(selecionada.status)}>
                    {selecionada.status}
                  </Badge>
                </div>
                <h2 className="fs-3 mb-0">{selecionada.tcc.titulo}</h2>
                <dl className="bt-dl">
                  <dt>QUANDO</dt>
                  <dd>
                    {new Date(selecionada.dataHoraInicio).toLocaleDateString('pt-BR')},{' '}
                    {horaMinuto(new Date(selecionada.dataHoraInicio))} às{' '}
                    {horaMinuto(fimDaBanca(selecionada))}
                  </dd>
                  <dt>ONDE</dt>
                  <dd>
                    {selecionada.sala
                      ? `${selecionada.sala.nome} · ${selecionada.sala.bloco}`
                      : selecionada.linkRemoto || 'Não informado'}{' '}
                    · {selecionada.modalidade}
                  </dd>
                  <dt>BANCA</dt>
                  <dd className="fw-normal">
                    {membros.length === 0 ? (
                      'Sem membros cadastrados'
                    ) : (
                      <span className="d-flex flex-column gap-2">
                        {membros.map((m) => (
                          <span key={m.id} className="d-flex flex-column">
                            <span>{nomeProfessor(m.professorId)}</span>
                            <span className="d-flex align-items-center gap-2 small text-muted">
                              {m.papel.toLowerCase()}
                              <Badge variant={corStatusConvite(m.statusConvite)}>
                                {m.statusConvite}
                              </Badge>
                            </span>
                          </span>
                        ))}
                      </span>
                    )}
                  </dd>
                </dl>

                {selecionada.status !== 'CANCELADA' &&
                  selecionada.salaId !== undefined &&
                  (temConflito ? (
                    <Alert variant="danger">
                      Conflito: a sala tem outra banca nesse horário.
                    </Alert>
                  ) : (
                    <Alert variant="success">
                      Sem conflito de sala nesse horário.
                    </Alert>
                  ))}

                {selecionada.status === 'REALIZADA' ? (
                  <Button
                    variant="outline-secondary"
                    onClick={() => navigate(`/ata/${selecionada.id}`)}
                  >
                    Ver ata
                  </Button>
                ) : selecionada.status !== 'CANCELADA' ? (
                  <div className="d-flex flex-wrap gap-2">
                    {selecionada.status !== 'CONFIRMADA' && pendenciaSelecionada && (
                      <p className="small text-muted w-100 mb-0">
                        {pendenciaSelecionada}
                      </p>
                    )}
                    {selecionada.status !== 'CONFIRMADA' && (
                      <Button
                        variant="success"
                        className="flex-fill"
                        disabled={pendenciaSelecionada !== ''}
                        onClick={() => confirmar(selecionada)}
                      >
                        Confirmar
                      </Button>
                    )}
                    <Button
                      variant="dark"
                      className="flex-fill"
                      onClick={() => abrirReagendar(selecionada)}
                    >
                      Reagendar
                    </Button>
                    <Button
                      variant="danger"
                      className="flex-fill"
                      onClick={() => cancelar(selecionada)}
                    >
                      Cancelar
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </aside>
        </div>
      )}

      {!carregando && !erro && (
        <section aria-label="Lista de bancas">
          <div className="d-flex flex-wrap align-items-baseline justify-content-between gap-2 mb-3">
            <h2 className="bt-rotulo mb-0">
              {filtro === 'TODAS'
                ? 'Todas as bancas'
                : `Bancas com status ${filtro}`}
            </h2>
            <span className="bt-mono small text-muted">
              {bancasFiltradas.length} registro(s)
            </span>
          </div>
          <Table
            data={bancasFiltradas}
            columns={[
              {
                header: 'Data e hora',
                render: (b) => (
                  <span className="bt-mono fw-bold">
                    {new Date(b.dataHoraInicio).toLocaleString('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                ),
              },
              { header: 'TCC', render: (b) => b.tcc.titulo },
              {
                header: 'Local',
                render: (b) =>
                  b.sala
                    ? `${b.sala.nome} · ${b.sala.bloco}`
                    : b.linkRemoto || b.modalidade,
              },
              {
                header: 'Status',
                render: (b) => (
                  <Badge variant={corStatusBanca(b.status)}>{b.status}</Badge>
                ),
              },
            ]}
            renderActions={(b) => (
              <Button
                size="sm"
                variant={selecionada?.id === b.id ? 'dark' : 'outline-secondary'}
                onClick={() => irParaBanca(b)}
              >
                Ver no quadro
              </Button>
            )}
          />
        </section>
      )}

      <Modal
        show={editando !== null}
        title="Reagendar banca"
        onClose={() => setEditando(null)}
      >
        {erroModal && <Alert variant="danger">{erroModal}</Alert>}

        <form onSubmit={salvarReagendamento}>
          <Input
            label="Data e hora de início"
            name="dataHoraInicio"
            type="datetime-local"
            value={form.dataHoraInicio}
            onChange={(e) =>
              setForm({ ...form, dataHoraInicio: e.target.value })
            }
            error={erros.dataHoraInicio}
          />

          <Input
            label="Duração (minutos)"
            name="duracaoMinutos"
            type="number"
            value={form.duracaoMinutos}
            onChange={(e) =>
              setForm({ ...form, duracaoMinutos: e.target.value })
            }
            error={erros.duracaoMinutos}
          />

          {precisaSala && (
            <Select
              label="Sala"
              name="salaId"
              value={form.salaId}
              onChange={(e) => setForm({ ...form, salaId: e.target.value })}
              options={salas.map((s) => ({
                value: s.id,
                label: `${s.nome} (${s.bloco})`,
              }))}
              error={erros.salaId}
            />
          )}

          <div className="d-flex justify-content-end gap-2">
            <Button variant="secondary" onClick={() => setEditando(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}