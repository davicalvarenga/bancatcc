import { useEffect, useState, type FormEvent } from 'react';
import {
  corStatusArquivo,
  tamanhoEmMb,
  type ArquivoTcc,
} from '../models/ArquivoTcc';
import { corStatusTcc, type Tcc } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { arquivoService } from '../services/arquivoService';
import { authService } from '../services/authService';
import { professorService } from '../services/professorService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Card from '../components/Card';
import Modal from '../components/Modal';
import Table from '../components/Table';
import TextArea from '../components/TextArea';

interface Orientacao {
  tcc: Tcc;
  nomeAluno: string;
  arquivos: ArquivoTcc[];
}

export default function PainelProfessor() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [orientacoes, setOrientacoes] = useState<Orientacao[]>([]);

  const [acao, setAcao] = useState<'APROVAR' | 'REJEITAR' | null>(null);
  const [selecionado, setSelecionado] = useState<Orientacao | null>(null);
  const [arquivoSelecionado, setArquivoSelecionado] =
    useState<ArquivoTcc | null>(null);
  const [observacao, setObservacao] = useState('');
  const [erroObservacao, setErroObservacao] = useState('');
  const [erroModal, setErroModal] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const usuario = authService.usuarioLogado();
      if (!usuario) return;

      const professores = await professorService.buscarPorUsuario(usuario.id);
      if (professores.length === 0) {
        setErro('Cadastro de professor não encontrado.');
        return;
      }

      const [tccs, alunos] = await Promise.all([
        tccService.listarPorOrientador(professores[0].id),
        alunoService.listarComUsuario(),
      ]);

      const lista = await Promise.all(
        tccs.map(async (tcc) => ({
          tcc,
          nomeAluno:
            alunos.find((a) => a.id === tcc.alunoId)?.usuario.nome ??
            'Aluno não encontrado',
          arquivos: await arquivoService.listarPorTcc(tcc.id),
        }))
      );

      setOrientacoes(lista);
    } catch {
      setErro(
        'Não foi possível carregar as orientações. A API está rodando?'
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function abrirModal(
    o: Orientacao,
    a: ArquivoTcc,
    tipoAcao: 'APROVAR' | 'REJEITAR'
  ) {
    setSelecionado(o);
    setArquivoSelecionado(a);
    setAcao(tipoAcao);
    setObservacao('');
    setErroObservacao('');
    setErroModal('');
    setSucesso('');
  }

  function fecharModal() {
    setSelecionado(null);
    setArquivoSelecionado(null);
    setAcao(null);
  }

  async function confirmar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selecionado || !arquivoSelecionado || !acao) return;

    if (acao === 'REJEITAR' && !observacao.trim()) {
      setErroObservacao('Informe o motivo da rejeição');
      return;
    }

    setErroObservacao('');
    setErroModal('');
    setSalvando(true);

    try {
      if (acao === 'APROVAR') {
        await arquivoService.atualizar(arquivoSelecionado.id, {
          status: 'APROVADO_ORIENTADOR',
          observacao: observacao.trim(),
        });

        if (
          arquivoSelecionado.tipo === 'PRE_BANCA' &&
          selecionado.tcc.status === 'EM_ANDAMENTO'
        ) {
          await tccService.atualizar(selecionado.tcc.id, {
            status: 'APTO_BANCA',
          });
        }
      } else {
        await arquivoService.atualizar(arquivoSelecionado.id, {
          status: 'REJEITADO',
          observacao: observacao.trim(),
        });
      }

      const versao = arquivoSelecionado.versao;
      const mensagemSucesso =
        acao === 'APROVAR'
          ? `Versão v${versao} aprovada`
          : `Versão v${versao} rejeitada`;

      fecharModal();
      setSucesso(mensagemSucesso);
      await carregar();
    } catch {
      setErroModal('Não foi possível registrar a decisão.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="py-4">
      <h2 className="mb-3">Orientações</h2>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : orientacoes.length === 0 ? (
        <Alert variant="info">Você não orienta nenhum TCC.</Alert>
      ) : (
        orientacoes.map((o) => (
          <div key={o.tcc.id} className="mb-4">
            <Card title={o.tcc.titulo}>
              <div className="d-flex align-items-center gap-2 mb-3">
                <span>
                  <strong>Aluno:</strong> {o.nomeAluno}
                </span>
                <Badge variant={corStatusTcc(o.tcc.status)}>
                  {o.tcc.status}
                </Badge>
              </div>

              <Table
                data={o.arquivos}
                columns={[
                  { header: 'Versão', render: (a) => `v${a.versao}` },
                  { header: 'Tipo', render: (a) => a.tipo },
                  { header: 'Arquivo', render: (a) => a.nomeOriginal },
                  {
                    header: 'Tamanho',
                    render: (a) => tamanhoEmMb(a.tamanhoBytes),
                  },
                  {
                    header: 'Enviado em',
                    render: (a) =>
                      new Date(a.enviadoEm).toLocaleString('pt-BR'),
                  },
                  {
                    header: 'Status',
                    render: (a) => (
                      <Badge variant={corStatusArquivo(a.status)}>
                        {a.status}
                      </Badge>
                    ),
                  },
                  { header: 'Observação', render: (a) => a.observacao || '—' },
                ]}
                renderActions={(a) =>
                  a.status === 'PENDENTE' ? (
                    <div className="d-flex gap-2">
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => abrirModal(o, a, 'APROVAR')}
                      >
                        Aprovar
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => abrirModal(o, a, 'REJEITAR')}
                      >
                        Rejeitar
                      </Button>
                    </div>
                  ) : (
                    '—'
                  )
                }
              />
            </Card>
          </div>
        ))
      )}

      <Modal
        show={selecionado !== null}
        title={`${acao === 'APROVAR' ? 'Aprovar' : 'Rejeitar'} versão v${arquivoSelecionado?.versao ?? ''}`}
        onClose={fecharModal}
      >
        {erroModal && <Alert variant="danger">{erroModal}</Alert>}

        <form onSubmit={confirmar}>
          <TextArea
            label={
              acao === 'APROVAR'
                ? 'Observação (opcional)'
                : 'Motivo da rejeição'
            }
            name="observacao"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            error={erroObservacao}
          />

          <div className="d-flex justify-content-end gap-2">
            <Button variant="secondary" onClick={fecharModal}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant={acao === 'APROVAR' ? 'success' : 'danger'}
              disabled={salvando}
            >
              {salvando ? 'Salvando...' : 'Confirmar'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}