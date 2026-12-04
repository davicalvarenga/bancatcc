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

      const todas = await bancaService.listar();
      setBancas(todas);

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
                return { banca, avaliada: avaliacoes.length > 0 };
              })
            );
            const bancasParaAvaliar = participacoes.filter(
              (p) => p.banca.status === 'CONFIRMADA' && !p.avaliada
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

          if (alunos.length > 0) {
            const tccs = await tccService.listarPorAluno(alunos[0].id);
            lista.push(proximaAcaoAluno(tccs[0]?.status ?? null));
          }
          break;
        }
      }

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

  return (
    <div className="py-4">
      <h2 className="mb-3">Painel</h2>

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-12 col-md-4">
              <Card title="Solicitadas">
                <p className="display-6 mb-0">{solicitadas}</p>
              </Card>
            </div>
            <div className="col-12 col-md-4">
              <Card title="Confirmadas">
                <p className="display-6 mb-0">{confirmadas}</p>
              </Card>
            </div>
            <div className="col-12 col-md-4">
              <Card title="Realizadas">
                <p className="display-6 mb-0">{realizadas}</p>
              </Card>
            </div>
          </div>

          <Card title="Próximas ações">
            {acoes.length === 0 ? (
              <p className="mb-0">Nenhuma ação pendente</p>
            ) : (
              <ul className="list-group">
                {acoes.map((a) => (
                  <li key={a.texto} className="list-group-item">
                    <Link to={a.caminho}>{a.texto}</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}