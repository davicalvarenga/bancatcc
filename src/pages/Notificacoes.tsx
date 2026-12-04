import { useEffect, useState } from 'react';
import type { Notificacao } from '../models/Notificacao';
import { authService } from '../services/authService';
import { notificacaoService } from '../services/notificacaoService';
import Alert from '../components/Alert';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Table from '../components/Table';

export default function Notificacoes() {
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [erroAcao, setErroAcao] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [atualizando, setAtualizando] = useState(false);

  async function carregar() {
    try {
      const usuario = authService.usuarioLogado();
      if (!usuario) return;

      const lista = await notificacaoService.listarPorUsuario(usuario.id);
      setNotificacoes(lista);
    } catch {
      setErro(
        'Não foi possível carregar as notificações. A API está rodando?'
      );
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function marcarComoLida(id: number) {
    setErroAcao('');
    setSucesso('');
    setAtualizando(true);

    try {
      await notificacaoService.marcarComoLida(id);
      setSucesso('Notificação marcada como lida.');
      await carregar();
    } catch {
      setErroAcao('Não foi possível marcar a notificação como lida.');
    } finally {
      setAtualizando(false);
    }
  }

  async function marcarTodasComoLidas() {
    const naoLidas = notificacoes.filter((n) => !n.lida);
    if (naoLidas.length === 0) return;

    setErroAcao('');
    setSucesso('');
    setAtualizando(true);

    try {
      await Promise.all(
        naoLidas.map((n) => notificacaoService.marcarComoLida(n.id))
      );
      setSucesso('Todas as notificações foram marcadas como lidas.');
      await carregar();
    } catch {
      setErroAcao('Não foi possível marcar todas as notificações como lidas.');
    } finally {
      setAtualizando(false);
    }
  }

  const possuiNaoLidas = notificacoes.some((n) => !n.lida);

  return (
    <div className="py-4">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="mb-0">Notificações</h2>
        {!carregando && !erro && possuiNaoLidas && (
          <Button
            size="sm"
            variant="outline-secondary"
            onClick={marcarTodasComoLidas}
            disabled={atualizando}
          >
            Marcar todas como lidas
          </Button>
        )}
      </div>

      {sucesso && <Alert variant="success">{sucesso}</Alert>}
      {erroAcao && <Alert variant="danger">{erroAcao}</Alert>}

      {carregando ? (
        <div className="spinner-border" role="status" />
      ) : erro ? (
        <Alert variant="danger">{erro}</Alert>
      ) : (
        <Table
          data={notificacoes}
          columns={[
            {
              header: 'Data',
              render: (n) => new Date(n.enviadaEm).toLocaleString('pt-BR'),
            },
            {
              header: 'Tipo',
              render: (n) => <Badge variant="info">{n.tipo}</Badge>,
            },
            { header: 'Mensagem', render: (n) => n.mensagem },
            {
              header: 'Status',
              render: (n) => (
                <Badge variant={n.lida ? 'secondary' : 'warning'}>
                  {n.lida ? 'Lida' : 'Nova'}
                </Badge>
              ),
            },
          ]}
          renderActions={(n) =>
            n.lida ? (
              '—'
            ) : (
              <Button
                size="sm"
                variant="outline-primary"
                onClick={() => marcarComoLida(n.id)}
                disabled={atualizando}
              >
                Marcar como lida
              </Button>
            )
          }
        />
      )}
    </div>
  );
}