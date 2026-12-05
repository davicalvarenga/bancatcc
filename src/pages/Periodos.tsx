import { useEffect, useState, type FormEvent } from 'react';
import type { NovoPeriodo, Periodo } from '../models/Periodo';
import { periodoService } from '../services/periodoService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Table from '../components/Table';

function formatarData(data: string): string {
  return data.split('-').reverse().join('/');
}

const vazio: NovoPeriodo = {
  descricao: '',
  inicioAgendamento: '',
  fimAgendamento: '',
  prazoEnvioPreBanca: '',
  prazoEnvioVersaoFinal: '',
};

type ErrosPeriodo = Partial<Record<keyof NovoPeriodo, string>>;

export default function Periodos() {
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [modalAberto, setModalAberto] = useState(false);
  const [form, setForm] = useState<NovoPeriodo>(vazio);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [erros, setErros] = useState<ErrosPeriodo>({});
  const [erroModal, setErroModal] = useState('');

  async function carregar() {
    try {
      setPeriodos(await periodoService.listar());
    } catch {
      setErro('Não foi possível carregar os períodos. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function validar(dados: NovoPeriodo): ErrosPeriodo {
    const novosErros: ErrosPeriodo = {};

    if (!dados.descricao.trim()) {
      novosErros.descricao = 'Informe a descrição';
    }

    if (!dados.inicioAgendamento) {
      novosErros.inicioAgendamento = 'Informe a data de início do agendamento';
    }

    if (!dados.fimAgendamento) {
      novosErros.fimAgendamento = 'Informe a data de fim do agendamento';
    } else if (
      dados.inicioAgendamento &&
      dados.fimAgendamento < dados.inicioAgendamento
    ) {
      novosErros.fimAgendamento = 'O fim do agendamento não pode ser antes do início';
    }

    if (!dados.prazoEnvioPreBanca) {
      novosErros.prazoEnvioPreBanca = 'Informe o prazo de envio pré-banca';
    }

    if (!dados.prazoEnvioVersaoFinal) {
      novosErros.prazoEnvioVersaoFinal = 'Informe o prazo de envio da versão final';
    } else if (
      dados.prazoEnvioPreBanca &&
      dados.prazoEnvioVersaoFinal < dados.prazoEnvioPreBanca
    ) {
      novosErros.prazoEnvioVersaoFinal =
        'O prazo da versão final não pode ser antes da pré-banca';
    }

    return novosErros;
  }

  function abrirNovo() {
    setForm(vazio);
    setEditandoId(null);
    setErros({});
    setErroModal('');
    setErroAcao('');
    setSucesso('');
    setModalAberto(true);
  }

  function abrirEdicao(periodo: Periodo) {
    setForm({
      descricao: periodo.descricao,
      inicioAgendamento: periodo.inicioAgendamento,
      fimAgendamento: periodo.fimAgendamento,
      prazoEnvioPreBanca: periodo.prazoEnvioPreBanca,
      prazoEnvioVersaoFinal: periodo.prazoEnvioVersaoFinal,
    });
    setEditandoId(periodo.id);
    setErros({});
    setErroModal('');
    setErroAcao('');
    setSucesso('');
    setModalAberto(true);
  }

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novosErros = validar(form);
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    setErroModal('');
    try {
      if (editandoId === null) {
        await periodoService.criar(form);
      } else {
        await periodoService.atualizar(editandoId, form);
      }
      setModalAberto(false);
      setSucesso('Período salvo com sucesso');
      await carregar();
    } catch {
      setErroModal('Não foi possível salvar o período.');
    }
  }

  async function excluir(periodo: Periodo) {
    if (!window.confirm(`Excluir o período ${periodo.descricao}?`)) return;

    setErroAcao('');
    setSucesso('');

    try {
      const tccs = await tccService.listarPorPeriodo(periodo.id);
      if (tccs.length > 0) {
        setErroAcao(
          `Não é possível excluir: o período possui ${tccs.length} TCC(s) vinculado(s).`
        );
        return;
      }

      await periodoService.excluir(periodo.id);
      setSucesso('Período excluído');
      await carregar();
    } catch {
      setErroAcao('Não foi possível excluir o período.');
    }
  }

  return (
    <div>
      <CabecalhoPagina
        sobretitulo="COORDENAÇÃO · JANELAS DE AGENDAMENTO E PRAZOS"
        titulo="Períodos letivos"
      >
        <Button onClick={abrirNovo}>+ Novo período</Button>
      </CabecalhoPagina>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}
      {erroAcao && <Alert variant="danger">{erroAcao}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <Table
          data={periodos}
          columns={[
            { header: 'Descrição', render: (p) => p.descricao },
            {
              header: 'Início Agendamento',
              render: (p) => formatarData(p.inicioAgendamento),
            },
            {
              header: 'Fim Agendamento',
              render: (p) => formatarData(p.fimAgendamento),
            },
            {
              header: 'Prazo Pré-Banca',
              render: (p) => formatarData(p.prazoEnvioPreBanca),
            },
            {
              header: 'Prazo Versão Final',
              render: (p) => formatarData(p.prazoEnvioVersaoFinal),
            },
          ]}
          renderActions={(p) => (
            <div className="d-flex gap-2">
              <Button size="sm" variant="outline-primary" onClick={() => abrirEdicao(p)}>
                Editar
              </Button>
              <Button size="sm" variant="danger" onClick={() => excluir(p)}>
                Excluir
              </Button>
            </div>
          )}
        />
      )}

      <Modal
        show={modalAberto}
        title={editandoId === null ? 'Novo período' : 'Editar período'}
        onClose={() => setModalAberto(false)}
      >
        {erroModal && <Alert variant="danger">{erroModal}</Alert>}

        <form onSubmit={salvar}>
          <Input
            label="Descrição"
            name="descricao"
            placeholder="Ex.: 2027-1"
            value={form.descricao}
            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
            error={erros.descricao}
          />

          <Input
            label="Início do Agendamento"
            name="inicioAgendamento"
            type="date"
            value={form.inicioAgendamento}
            onChange={(e) =>
              setForm({ ...form, inicioAgendamento: e.target.value })
            }
            error={erros.inicioAgendamento}
          />

          <Input
            label="Fim do Agendamento"
            name="fimAgendamento"
            type="date"
            value={form.fimAgendamento}
            onChange={(e) => setForm({ ...form, fimAgendamento: e.target.value })}
            error={erros.fimAgendamento}
          />

          <Input
            label="Prazo de Envio Pré-Banca"
            name="prazoEnvioPreBanca"
            type="date"
            value={form.prazoEnvioPreBanca}
            onChange={(e) =>
              setForm({ ...form, prazoEnvioPreBanca: e.target.value })
            }
            error={erros.prazoEnvioPreBanca}
          />

          <Input
            label="Prazo de Envio Versão Final"
            name="prazoEnvioVersaoFinal"
            type="date"
            value={form.prazoEnvioVersaoFinal}
            onChange={(e) =>
              setForm({ ...form, prazoEnvioVersaoFinal: e.target.value })
            }
            error={erros.prazoEnvioVersaoFinal}
          />

          <div className="d-flex justify-content-end gap-2">
            <Button variant="secondary" onClick={() => setModalAberto(false)}>
              Cancelar
            </Button>
            <Button type="submit">Salvar</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}