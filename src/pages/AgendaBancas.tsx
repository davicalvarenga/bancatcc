import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  corStatusBanca,
  haConflito,
  type Banca,
  type BancaDetalhada,
  type StatusBanca,
} from '../models/Banca';
import type { Periodo } from '../models/Periodo';
import type { Sala } from '../models/Sala';
import { bancaService } from '../services/bancaService';
import { notificacaoService } from '../services/notificacaoService';
import { periodoService } from '../services/periodoService';
import { salaService } from '../services/salaService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Card from '../components/Card';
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
  'REALIZADA',
  'CANCELADA',
];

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

  const [editando, setEditando] = useState<BancaDetalhada | null>(null);
  const [form, setForm] = useState<FormReagendar>(vazio);
  const [erros, setErros] = useState<ErrosReagendar>({});
  const [erroModal, setErroModal] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const [listaBancas, listaSalas, listaPeriodos] = await Promise.all([
        bancaService.listarDetalhado(),
        salaService.listar(),
        periodoService.listar(),
      ]);

      setBancas(listaBancas);
      setSalas(listaSalas);
      setPeriodos(listaPeriodos);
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

  const bancasFiltradas =
    filtro === 'TODAS' || filtro === ''
      ? bancas
      : bancas.filter((b) => b.status === filtro);

  const precisaSala =
    editando !== null &&
    (editando.modalidade === 'PRESENCIAL' || editando.modalidade === 'HIBRIDA');

  async function confirmar(b: BancaDetalhada) {
    setErroAcao('');
    setSucesso('');

    try {
      await bancaService.atualizar(b.id, { status: 'CONFIRMADA' });
      await tccService.atualizar(b.tccId, { status: 'AGENDADO' });
      await notificacaoService.notificarAlunoDoTcc(
        b.tccId,
        b.id,
        'AGENDAMENTO',
        `Sua banca foi confirmada para ${new Date(b.dataHoraInicio).toLocaleString('pt-BR')}.`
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
      await notificacaoService.notificarAlunoDoTcc(
        editando.tccId,
        editando.id,
        'AGENDAMENTO',
        `Sua banca foi reagendada para ${new Date(dataHoraInicio).toLocaleString('pt-BR')}.`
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
    <div className="py-4">
      <h2 className="mb-3">Agenda de bancas</h2>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}
      {erroAcao && <Alert variant="danger">{erroAcao}</Alert>}

      <div className="row g-3 mb-4">
        {STATUS_INDICADORES.map((status) => (
          <div key={status} className="col-6 col-lg-3">
            <Card>
              <small className="text-muted">{status}</small>
              <div className={`fs-2 fw-bold text-${corStatusBanca(status)}`}>
                {bancas.filter((b) => b.status === status).length}
              </div>
            </Card>
          </div>
        ))}
      </div>

      <div className="row mb-3">
        <div className="col-12 col-md-4">
          <Select
            label="Filtrar por status"
            name="filtro"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            options={[
              { value: 'TODAS', label: 'Todas' },
              { value: 'SOLICITADA', label: 'Solicitada' },
              { value: 'CONFIRMADA', label: 'Confirmada' },
              { value: 'REAGENDADA', label: 'Reagendada' },
              { value: 'REALIZADA', label: 'Realizada' },
              { value: 'CANCELADA', label: 'Cancelada' },
            ]}
          />
        </div>
      </div>

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <Table
          data={bancasFiltradas}
          columns={[
            {
              header: 'Data e hora',
              render: (b) =>
                new Date(b.dataHoraInicio).toLocaleString('pt-BR'),
            },
            { header: 'TCC', render: (b) => b.tcc.titulo },
            { header: 'Modalidade', render: (b) => b.modalidade },
            {
              header: 'Local',
              render: (b) =>
                b.sala ? `${b.sala.nome} (${b.sala.bloco})` : b.linkRemoto,
            },
            { header: 'Duração', render: (b) => `${b.duracaoMinutos} min` },
            {
              header: 'Status',
              render: (b) => (
                <Badge variant={corStatusBanca(b.status)}>{b.status}</Badge>
              ),
            },
          ]}
          renderActions={(b) =>
            b.status === 'CANCELADA' ? (
              '—'
            ) : b.status === 'REALIZADA' ? (
              <Button
                size="sm"
                variant="outline-secondary"
                onClick={() => navigate(`/ata/${b.id}`)}
              >
                Ata
              </Button>
            ) : (
              <div className="d-flex gap-2">
                {b.status !== 'CONFIRMADA' && (
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() => confirmar(b)}
                  >
                    Confirmar
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline-primary"
                  onClick={() => abrirReagendar(b)}
                >
                  Reagendar
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => cancelar(b)}
                >
                  Cancelar
                </Button>
              </div>
            )
          }
        />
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