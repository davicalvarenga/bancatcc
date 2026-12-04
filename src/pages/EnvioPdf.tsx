import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  corStatusArquivo,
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
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Card from '../components/Card';
import FileInput from '../components/FileInput';
import Select from '../components/Select';
import Table from '../components/Table';

interface ErrosEnvio {
  tipo?: string;
  arquivo?: string;
}

export default function EnvioPdf() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const [tcc, setTcc] = useState<Tcc | null>(null);
  const [arquivos, setArquivos] = useState<ArquivoTcc[]>([]);

  const [tipo, setTipo] = useState<TipoArquivo | ''>('');
  const [arquivo, setArquivo] = useState<File | null>(null);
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
      });

      setArquivos(await arquivoService.listarPorTcc(tcc.id));
      setTipo('');
      setArquivo(null);
      setChaveArquivo(chaveArquivo + 1);
      setSucesso(`Versão ${versao} enviada com sucesso`);
    } catch {
      setErroForm('Não foi possível enviar o arquivo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="py-4">
      <h2 className="mb-3">Envio de PDF</h2>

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
                  onChange={(e) => setTipo(e.target.value as TipoArquivo | '')}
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

                <Button type="submit" className="w-100" disabled={enviando}>
                  {enviando ? 'Enviando...' : 'Enviar'}
                </Button>
              </form>
            </Card>
          </div>

          <div className="col-12">
            <Card title="Histórico de versões">
              <Table
                data={arquivos}
                columns={[
                  { header: 'Versão', render: (a) => `v${a.versao}` },
                  { header: 'Tipo', render: (a) => a.tipo },
                  { header: 'Arquivo', render: (a) => a.nomeOriginal },
                  { header: 'Tamanho', render: (a) => tamanhoEmMb(a.tamanhoBytes) },
                  {
                    header: 'Enviado em',
                    render: (a) => new Date(a.enviadoEm).toLocaleString('pt-BR'),
                  },
                  {
                    header: 'Status',
                    render: (a) => (
                      <Badge variant={corStatusArquivo(a.status)}>{a.status}</Badge>
                    ),
                  },
                  { header: 'Observação', render: (a) => a.observacao || '—' },
                ]}
              />
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}