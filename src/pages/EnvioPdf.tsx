import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  corStatusArquivo,
  LIMITE_OBSERVACAO_ALUNO,
  proximaVersao,
  tamanhoEmMb,
  validarArquivoPdf,
  type ArquivoTcc,
  type TipoArquivo,
} from '../models/ArquivoTcc';
import type { Tcc } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { arquivoService } from '../services/arquivoService';
import { authService } from '../services/authService';
import { notificacaoService } from '../services/notificacaoService';
import { professorService } from '../services/professorService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Card from '../components/Card';
import FileInput from '../components/FileInput';
import Select from '../components/Select';
import Table from '../components/Table';
import TextArea from '../components/TextArea';

interface ErrosEnvio {
  tipo?: string;
  arquivo?: string;
  observacaoAluno?: string;
}

export default function EnvioPdf() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [tcc, setTcc] = useState<Tcc | null>(null);
  const [arquivos, setArquivos] = useState<ArquivoTcc[]>([]);

  const [tipo, setTipo] = useState<TipoArquivo | ''>('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [observacaoAluno, setObservacaoAluno] = useState('');
  const [erros, setErros] = useState<ErrosEnvio>({});
  const [erroForm, setErroForm] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [chaveArquivo, setChaveArquivo] = useState(0);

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
      if (tccs.length > 0) {
        setTcc(tccs[0]);
        setArquivos(await arquivoService.listarPorTcc(tccs[0].id));
      }
    } catch {
      setErro('Não foi possível carregar os arquivos. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function escolherArquivo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setArquivo(null);

    if (!file) {
      setErros({ ...erros, arquivo: 'Selecione o arquivo PDF' });
      return;
    }

    const mensagem = validarArquivoPdf(file.type, file.size);
    setErros({ ...erros, arquivo: mensagem || undefined });
    if (!mensagem) setArquivo(file);
  }

  function validar(): ErrosEnvio {
    const novosErros: ErrosEnvio = {};

    if (tipo === '') {
      novosErros.tipo = 'Selecione o tipo de envio';
    }

    if (arquivo === null) {
      novosErros.arquivo = 'Selecione o arquivo PDF';
    } else {
      const mensagem = validarArquivoPdf(arquivo.type, arquivo.size);
      if (mensagem) {
        novosErros.arquivo = mensagem;
      }
    }

    if (observacaoAluno.trim().length > LIMITE_OBSERVACAO_ALUNO) {
      novosErros.observacaoAluno = `A observação deve ter no máximo ${LIMITE_OBSERVACAO_ALUNO} caracteres`;
    }

    return novosErros;
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novosErros = validar();
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0) return;

    const usuario = authService.usuarioLogado();
    if (!usuario || !tcc || !arquivo) return;

    setErroForm('');
    setSucesso('');
    setEnviando(true);

    try {
      const atuais = await arquivoService.listarPorTcc(tcc.id);
      const versao = proximaVersao(atuais);

      await arquivoService.criar({
        tccId: tcc.id,
        enviadoPorId: usuario.id,
        tipo: tipo as TipoArquivo,
        versao,
        nomeOriginal: arquivo.name,
        caminhoStorage: `uploads/tcc-${tcc.id}/v${versao}.pdf`,
        mimeType: arquivo.type,
        tamanhoBytes: arquivo.size,
        hashSha256: '',
        enviadoEm: new Date().toISOString(),
        status: 'PENDENTE',
        observacao: '',
        observacaoAluno: observacaoAluno.trim(),
      });

      // Avisa o orientador (RF17). Uma falha aqui não desfaz o envio.
      try {
        const orientador = await professorService.buscarPorId(tcc.orientadorId);
        const mensagem = observacaoAluno.trim()
          ? `${usuario.nome} enviou a versão v${versao} do TCC "${tcc.titulo}": "${observacaoAluno.trim()}"`
          : `${usuario.nome} enviou a versão v${versao} do TCC "${tcc.titulo}".`;
        await notificacaoService.notificar(
          orientador.usuarioId,
          undefined,
          'ENVIO_ARQUIVO',
          mensagem
        );
      } catch {
        // o envio já foi registrado; o aviso é complementar
      }

      setArquivos(await arquivoService.listarPorTcc(tcc.id));
      setTipo('');
      setArquivo(null);
      setObservacaoAluno('');
      setChaveArquivo(chaveArquivo + 1);
      setSucesso(`Versão ${versao} enviada com sucesso`);
    } catch {
      setErroForm('Não foi possível enviar o arquivo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <CabecalhoPagina
        sobretitulo={
          tcc
            ? `TCC #${tcc.id} · ${arquivos.length} VERSÃO(ÕES) ENVIADA(S)`
            : 'ALUNO'
        }
        titulo="Envio de PDF"
      />

      {sucesso && <Alert variant="success">{sucesso}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : !tcc ? (
        <Alert variant="warning">
          Cadastre seu TCC em Meu TCC antes de enviar arquivos.
        </Alert>
      ) : (
        <div className="row g-4">
          <div className="col-12 col-lg-6">
            <Card title="Nova versão">
              {erroForm && <Alert variant="danger">{erroForm}</Alert>}

              <form onSubmit={enviar}>
                <Select
                  label="Tipo de envio"
                  name="tipo"
                  value={tipo}
                  onChange={(e) => {
                    setTipo(e.target.value as TipoArquivo | '');
                    setErros({ ...erros, tipo: undefined });
                  }}
                  options={[
                    { value: 'PRE_BANCA', label: 'Pré-banca' },
                    { value: 'VERSAO_CORRIGIDA', label: 'Versão corrigida' },
                    { value: 'VERSAO_FINAL', label: 'Versão final' },
                  ]}
                  error={erros.tipo}
                />

                <FileInput
                  key={chaveArquivo}
                  label="Arquivo (PDF até 20 MB)"
                  name="arquivo"
                  accept="application/pdf"
                  onChange={escolherArquivo}
                  error={erros.arquivo}
                />

                <TextArea
                  label="Observações para o orientador (opcional)"
                  name="observacaoAluno"
                  rows={4}
                  value={observacaoAluno}
                  onChange={(e) => {
                    setObservacaoAluno(e.target.value);
                    if (erros.observacaoAluno) {
                      setErros({ ...erros, observacaoAluno: undefined });
                    }
                  }}
                  error={erros.observacaoAluno}
                />
                <p
                  className={`bt-mono small text-end mt-n2 mb-3 ${observacaoAluno.trim().length > LIMITE_OBSERVACAO_ALUNO ? 'text-danger' : 'text-muted'}`}
                >
                  {observacaoAluno.trim().length}/{LIMITE_OBSERVACAO_ALUNO}
                </p>

                <Button type="submit" className="w-100" disabled={enviando}>
                  {enviando ? 'Enviando...' : 'Enviar'}
                </Button>
              </form>
            </Card>
          </div>

          <div className="col-12 col-lg-6">
            <section className="bt-caixa-escura h-100 d-flex flex-column gap-2">
              <h2 className="bt-rotulo mb-1" style={{ color: 'var(--bt-limao)' }}>
                Regras do envio
              </h2>
              <div className="d-flex justify-content-between gap-2">
                <span>Formato aceito</span>
                <strong className="bt-mono">PDF</strong>
              </div>
              <div className="d-flex justify-content-between gap-2">
                <span>Tamanho máximo</span>
                <strong className="bt-mono">20 MB</strong>
              </div>
              <div className="d-flex justify-content-between gap-2">
                <span>Próxima versão</span>
                <strong className="bt-mono">v{proximaVersao(arquivos)}</strong>
              </div>
              <p className="small mb-0 mt-2" style={{ color: '#c9ccd2' }}>
                Cada envio fica PENDENTE até o orientador aprovar ou rejeitar.
                O orientador recebe uma notificação com a sua observação. A
                banca só pode ser solicitada com uma pré-banca aprovada.
              </p>
            </section>
          </div>

          <div className="col-12">
            <Card title="Histórico de versões">
              <Table
                data={arquivos}
                columns={[
                  {
                    header: 'Versão',
                    render: (a) => (
                      <>
                        <strong className="bt-mono">v{a.versao}</strong>
                        <div className="small text-muted">{a.tipo}</div>
                      </>
                    ),
                  },
                  {
                    header: 'Arquivo',
                    render: (a) => (
                      <>
                        <div className="text-break">{a.nomeOriginal}</div>
                        <div className="bt-mono small text-muted">
                          {tamanhoEmMb(a.tamanhoBytes)} ·{' '}
                          {new Date(a.enviadoEm).toLocaleString('pt-BR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </div>
                      </>
                    ),
                  },
                  {
                    header: 'Status',
                    render: (a) => (
                      <Badge variant={corStatusArquivo(a.status)}>{a.status}</Badge>
                    ),
                  },
                  {
                    header: 'Observações',
                    render: (a) =>
                      !a.observacaoAluno && !a.observacao ? (
                        '—'
                      ) : (
                        <div className="small" style={{ maxWidth: 360 }}>
                          {a.observacaoAluno && (
                            <div>
                              <strong>Você:</strong> {a.observacaoAluno}
                            </div>
                          )}
                          {a.observacao && (
                            <div>
                              <strong>Orientador:</strong> {a.observacao}
                            </div>
                          )}
                        </div>
                      ),
                  },
                ]}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}