import { useEffect, useState, type FormEvent } from 'react';
import {
  calcularNotaFinal,
  todosTitularesAvaliaram,
  type Avaliacao,
} from '../models/Avaliacao';
import { corStatusBanca, type Banca } from '../models/Banca';
import type { MembroBanca } from '../models/MembroBanca';
import type { Tcc } from '../models/Tcc';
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
import CabecalhoPagina from '../components/CabecalhoPagina';
import Card from '../components/Card';
import Input from '../components/Input';
import Modal from '../components/Modal';
import Select from '../components/Select';
import TextArea from '../components/TextArea';

interface Participacao {
  membro: MembroBanca;
  banca: Banca;
  tcc: Tcc;
  avaliacao: Avaliacao | null;
}

interface FormAvaliacao {
  nota: string;
  parecer: string;
  exigeCorrecoes: string;
}

const vazio: FormAvaliacao = {
  nota: '',
  parecer: '',
  exigeCorrecoes: '',
};

type ErrosAvaliacao = Partial<Record<keyof FormAvaliacao, string>>;

export default function AvaliacaoBanca() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [participacoes, setParticipacoes] = useState<Participacao[]>([]);

  const [selecionada, setSelecionada] = useState<Participacao | null>(null);
  const [form, setForm] = useState<FormAvaliacao>(vazio);
  const [erros, setErros] = useState<ErrosAvaliacao>({});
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

      const membros = await membroBancaService.listarPorProfessor(
        professores[0].id
      );

      const lista = await Promise.all(
        membros.map(async (membro) => {
          const banca = await bancaService.buscarPorId(membro.bancaId);
          const [tcc, avaliacoes] = await Promise.all([
            tccService.buscarPorId(banca.tccId),
            avaliacaoService.listarPorMembro(membro.id),
          ]);
          return { membro, banca, tcc, avaliacao: avaliacoes[0] ?? null };
        })
      );

      setParticipacoes(
        lista.filter(
          (p) =>
            p.membro.statusConvite === 'ACEITO' &&
            (p.banca.status === 'CONFIRMADA' || p.banca.status === 'REALIZADA')
        )
      );
    } catch {
      setErro('Não foi possível carregar as bancas. A API está rodando?');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  function abrirAvaliacao(p: Participacao) {
    setSelecionada(p);
    setForm(vazio);
    setErros({});
    setErroModal('');
    setSucesso('');
  }

  function validar(dados: FormAvaliacao): ErrosAvaliacao {
    const novosErros: ErrosAvaliacao = {};

    if (!dados.nota.trim()) {
      novosErros.nota = 'Informe a nota';
    } else {
      const nota = Number(dados.nota);
      if (Number.isNaN(nota) || nota < 0 || nota > 10) {
        novosErros.nota = 'A nota deve estar entre 0 e 10';
      }
    }

    if (!dados.parecer.trim()) {
      novosErros.parecer = 'Informe o parecer';
    }

    if (dados.exigeCorrecoes === '') {
      novosErros.exigeCorrecoes = 'Selecione se exige correções';
    }

    return novosErros;
  }

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const novosErros = validar(form);
    setErros(novosErros);
    if (Object.keys(novosErros).length > 0 || !selecionada) return;

    const { membro, banca } = selecionada;
    setErroModal('');
    setSalvando(true);

    try {
      if ((await avaliacaoService.listarPorMembro(membro.id)).length > 0) {
        setErroModal('Você já avaliou esta banca.');
        return;
      }

      await avaliacaoService.criar({
        membroBancaId: membro.id,
        nota: Number(form.nota),
        parecer: form.parecer.trim(),
        registradaEm: new Date().toISOString(),
        exigeCorrecoes: form.exigeCorrecoes === 'true',
      });

      const membrosBanca = await membroBancaService.listarPorBanca(banca.id);
      const listas = await Promise.all(
        membrosBanca.map((m) => avaliacaoService.listarPorMembro(m.id))
      );
      const avaliacoes = listas.flat();

      if (todosTitularesAvaliaram(membrosBanca, avaliacoes)) {
        const { notaFinal, resultado } = calcularNotaFinal(
          avaliacoes,
          membrosBanca
        );
        await bancaService.atualizar(banca.id, {
          notaFinal,
          resultado,
          status: 'REALIZADA',
        });
        await tccService.atualizar(banca.tccId, { status: resultado });
        await notificacaoService.notificarAlunoDoTcc(
          banca.tccId,
          banca.id,
          'RESULTADO',
          `Sua banca foi encerrada: nota final ${notaFinal}, resultado ${resultado}.`
        );
        setSucesso(
          `Avaliação registrada. Banca encerrada: nota final ${notaFinal}, resultado ${resultado}.`
        );
      } else {
        setSucesso('Avaliação registrada. Aguardando os demais titulares.');
      }

      setSelecionada(null);
      await carregar();
    } catch {
      setErroModal('Não foi possível registrar a avaliação.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div>
      <CabecalhoPagina
        sobretitulo={`PROFESSOR · ${participacoes.filter((p) => !p.avaliacao && p.banca.status === 'CONFIRMADA').length} BANCA(S) AGUARDANDO SUA NOTA`}
        titulo="Avaliações"
      />

      {sucesso && <Alert variant="success">{sucesso}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : participacoes.length === 0 ? (
        <Alert variant="info">
          Você não participa de nenhuma banca confirmada.
        </Alert>
      ) : (
        <div className="row g-4">
        {participacoes.map((p) => (
          <div key={p.membro.id} className="col-12 col-lg-6">
            <Card title={`Banca #${p.banca.id}`}>
              <h2 className="fs-4 mb-2">{p.tcc.titulo}</h2>
              <p className="bt-mono small mb-3">
                {new Date(p.banca.dataHoraInicio).toLocaleString('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}{' '}
                · {p.banca.duracaoMinutos} MIN · {p.banca.modalidade}
              </p>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                <span className="bt-tag">{p.membro.papel}</span>
                <Badge variant={corStatusBanca(p.banca.status)}>
                  {p.banca.status}
                </Badge>
              </div>

              {p.membro.papel === 'SUPLENTE' && (
                <Alert variant="warning">
                  Como suplente, sua nota não entra no cálculo da média final.
                </Alert>
              )}

              {p.avaliacao ? (
                <div className="d-flex gap-3 align-items-start p-3 rounded" style={{ background: 'var(--bt-fundo)' }}>
                  <span
                    className="fw-bold"
                    style={{ fontFamily: 'var(--bt-fonte-titulo)', fontSize: 40, lineHeight: 1 }}
                  >
                    {p.avaliacao.nota.toFixed(1)}
                  </span>
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="small">"{p.avaliacao.parecer}"</div>
                    <div className="bt-mono small text-muted mt-1">
                      EXIGE CORREÇÕES: {p.avaliacao.exigeCorrecoes ? 'SIM' : 'NÃO'}
                    </div>
                  </div>
                </div>
              ) : (
                p.banca.status === 'CONFIRMADA' && (
                  <Button className="w-100 py-2" onClick={() => abrirAvaliacao(p)}>
                    Avaliar banca →
                  </Button>
                )
              )}
            </Card>
          </div>
        ))}
        </div>
      )}

      <Modal
        show={selecionada !== null}
        title="Avaliar banca"
        onClose={() => setSelecionada(null)}
      >
        {erroModal && <Alert variant="danger">{erroModal}</Alert>}

        <form onSubmit={salvar} noValidate>
          <Input
            label="Nota (0 a 10)"
            name="nota"
            type="number"
            value={form.nota}
            onChange={(e) => setForm({ ...form, nota: e.target.value })}
            error={erros.nota}
          />

          <TextArea
            label="Parecer"
            name="parecer"
            value={form.parecer}
            onChange={(e) => setForm({ ...form, parecer: e.target.value })}
            error={erros.parecer}
          />

          <Select
            label="Exige correções?"
            name="exigeCorrecoes"
            value={form.exigeCorrecoes}
            onChange={(e) =>
              setForm({ ...form, exigeCorrecoes: e.target.value })
            }
            options={[
              { value: 'true', label: 'Sim' },
              { value: 'false', label: 'Não' },
            ]}
            error={erros.exigeCorrecoes}
          />

          <div className="d-flex justify-content-end gap-2">
            <Button variant="secondary" onClick={() => setSelecionada(null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? 'Salvando...' : 'Salvar'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}