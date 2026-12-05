import { useEffect, useState, type FormEvent } from 'react';
import type { NovaSala, Sala } from '../models/Sala';
import { bancaService } from '../services/bancaService';
import { salaService } from '../services/salaService';
import Alert from '../components/Alert';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Select from '../components/Select';
import Table from '../components/Table';

const vazio: NovaSala = {
  nome: '',
  bloco: '',
  capacidade: 0,
  possuiProjetor: false,
};

type ErrosSala = Partial<Record<keyof NovaSala, string>>;

export default function Salas() {
  const [salas, setSalas] = useState<Sala[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [modalAberto, setModalAberto] = useState(false);
  const [form, setForm] = useState<NovaSala>(vazio);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [erros, setErros] = useState<ErrosSala>({});
  const [erroModal, setErroModal] = useState('');

  async function carregar() {
    try {
      setSalas(await salaService.listar());
    } catch {
      setErro('Não foi possível carregar as salas. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function validar(dados: NovaSala): ErrosSala {
    const novosErros: ErrosSala = {};

    if (!dados.nome.trim()) {
      novosErros.nome = 'Informe o nome';
    }

    if (!dados.bloco.trim()) {
      novosErros.bloco = 'Informe o bloco';
    }

    if (dados.capacidade <= 0 || !Number.isInteger(dados.capacidade)) {
      novosErros.capacidade = 'Capacidade deve ser um número inteiro maior que zero';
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

  function abrirEdicao(sala: Sala) {
    setForm({
      nome: sala.nome,
      bloco: sala.bloco,
      capacidade: sala.capacidade,
      possuiProjetor: sala.possuiProjetor,
    });
    setEditandoId(sala.id);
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
        await salaService.criar(form);
      } else {
        await salaService.atualizar(editandoId, form);
      }
      setModalAberto(false);
      setSucesso('Sala salva com sucesso');
      await carregar();
    } catch {
      setErroModal('Não foi possível salvar a sala.');
    }
  }

  async function excluir(sala: Sala) {
    if (!window.confirm(`Excluir a sala ${sala.nome}?`)) return;

    setErroAcao('');
    setSucesso('');

    try {
      const bancas = await bancaService.listarPorSala(sala.id);
      if (bancas.length > 0) {
        setErroAcao(
          `Não é possível excluir: a sala possui ${bancas.length} banca(s) vinculada(s).`
        );
        return;
      }

      await salaService.excluir(sala.id);
      setSucesso('Sala excluída');
      await carregar();
    } catch {
      setErroAcao('Não foi possível excluir a sala.');
    }
  }

  return (
    <div>
      <CabecalhoPagina
        sobretitulo={`COORDENAÇÃO · ${salas.length} SALA(S) CADASTRADA(S)`}
        titulo="Salas"
      >
        <Button onClick={abrirNovo}>+ Nova sala</Button>
      </CabecalhoPagina>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}
      {erroAcao && <Alert variant="danger">{erroAcao}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <Table
          data={salas}
          columns={[
            { header: 'Nome', render: (s) => s.nome },
            { header: 'Bloco', render: (s) => s.bloco },
            { header: 'Capacidade', render: (s) => s.capacidade },
            { header: 'Projetor', render: (s) => (s.possuiProjetor ? 'Sim' : 'Não') },
          ]}
          renderActions={(s) => (
            <div className="d-flex gap-2">
              <Button size="sm" variant="outline-primary" onClick={() => abrirEdicao(s)}>
                Editar
              </Button>
              <Button size="sm" variant="danger" onClick={() => excluir(s)}>
                Excluir
              </Button>
            </div>
          )}
        />
      )}

      <Modal
        show={modalAberto}
        title={editandoId === null ? 'Nova sala' : 'Editar sala'}
        onClose={() => setModalAberto(false)}
      >
        {erroModal && <Alert variant="danger">{erroModal}</Alert>}

        <form onSubmit={salvar}>
          <Input
            label="Nome"
            name="nome"
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            error={erros.nome}
          />

          <Input
            label="Bloco"
            name="bloco"
            value={form.bloco}
            onChange={(e) => setForm({ ...form, bloco: e.target.value })}
            error={erros.bloco}
          />

          <Input
            label="Capacidade"
            name="capacidade"
            type="number"
            value={form.capacidade}
            onChange={(e) => setForm({ ...form, capacidade: Number(e.target.value) })}
            error={erros.capacidade}
          />

          <Select
            label="Possui projetor?"
            name="possuiProjetor"
            value={form.possuiProjetor ? 'true' : 'false'}
            onChange={(e) => setForm({ ...form, possuiProjetor: e.target.value === 'true' })}
            options={[
              { value: 'true', label: 'Sim' },
              { value: 'false', label: 'Não' },
            ]}
            error={erros.possuiProjetor}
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