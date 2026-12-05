import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Banca } from '../models/Banca';
import { proximaAcaoAluno } from '../models/Tcc';
import { alunoService } from '../services/alunoService';
import { arquivoService } from '../services/arquivoService';
import { authService } from '../services/authService';
import { avaliacaoService } from '../services/avaliacaoService';
import { bancaService } from '../services/bancaService';
import { membroBancaService } from '../services/membroBancaService';
import { professorService } from '../services/professorService';
import { tccService } from '../services/tccService';
import Alert from '../components/Alert';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Card from '../components/Card';

interface Acao {
  texto: string;
  caminho: string;
}

export default function Painel() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [bancas, setBancas] = useState<Banca[]>([]);
  const [acoes, setAcoes] = useState<Acao[]>([]);

  async function carregar() {
    try {
      const usuario = authService.usuarioLogado();
      if (!usuario) return;

      // Indicadores por perfil: coordenador vê todas; professor, as bancas
      // de que participa; aluno, as do próprio TCC.
      const todas = await bancaService.listar();
      let visiveis: Banca[] = todas;

      const lista: Acao[] = [];

      switch (usuario.perfil) {
        case 'COORDENADOR': {
          const pendentes = todas.filter(
            (b) => b.status === 'SOLICITADA' || b.status === 'REAGENDADA'
          ).length;

          if (pendentes > 0) {
            lista.push({
              texto: `${pendentes} banca(s) aguardando confirmação`,
              caminho: '/agenda',
            });
          }
          break;
        }

        case 'PROFESSOR': {
          const professores = await professorService.buscarPorUsuario(
            usuario.id
          );

          visiveis = [];
          if (professores.length > 0) {
            const professorId = professores[0].id;

            const tccs = await tccService.listarPorOrientador(professorId);
            const arquivosPorTcc = await Promise.all(
              tccs.map((t) => arquivoService.listarPorTcc(t.id))
            );
            const versoesPendentes = arquivosPorTcc
              .flat()
              .filter((a) => a.status === 'PENDENTE').length;

            if (versoesPendentes > 0) {
              lista.push({
                texto: `${versoesPendentes} versão(ões) aguardando sua aprovação`,
                caminho: '/professor',
              });
            }

            const membros =
              await membroBancaService.listarPorProfessor(professorId);
            const participacoes = await Promise.all(
              membros.map(async (m) => {
                const [banca, avaliacoes] = await Promise.all([
                  bancaService.buscarPorId(m.bancaId),
                  avaliacaoService.listarPorMembro(m.id),
                ]);
                return { membro: m, banca, avaliada: avaliacoes.length > 0 };
              })
            );
            visiveis = participacoes.map((p) => p.banca);

            const convitesPendentes = participacoes.filter(
              (p) =>
                p.membro.statusConvite === 'PENDENTE' &&
                p.banca.status !== 'CANCELADA' &&
                p.banca.status !== 'REALIZADA'
            ).length;

            if (convitesPendentes > 0) {
              lista.push({
                texto: `${convitesPendentes} convite(s) de banca para responder`,
                caminho: '/professor',
              });
            }

            const bancasParaAvaliar = participacoes.filter(
              (p) =>
                p.banca.status === 'CONFIRMADA' &&
                p.membro.statusConvite === 'ACEITO' &&
                !p.avaliada
            ).length;

            if (bancasParaAvaliar > 0) {
              lista.push({
                texto: `${bancasParaAvaliar} banca(s) para avaliar`,
                caminho: '/avaliacoes',
              });
            }
          }
          break;
        }

        case 'ALUNO': {
          const alunos = await alunoService.buscarPorUsuario(usuario.id);

          visiveis = [];
          if (alunos.length > 0) {
            const tccs = await tccService.listarPorAluno(alunos[0].id);
            lista.push(proximaAcaoAluno(tccs[0]?.status ?? null));
            if (tccs[0]) visiveis = todas.filter((b) => b.tccId === tccs[0].id);
          }
          break;
        }
      }

      setBancas(visiveis);
      setAcoes(lista);
    } catch {
      setErro('Não foi possível carregar o painel. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const solicitadas = bancas.filter((b) => b.status === 'SOLICITADA').length;
  const confirmadas = bancas.filter((b) => b.status === 'CONFIRMADA').length;
  const realizadas = bancas.filter((b) => b.status === 'REALIZADA').length;

  const usuario = authService.usuarioLogado();
  const primeiroNome = usuario?.nome.split(' ')[0] ?? '';
  const indicadores = [
    { rotulo: 'Solicitadas', valor: solicitadas },
    { rotulo: 'Confirmadas', valor: confirmadas },
    { rotulo: 'Realizadas', valor: realizadas },
  ];

  return (
    <div>
      <CabecalhoPagina
        sobretitulo={`PAINEL · ${usuario?.perfil ?? ''}`}
        titulo={`Olá, ${primeiroNome}.`}
      />

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <div className="row g-4">
          {indicadores.map((i) => (
            <div key={i.rotulo} className="col-12 col-md-4">
              <Card title={`Bancas ${i.rotulo.toLowerCase()}`}>
                <span className="bt-contador-numero" style={{ fontSize: '3.5rem' }}>
                  {String(i.valor).padStart(2, '0')}
                </span>
              </Card>
            </div>
          ))}

          <div className="col-12">
            <Card title="Próximas ações">
              {acoes.length === 0 ? (
                <p className="text-muted mb-0">Nenhuma ação pendente.</p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {acoes.map((a) => (
                    <Link key={a.texto} to={a.caminho} className="bt-item">
                      <span className="d-flex justify-content-between align-items-center gap-2 w-100">
                        <span className="fw-bold">{a.texto}</span>
                        <span aria-hidden="true">→</span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}