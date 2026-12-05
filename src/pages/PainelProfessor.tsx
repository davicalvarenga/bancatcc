import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  corStatusArquivo,
  tamanhoEmMb,
  type ArquivoTcc,
} from '../models/ArquivoTcc';
import type { Banca } from '../models/Banca';
import type { MembroBanca } from '../models/MembroBanca';
import { corStatusTcc, type Tcc } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { arquivoService } from '../services/arquivoService';
import { authService } from '../services/authService';
import { avaliacaoService } from '../services/avaliacaoService';
import { bancaService } from '../services/bancaService';
import { membroBancaService } from '../services/membroBancaService';
import { notificacaoService } from '../services/notificacaoService';
import { professorService } from '../services/professorService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import TextArea from '../components/TextArea';

interface Orientacao {
  tcc: Tcc;
  nomeAluno: string;
  matricula: string;
  arquivos: ArquivoTcc[];
}

interface BancaParaAvaliar {
  membro: MembroBanca;
  banca: Banca;
  tcc: Tcc;
  nomeAluno: string;
}

interface Selecao {
  tccId: number;
  arquivoId: number;
}

function diaMes(dataIso: string): string {
  const d = new Date(dataIso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function hora(dataIso: string): string {
  const d = new Date(dataIso);
  return `${String(d.getHours()).padStart(2, '0')}H${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function PainelProfessor() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [orientacoes, setOrientacoes] = useState<Orientacao[]>([]);
  const [bancasParaAvaliar, setBancasParaAvaliar] = useState<
    BancaParaAvaliar[]
  >([]);

  const [convites, setConvites] = useState<BancaParaAvaliar[]>([]);
  const [respondendo, setRespondendo] = useState<number | null>(null);
  const [erroConvite, setErroConvite] = useState('');

  const [selecao, setSelecao] = useState<Selecao | null>(null);
  const [observacao, setObservacao] = useState('');
  const [erroObservacao, setErroObservacao] = useState('');
  const [erroDecisao, setErroDecisao] = useState('');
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
      const professorId = professores[0].id;

      const [tccs, alunos, membros] = await Promise.all([
        tccService.listarPorOrientador(professorId),
        alunoService.listarComUsuario(),
        membroBancaService.listarPorProfessor(professorId),
      ]);

      function dadosAluno(alunoId: number) {
        const aluno = alunos.find((a) => a.id === alunoId);
        return {
          nomeAluno: aluno?.usuario.nome ?? 'Aluno não encontrado',
          matricula: aluno?.matricula ?? '',
        };
      }

      const lista = await Promise.all(
        tccs.map(async (tcc) => ({
          tcc,
          ...dadosAluno(tcc.alunoId),
          arquivos: (await arquivoService.listarPorTcc(tcc.id)).sort(
            (a, b) => b.versao - a.versao
          ),
        }))
      );

      const participacoes = await Promise.all(
        membros.map(async (membro) => {
          const [banca, avaliacoes] = await Promise.all([
            bancaService.buscarPorId(membro.bancaId),
            avaliacaoService.listarPorMembro(membro.id),
          ]);
          const tcc = await tccService.buscarPorId(banca.tccId);
          return {
            membro,
            banca,
            tcc,
            nomeAluno: dadosAluno(tcc.alunoId).nomeAluno,
            avaliada: avaliacoes.length > 0,
          };
        })
      );

      setOrientacoes(lista);
      setConvites(
        participacoes.filter(
          (p) =>
            p.membro.statusConvite === 'PENDENTE' &&
            (p.banca.status === 'SOLICITADA' ||
              p.banca.status === 'REAGENDADA' ||
              p.banca.status === 'CONFIRMADA')
        )
      );
      setBancasParaAvaliar(
        participacoes.filter(
          (p) =>
            p.banca.status === 'CONFIRMADA' &&
            p.membro.statusConvite === 'ACEITO' &&
            !p.avaliada
        )
      );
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

  const pendentes = orientacoes.flatMap((o) =>
    o.arquivos
      .filter((a) => a.status === 'PENDENTE')
      .map((a) => ({ orientacao: o, arquivo: a }))
  );
  const resolvidos = orientacoes.flatMap((o) =>
    o.arquivos
      .filter((a) => a.status !== 'PENDENTE')
      .map((a) => ({ orientacao: o, arquivo: a }))
  );

  // Item aberto no painel: o escolhido, senão a primeira pendência, senão a última versão resolvida.
  const aberto =
    [...pendentes, ...resolvidos].find(
      (p) =>
        selecao !== null &&
        p.orientacao.tcc.id === selecao.tccId &&
        p.arquivo.id === selecao.arquivoId
    ) ??
    pendentes[0] ??
    resolvidos[0] ??
    null;

  const totalAguardando =
    pendentes.length + convites.length + bancasParaAvaliar.length;

  async function responderConvite(
    p: BancaParaAvaliar,
    resposta: 'ACEITO' | 'RECUSADO'
  ) {
    setErroConvite('');
    setSucesso('');
    setRespondendo(p.membro.id);

    try {
      await membroBancaService.responderConvite(p.membro.id, resposta);

      const usuario = authService.usuarioLogado();
      await notificacaoService.notificarCoordenadores(
        p.banca.id,
        'CONVITE',
        `${usuario?.nome ?? 'Um professor'} ${resposta === 'ACEITO' ? 'aceitou' : 'recusou'} o convite de ${p.membro.papel.toLowerCase()} na banca de ${p.nomeAluno}.`
      );

      setSucesso(
        resposta === 'ACEITO' ? 'Convite aceito' : 'Convite recusado'
      );
      await carregar();
    } catch {
      setErroConvite('Não foi possível responder ao convite.');
    } finally {
      setRespondendo(null);
    }
  }

  function abrir(o: Orientacao, a: ArquivoTcc) {
    setSelecao({ tccId: o.tcc.id, arquivoId: a.id });
    setObservacao('');
    setErroObservacao('');
    setErroDecisao('');
  }

  async function decidir(acao: 'APROVAR' | 'REJEITAR') {
    if (!aberto) return;
    const { orientacao, arquivo } = aberto;

    if (acao === 'REJEITAR' && !observacao.trim()) {
      setErroObservacao('Informe o motivo da rejeição');
      return;
    }

    setErroObservacao('');
    setErroDecisao('');
    setSucesso('');
    setSalvando(true);

    try {
      if (acao === 'APROVAR') {
        await arquivoService.atualizar(arquivo.id, {
          status: 'APROVADO_ORIENTADOR',
          observacao: observacao.trim(),
        });

        if (
          arquivo.tipo === 'PRE_BANCA' &&
          orientacao.tcc.status === 'EM_ANDAMENTO'
        ) {
          await tccService.atualizar(orientacao.tcc.id, {
            status: 'APTO_BANCA',
          });
        }
      } else {
        await arquivoService.atualizar(arquivo.id, {
          status: 'REJEITADO',
          observacao: observacao.trim(),
        });
      }

      setSucesso(
        acao === 'APROVAR'
          ? `Versão v${arquivo.versao} aprovada`
          : `Versão v${arquivo.versao} rejeitada`
      );
      setObservacao('');
      setSelecao(null);
      await carregar();
    } catch {
      setErroDecisao('Não foi possível registrar a decisão.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-4">
      <section className="d-flex flex-column gap-2">
        <span className="bt-sobretitulo">
          {totalAguardando === 1
            ? '1 ITEM AGUARDANDO VOCÊ'
            : `${totalAguardando} ITENS AGUARDANDO VOCÊ`}
        </span>
        <h1 className="bt-titulo-pagina">Sua mesa</h1>
      </section>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : orientacoes.length === 0 &&
        convites.length === 0 &&
        bancasParaAvaliar.length === 0 ? (
        <Alert variant="info">
          Você não orienta nenhum TCC nem tem convites ou bancas para avaliar.
        </Alert>
      ) : (
        <div className="d-flex flex-wrap gap-4 align-items-start">
          <nav
            aria-label="Pendências"
            className="d-flex flex-column gap-2"
            style={{ flex: '1 1 340px', minWidth: 0 }}
          >
            <h2 className="bt-rotulo mb-1">Para fazer</h2>

            {totalAguardando === 0 && (
              <p className="text-muted mb-0">Nada pendente.</p>
            )}

            {erroConvite && <Alert variant="danger">{erroConvite}</Alert>}

            {convites.map((p) => (
              <div key={p.membro.id} className="bt-item">
                <span className="d-flex justify-content-between align-items-center gap-2 w-100">
                  <Badge variant="info">RESPONDER CONVITE</Badge>
                  <span className="bt-mono small text-muted">
                    {diaMes(p.banca.dataHoraInicio)}{' '}
                    {hora(p.banca.dataHoraInicio)}
                  </span>
                </span>
                <span className="fw-bold">
                  {p.nomeAluno} · {p.membro.papel.toLowerCase()}
                </span>
                <span className="small">{p.tcc.titulo}</span>
                <span className="d-flex gap-2 w-100 mt-1">
                  <Button
                    size="sm"
                    variant="success"
                    className="flex-fill"
                    disabled={respondendo !== null}
                    onClick={() => responderConvite(p, 'ACEITO')}
                  >
                    Aceitar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    className="flex-fill"
                    disabled={respondendo !== null}
                    onClick={() => {
                      if (window.confirm('Recusar o convite para esta banca?')) {
                        responderConvite(p, 'RECUSADO');
                      }
                    }}
                  >
                    Recusar
                  </Button>
                </span>
              </div>
            ))}

            {pendentes.map(({ orientacao, arquivo }) => (
              <button
                key={arquivo.id}
                type="button"
                className={`bt-item ${aberto?.arquivo.id === arquivo.id ? 'selecionado' : ''}`.trim()}
                aria-current={aberto?.arquivo.id === arquivo.id}
                onClick={() => abrir(orientacao, arquivo)}
              >
                <span className="d-flex justify-content-between align-items-center gap-2 w-100">
                  <Badge variant="warning">APROVAR PDF</Badge>
                  <span className="bt-mono small text-muted">
                    {diaMes(arquivo.enviadoEm)}
                  </span>
                </span>
                <span className="fw-bold">
                  {orientacao.nomeAluno} · v{arquivo.versao}
                </span>
                <span className="small">{orientacao.tcc.titulo}</span>
              </button>
            ))}

            {bancasParaAvaliar.map((p) => (
              <Link key={p.membro.id} to="/avaliacoes" className="bt-item">
                <span className="d-flex justify-content-between align-items-center gap-2 w-100">
                  <Badge variant="primary">AVALIAR BANCA</Badge>
                  <span className="bt-mono small text-muted">
                    {diaMes(p.banca.dataHoraInicio)}{' '}
                    {hora(p.banca.dataHoraInicio)}
                  </span>
                </span>
                <span className="fw-bold">
                  {p.nomeAluno} · {p.membro.papel.toLowerCase()}
                </span>
                <span className="small">{p.tcc.titulo}</span>
              </Link>
            ))}

            {resolvidos.length > 0 && (
              <>
                <h2 className="bt-rotulo mt-3 mb-1 text-muted">Resolvido</h2>
                {resolvidos.map(({ orientacao, arquivo }) => (
                  <button
                    key={arquivo.id}
                    type="button"
                    className={`bt-item resolvido ${aberto?.arquivo.id === arquivo.id ? 'selecionado' : ''}`.trim()}
                    onClick={() => abrir(orientacao, arquivo)}
                  >
                    <span>
                      {orientacao.nomeAluno} · v{arquivo.versao}{' '}
                      {arquivo.status === 'REJEITADO' ? 'rejeitada' : 'aprovada'}
                    </span>
                    <span className="bt-mono small">
                      {diaMes(arquivo.enviadoEm)}
                    </span>
                  </button>
                ))}
              </>
            )}
          </nav>

          {aberto && (
            <section
              aria-label="Detalhe"
              className="bt-caixa p-0 d-flex flex-column"
              style={{ flex: '999 1 600px', minWidth: 0 }}
            >
              <div
                className="p-4 d-flex flex-column gap-2"
                style={{ borderBottom: '2px solid var(--bt-tinta)' }}
              >
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className="bt-sobretitulo">
                    TCC #{aberto.orientacao.tcc.id} · ORIENTANDO{' '}
                    {aberto.orientacao.nomeAluno.toUpperCase()}
                    {aberto.orientacao.matricula &&
                      ` · ${aberto.orientacao.matricula}`}
                  </span>
                  <Badge variant={corStatusTcc(aberto.orientacao.tcc.status)}>
                    {aberto.orientacao.tcc.status}
                  </Badge>
                </div>
                <h2 className="mb-0">{aberto.orientacao.tcc.titulo}</h2>
              </div>

              <div className="p-4 d-flex flex-wrap gap-4">
                <div className="bt-pdf" aria-hidden="true">
                  <span
                    className="badge text-bg-dark align-self-start"
                    style={{ borderWidth: 0 }}
                  >
                    PDF
                  </span>
                  <span>
                    <span className="bt-pdf-linha" style={{ width: '90%' }} />
                    <span className="bt-pdf-linha" style={{ width: '75%' }} />
                    <span className="bt-pdf-linha" style={{ width: '82%' }} />
                  </span>
                  <span className="small fw-semibold text-break">
                    {aberto.arquivo.nomeOriginal}
                  </span>
                </div>

                <div
                  className="flex-grow-1 d-flex flex-column gap-2"
                  style={{ flexBasis: 320, minWidth: 0 }}
                >
                  <div className="d-flex flex-wrap align-items-baseline gap-3">
                    <span
                      className="fw-bold"
                      style={{
                        fontFamily: 'var(--bt-fonte-titulo)',
                        fontSize: 44,
                        lineHeight: 1,
                      }}
                    >
                      v{aberto.arquivo.versao}
                    </span>
                    <span className="bt-mono small">
                      {aberto.arquivo.tipo} ·{' '}
                      {tamanhoEmMb(aberto.arquivo.tamanhoBytes)} ·{' '}
                      {diaMes(aberto.arquivo.enviadoEm)}{' '}
                      {hora(aberto.arquivo.enviadoEm)}
                    </span>
                    <Badge variant={corStatusArquivo(aberto.arquivo.status)}>
                      {aberto.arquivo.status}
                    </Badge>
                  </div>

                  <div
                    className="p-3 rounded"
                    style={{ background: 'var(--bt-fundo)' }}
                  >
                    <div className="bt-rotulo mb-1" style={{ fontSize: '0.7rem' }}>
                      Mensagem do aluno
                    </div>
                    <div className="small">
                      {aberto.arquivo.observacaoAluno
                        ? `"${aberto.arquivo.observacaoAluno}"`
                        : 'O aluno não deixou observação neste envio.'}
                    </div>
                  </div>

                  {aberto.arquivo.status === 'PENDENTE' ? (
                    <>
                      {erroDecisao && (
                        <Alert variant="danger">{erroDecisao}</Alert>
                      )}
                      <TextArea
                        label="Observação para o aluno (obrigatória ao rejeitar)"
                        name="observacao"
                        rows={4}
                        value={observacao}
                        onChange={(e) => setObservacao(e.target.value)}
                        error={erroObservacao}
                      />
                      <div className="d-flex flex-wrap gap-2">
                        <Button
                          variant="success"
                          className="flex-fill py-2"
                          disabled={salvando}
                          onClick={() => decidir('APROVAR')}
                        >
                          {salvando ? 'Salvando...' : 'Aprovar versão'}
                        </Button>
                        <Button
                          variant="outline-secondary"
                          className="flex-fill py-2"
                          disabled={salvando}
                          onClick={() => decidir('REJEITAR')}
                        >
                          Rejeitar
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="mb-0">
                      <span className="bt-rotulo d-block mb-1" style={{ fontSize: '0.7rem' }}>
                        Seu retorno
                      </span>
                      {aberto.arquivo.observacao
                        ? `"${aberto.arquivo.observacao}"`
                        : 'Sem observação.'}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-4 pb-4 d-flex flex-column gap-2">
                <h3 className="bt-rotulo mb-0">Histórico de versões</h3>
                <ol className="list-unstyled mb-0 border-top">
                  {aberto.orientacao.arquivos.map((a) => (
                    <li
                      key={a.id}
                      className="d-flex align-items-start gap-3 py-2 border-bottom"
                    >
                      <span className="bt-mono fw-bold flex-shrink-0" style={{ width: 32 }}>
                        v{a.versao}
                      </span>
                      <div className="flex-grow-1 small" style={{ minWidth: 0 }}>
                        <div className="text-break">{a.nomeOriginal}</div>
                        {a.observacaoAluno && (
                          <div className="text-muted text-break">
                            Aluno: "{a.observacaoAluno}"
                          </div>
                        )}
                        {a.observacao && (
                          <div className="text-muted text-break">
                            Você: "{a.observacao}"
                          </div>
                        )}
                      </div>
                      <span className="bt-mono small text-muted flex-shrink-0">
                        {diaMes(a.enviadoEm)}
                      </span>
                      <span className="flex-shrink-0">
                        <Badge variant={corStatusArquivo(a.status)}>
                          {a.status}
                        </Badge>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
