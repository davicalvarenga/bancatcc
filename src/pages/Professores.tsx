import { useEffect, useState, type FormEvent } from 'react';
import type {
  ProfessorComUsuario,
  TitulacaoProfessor,
} from '../models/Professor';
import { membroBancaService } from '../services/membroBancaService';
import { professorService } from '../services/professorService';
import { tccService } from '../services/tccService';
import { usuarioService } from '../services/usuarioService';
import Alert from '../components/Alert';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Select from '../components/Select';
import Table from '../components/Table';

interface FormProfessor {
  nome: string;
  email: string;
  senha: string;
  siape: string;
  titulacao: TitulacaoProfessor | '';
  areaAtuacao: string;
  externo: boolean;
  instituicaoOrigem: string;
}

const vazio: FormProfessor = {
  nome: '',
  email: '',
  senha: '',
  siape: '',
  titulacao: '',
  areaAtuacao: '',
  externo: false,
  instituicaoOrigem: '',
};

type ErrosProfessor = Partial<Record<keyof FormProfessor, string>>;

export default function Professores() {
  const [professores, setProfessores] = useState<ProfessorComUsuario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [modalAberto, setModalAberto] = useState(false);
  const [form, setForm] = useState<FormProfessor>(vazio);
  const [editando, setEditando] = useState<ProfessorComUsuario | null>(null);
  const [erros, setErros] = useState<ErrosProfessor>({});
  const [erroModal, setErroModal] = useState('');

  async function carregar() {
    try {
      setProfessores(await professorService.listarComUsuario());
    } catch {
      setErro('Não foi possível carregar os professores. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function validar(dados: FormProfessor): ErrosProfessor {
    const novosErros: ErrosProfessor = {};

    if (!dados.nome.trim()) {
      novosErros.nome = 'Informe o nome';
    }

    if (!dados.email.trim()) {
      novosErros.email = 'Informe o e-mail';
    } else if (!dados.email.includes('@')) {
      novosErros.email = 'Informe um e-mail válido';
    }

    if (editando === null && !dados.senha.trim()) {
      novosErros.senha = 'Informe a senha';
    }

    if (!dados.siape.trim()) {
      novosErros.siape = 'Informe o SIAPE';
    }

    if (dados.titulacao === '') {
      novosErros.titulacao = 'Selecione a titulação';
    }

    if (!dados.areaAtuacao.trim()) {
      novosErros.areaAtuacao = 'Informe a área de atuação';
    }

    if (!dados.instituicaoOrigem.trim()) {
      novosErros.instituicaoOrigem = 'Informe a instituição de origem';
    }

    return novosErros;
  }

  function abrirNovo() {
    setForm(vazio);
    setEditando(null);
    setErros({});
    setErroModal('');
    setErroAcao('');
    setSucesso('');
    setModalAberto(true);
  }

  function abrirEdicao(prof: ProfessorComUsuario) {
    setForm({
      nome: prof.usuario.nome,
      email: prof.usuario.email,
      senha: '',
      siape: prof.siape,
      titulacao: prof.titulacao,
      areaAtuacao: prof.areaAtuacao,
      externo: prof.externo,
      instituicaoOrigem: prof.instituicaoOrigem,
    });
    setEditando(prof);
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
    // O login compara o e-mail em minúsculas, então ele é gravado assim.
    const email = form.email.trim().toLowerCase();
    try {
      const usuariosComEmail = await usuarioService.buscarPorEmail(email);
      const emailDuplicado = usuariosComEmail.some(
        (u) => editando === null || u.id !== editando.usuarioId
      );

      if (emailDuplicado) {
        setErros({ email: 'E-mail já cadastrado' });
        return;
      }

      if (editando === null) {
        const usuario = await usuarioService.criar({
          nome: form.nome.trim(),
          email,
          senha: form.senha,
          perfil: 'PROFESSOR',
          ativo: true,
          criadoEm: new Date().toISOString(),
        });

        await professorService.criar({
          usuarioId: usuario.id,
          siape: form.siape.trim(),
          titulacao: form.titulacao as TitulacaoProfessor,
          areaAtuacao: form.areaAtuacao.trim(),
          externo: form.externo,
          instituicaoOrigem: form.instituicaoOrigem.trim(),
        });
      } else {
        await usuarioService.atualizar(editando.usuarioId, {
          nome: form.nome.trim(),
          email,
        });

        await professorService.atualizar(editando.id, {
          siape: form.siape.trim(),
          titulacao: form.titulacao as TitulacaoProfessor,
          areaAtuacao: form.areaAtuacao.trim(),
          externo: form.externo,
          instituicaoOrigem: form.instituicaoOrigem.trim(),
        });
      }

      setModalAberto(false);
      setSucesso('Professor salvo com sucesso');
      await carregar();
    } catch {
      setErroModal('Não foi possível salvar o professor.');
    }
  }

  async function excluir(prof: ProfessorComUsuario) {
    if (!window.confirm(`Excluir o professor ${prof.usuario.nome}?`)) return;

    setErroAcao('');
    setSucesso('');

    try {
      const [membros, orientacoes, coorientacoes] = await Promise.all([
        membroBancaService.listarPorProfessor(prof.id),
        tccService.listarPorOrientador(prof.id),
        tccService.listarPorCoorientador(prof.id),
      ]);

      if (membros.length > 0 || orientacoes.length > 0 || coorientacoes.length > 0) {
        setErroAcao(
          `Não é possível excluir: o professor possui ${membros.length} banca(s), ${orientacoes.length} orientação(ões) e ${coorientacoes.length} coorientação(ões) vinculada(s).`
        );
        return;
      }

      await professorService.excluir(prof.id);
      await usuarioService.excluir(prof.usuarioId);
      setSucesso('Professor excluído');
      await carregar();
    } catch {
      setErroAcao('Não foi possível excluir o professor.');
    }
  }

  return (
    <div>
      <CabecalhoPagina
        sobretitulo={`COORDENAÇÃO · ${professores.length} PROFESSOR(ES) · ${professores.filter((p) => p.externo).length} EXTERNO(S)`}
        titulo="Professores"
      >
        <Button onClick={abrirNovo}>+ Novo professor</Button>
      </CabecalhoPagina>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}
      {erroAcao && <Alert variant="danger">{erroAcao}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <Table
          data={professores}
          columns={[
            { header: 'Nome', render: (p) => p.usuario.nome },
            { header: 'E-mail', render: (p) => p.usuario.email },
            { header: 'SIAPE', render: (p) => p.siape },
            { header: 'Titulação', render: (p) => p.titulacao },
            {
              header: 'Externo',
              render: (p) => (
                <Badge variant={p.externo ? 'warning' : 'secondary'}>
                  {p.externo ? 'Externo' : 'Interno'}
                </Badge>
              ),
            },
            { header: 'Instituição', render: (p) => p.instituicaoOrigem },
          ]}
          renderActions={(p) => (
            <div className="d-flex gap-2">
              <Button
                size="sm"
                variant="outline-primary"
                onClick={() => abrirEdicao(p)}
              >
                Editar
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => excluir(p)}
              >
                Excluir
              </Button>
            </div>
          )}
        />
      )}

      <Modal
        show={modalAberto}
        title={editando === null ? 'Novo professor' : 'Editar professor'}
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
            label="E-mail"
            name="email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            error={erros.email}
          />

          {editando === null && (
            <Input
              label="Senha"
              name="senha"
              type="password"
              value={form.senha}
              onChange={(e) => setForm({ ...form, senha: e.target.value })}
              error={erros.senha}
            />
          )}

          <Input
            label="SIAPE"
            name="siape"
            value={form.siape}
            onChange={(e) => setForm({ ...form, siape: e.target.value })}
            error={erros.siape}
          />

          <Select
            label="Titulação"
            name="titulacao"
            value={form.titulacao}
            onChange={(e) =>
              setForm({
                ...form,
                titulacao: e.target.value as TitulacaoProfessor | '',
              })
            }
            options={[
              { value: 'ESPECIALISTA', label: 'Especialista' },
              { value: 'MESTRE', label: 'Mestre' },
              { value: 'DOUTOR', label: 'Doutor' },
            ]}
            error={erros.titulacao}
          />

          <Input
            label="Área de Atuação"
            name="areaAtuacao"
            value={form.areaAtuacao}
            onChange={(e) => setForm({ ...form, areaAtuacao: e.target.value })}
            error={erros.areaAtuacao}
          />

          <Select
            label="Professor Externo?"
            name="externo"
            value={form.externo ? 'true' : 'false'}
            onChange={(e) =>
              setForm({ ...form, externo: e.target.value === 'true' })
            }
            options={[
              { value: 'true', label: 'Sim' },
              { value: 'false', label: 'Não' },
            ]}
            error={erros.externo}
          />

          <Input
            label="Instituição de Origem"
            name="instituicaoOrigem"
            value={form.instituicaoOrigem}
            onChange={(e) =>
              setForm({ ...form, instituicaoOrigem: e.target.value })
            }
            error={erros.instituicaoOrigem}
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