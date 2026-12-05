import { useEffect, useState, type FormEvent } from 'react';
import type { ArquivoTcc } from '../models/ArquivoTcc';
import {
  haConflito,
  validarDiaDaBanca,
  type Banca,
  type ModalidadeBanca,
  type NovaBanca,
} from '../models/Banca';
import type { PapelMembro } from '../models/MembroBanca';
import type { Periodo } from '../models/Periodo';
import type { ProfessorComUsuario } from '../models/Professor';
import type { Sala } from '../models/Sala';
import type { Tcc } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { arquivoService } from '../services/arquivoService';
import { authService } from '../services/authService';
import { bancaService } from '../services/bancaService';
import { membroBancaService } from '../services/membroBancaService';
import { periodoService } from '../services/periodoService';
import { professorService } from '../services/professorService';
import { salaService } from '../services/salaService';
import { tccService } from '../services/tccService';
import { notificacaoService } from '../services/notificacaoService';
import Alert from '../components/Alert';
import Button from '../components/Button';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Card from '../components/Card';
import Input from '../components/Input';
import Select from '../components/Select';

interface FormBanca {
  dataHoraInicio: string;
  duracaoMinutos: string;
  modalidade: ModalidadeBanca | '';
  salaId: string;
  linkRemoto: string;
  presidenteId: string;
  avaliador1Id: string;
  avaliador2Id: string;
  suplenteId: string;
}

const vazio: FormBanca = {
  dataHoraInicio: '',
  duracaoMinutos: '60',
  modalidade: '',
  salaId: '',
  linkRemoto: '',
  presidenteId: '',
  avaliador1Id: '',
  avaliador2Id: '',
  suplenteId: '',
};

type ErrosBanca = Partial<Record<keyof FormBanca, string>>;

function formatarData(dataIso: string): string {
  return dataIso.split('-').reverse().join('/');
}

export default function SolicitarBanca() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [tcc, setTcc] = useState<Tcc | null>(null);
  const [bancaAtiva, setBancaAtiva] = useState<Banca | null>(null);
  const [arquivoAprovado, setArquivoAprovado] = useState<ArquivoTcc | null>(
    null
  );
  const [salas, setSalas] = useState<Sala[]>([]);
  const [professores, setProfessores] = useState<ProfessorComUsuario[]>([]);
  const [periodo, setPeriodo] = useState<Periodo | null>(null);

  const [form, setForm] = useState<FormBanca>(vazio);
  const [erros, setErros] = useState<ErrosBanca>({});
  const [erroForm, setErroForm] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const usuario = authService.usuarioLogado();
      if (!usuario) return;

      const alunos = await alunoService.buscarPorUsuario(usuario.id);
      if (alunos.length === 0) {
        setErro('Cadastro de aluno não encontrado.');
        return;
      }

      const tccs = await tccService.listarPorAluno(alunos[0].id);
      if (tccs.length === 0) return;

      const tccAtual = tccs[0];
      setTcc(tccAtual);

      const [
        bancas,
        arquivos,
        listaSalas,
        listaProfessores,
        periodoAtual,
      ] = await Promise.all([
        bancaService.listarPorTcc(tccAtual.id),
        arquivoService.listarPorTcc(tccAtual.id),
        salaService.listar(),
        professorService.listarComUsuario(),
        periodoService.buscarPorId(tccAtual.periodoId),
      ]);

      setBancaAtiva(bancas.find((b) => b.status !== 'CANCELADA') ?? null);
      setArquivoAprovado(
        arquivos.find(
          (a) => a.tipo === 'PRE_BANCA' && a.status === 'APROVADO_ORIENTADOR'
        ) ?? null
      );
      setSalas(listaSalas);
      setProfessores(listaProfessores);
      setPeriodo(periodoAtual);
    } catch {
      setErro(
        'Não foi possível carregar os dados para solicitação da banca. A API está rodando?'
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const precisaSala =
    form.modalidade === 'PRESENCIAL' || form.modalidade === 'HIBRIDA';
  const precisaLink =
    form.modalidade === 'REMOTA' || form.modalidade === 'HIBRIDA';

  function validar(dados: FormBanca): ErrosBanca {
    const novosErros: ErrosBanca = {};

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

    if (dados.modalidade === '') {
      novosErros.modalidade = 'Selecione a modalidade';
    }

    const exigeSala =
      dados.modalidade === 'PRESENCIAL' || dados.modalidade === 'HIBRIDA';
    const exigeLink =
      dados.modalidade === 'REMOTA' || dados.modalidade === 'HIBRIDA';

    if (exigeSala && dados.salaId === '') {
      novosErros.salaId = 'Selecione a sala';
    }

    if (exigeLink && !dados.linkRemoto.trim()) {
      novosErros.linkRemoto = 'Informe o link remoto';
    }

    if (dados.presidenteId === '') {
      novosErros.presidenteId = 'Selecione o presidente';
    }

    if (dados.avaliador1Id === '') {
      novosErros.avaliador1Id = 'Selecione o avaliador 1';
    }

    if (dados.suplenteId === '') {
      novosErros.suplenteId = 'Selecione o suplente';
    }

    const campos: (keyof FormBanca)[] = [
      'presidenteId',
      'avaliador1Id',
      'avaliador2Id',
      'suplenteId',
    ];

    for (const campo of campos) {
      const valor = dados[campo];
      if (valor !== '' && campos.filter((c) => dados[c] === valor).length > 1) {
        novosErros[campo] = 'Professor repetido na banca';
      }
    }

    return novosErros;
  }

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novosErros = validar(form);
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;
    if (!tcc || !arquivoAprovado) return;

    setErroForm('');
    setSucesso('');
    setSalvando(true);

    try {
      const existentes = await bancaService.listarPorTcc(tcc.id);
      if (existentes.some((b) => b.status !== 'CANCELADA')) {
        setErroForm('Já existe uma banca ativa para este TCC.');
        return;
      }

      const dados: NovaBanca = {
        tccId: tcc.id,
        arquivoAvaliadoId: arquivoAprovado.id,
        dataHoraInicio: `${form.dataHoraInicio}:00`,
        duracaoMinutos: Number(form.duracaoMinutos),
        modalidade: form.modalidade as ModalidadeBanca,
        linkRemoto: precisaLink ? form.linkRemoto.trim() : '',
        status: 'SOLICITADA',
        criadoEm: new Date().toISOString(),
      };

      if (precisaSala) {
        dados.salaId = Number(form.salaId);
        const ocupadas = await bancaService.listarPorSala(dados.salaId);
        if (haConflito(dados, ocupadas)) {
          setErros({ salaId: 'A sala já está reservada neste horário' });
          return;
        }
      }

      const banca = await bancaService.criar(dados);

      const membros: { professorId: string; papel: PapelMembro }[] = [
        { professorId: form.presidenteId, papel: 'PRESIDENTE' },
        { professorId: form.avaliador1Id, papel: 'AVALIADOR' },
        { professorId: form.avaliador2Id, papel: 'AVALIADOR' },
        { professorId: form.suplenteId, papel: 'SUPLENTE' },
      ];

      for (const m of membros) {
        if (m.professorId === '') continue;
        await membroBancaService.criar({
          bancaId: banca.id,
          professorId: Number(m.professorId),
          papel: m.papel,
          statusConvite: 'PENDENTE',
        });

        const prof = professores.find((p) => p.id === Number(m.professorId));
        if (prof) {
          await notificacaoService.notificar(
            prof.usuarioId,
            banca.id,
            'CONVITE',
            `Você foi convidado como ${m.papel} para a banca do TCC "${tcc.titulo}".`
          );
        }
      }

      setBancaAtiva(banca);
      setForm(vazio);
      setSucesso('Banca solicitada. Aguarde a confirmação da coordenação.');
    } catch {
      setErroForm('Não foi possível solicitar a banca.');
    } finally {
      setSalvando(false);
    }
  }

  const opcoesProfessores = professores.map((p) => ({
    value: p.id,
    label: p.usuario.nome,
  }));

  return (
    <div>
      <CabecalhoPagina
        sobretitulo={tcc ? `TCC #${tcc.id} · ${tcc.titulo.toUpperCase()}` : 'ALUNO'}
        titulo="Solicitar banca"
      />

      {sucesso && <Alert variant="success">{sucesso}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : !tcc ? (
        <Alert variant="warning">
          Cadastre seu TCC antes de solicitar a banca.
        </Alert>
      ) : bancaAtiva ? (
        <Alert variant="info">
          Sua banca está {bancaAtiva.status} para{' '}
          {new Date(bancaAtiva.dataHoraInicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.
        </Alert>
      ) : tcc.status !== 'APTO_BANCA' ? (
        <Alert variant="info">
          Seu TCC está com status {tcc.status}. A banca só pode ser solicitada
          depois que o orientador aprovar uma versão pré-banca.
        </Alert>
      ) : !arquivoAprovado ? (
        <Alert variant="warning">
          Nenhuma versão pré-banca aprovada encontrada.
        </Alert>
      ) : (
        <form onSubmit={salvar}>
          <Alert variant="info">
            Bancas de segunda a sexta. Aos sábados, apenas pela manhã (a banca
            precisa terminar até 12h). Não há bancas aos domingos.
          </Alert>
          <div className="row g-4">
            <div className="col-12 col-lg-6">
              <Card title="1. Membros da banca">
                <Select
                  label="Presidente"
                  name="presidenteId"
                  value={form.presidenteId}
                  onChange={(e) =>
                    setForm({ ...form, presidenteId: e.target.value })
                  }
                  options={opcoesProfessores}
                  error={erros.presidenteId}
                />

                <Select
                  label="Avaliador 1"
                  name="avaliador1Id"
                  value={form.avaliador1Id}
                  onChange={(e) =>
                    setForm({ ...form, avaliador1Id: e.target.value })
                  }
                  options={opcoesProfessores}
                  error={erros.avaliador1Id}
                />

                <Select
                  label="Avaliador 2 (opcional)"
                  name="avaliador2Id"
                  value={form.avaliador2Id}
                  onChange={(e) =>
                    setForm({ ...form, avaliador2Id: e.target.value })
                  }
                  options={opcoesProfessores}
                  error={erros.avaliador2Id}
                />

                <Select
                  label="Suplente"
                  name="suplenteId"
                  value={form.suplenteId}
                  onChange={(e) =>
                    setForm({ ...form, suplenteId: e.target.value })
                  }
                  options={opcoesProfessores}
                  error={erros.suplenteId}
                />
              </Card>
            </div>

            <div className="col-12 col-lg-6">
              <Card title="2. Data, local e modalidade">
                <p className="mb-1">
                  <strong>Versão avaliada:</strong> v{arquivoAprovado.versao},{' '}
                  {arquivoAprovado.nomeOriginal}
                </p>
                {periodo && (
                  <p className="mb-3">
                    <strong>Janela de agendamento:</strong>{' '}
                    {formatarData(periodo.inicioAgendamento)} a{' '}
                    {formatarData(periodo.fimAgendamento)}
                  </p>
                )}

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

                <Select
                  label="Modalidade"
                  name="modalidade"
                  value={form.modalidade}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      modalidade: e.target.value as ModalidadeBanca | '',
                    })
                  }
                  options={[
                    { value: 'PRESENCIAL', label: 'Presencial' },
                    { value: 'REMOTA', label: 'Remota' },
                    { value: 'HIBRIDA', label: 'Híbrida' },
                  ]}
                  error={erros.modalidade}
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

                {precisaLink && (
                  <Input
                    label="Link remoto"
                    name="linkRemoto"
                    placeholder="https://..."
                    value={form.linkRemoto}
                    onChange={(e) =>
                      setForm({ ...form, linkRemoto: e.target.value })
                    }
                    error={erros.linkRemoto}
                  />
                )}

                {erroForm && <Alert variant="danger">{erroForm}</Alert>}

                <Button type="submit" className="w-100" disabled={salvando}>
                  {salvando ? 'Solicitando...' : 'Enviar solicitação'}
                </Button>
              </Card>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}