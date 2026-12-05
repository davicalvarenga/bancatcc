import { request } from './api';
import type { Aluno } from '../models/Aluno';
import type {
  Notificacao,
  NovaNotificacao,
  TipoNotificacao,
} from '../models/Notificacao';
import type { Tcc } from '../models/Tcc';
import type { Usuario } from '../models/Usuario';

// bancaId é opcional no MER: avisos de envio de arquivo não estão ligados a uma banca.
function notificar(
  usuarioId: number,
  bancaId: number | undefined,
  tipo: TipoNotificacao,
  mensagem: string
): Promise<Notificacao> {
  const dados: NovaNotificacao = {
    usuarioId,
    tipo,
    mensagem,
    lida: false,
    enviadaEm: new Date().toISOString(),
  };
  if (bancaId !== undefined) dados.bancaId = bancaId;

  return request<Notificacao>('/notificacoes', {
    method: 'POST',
    body: JSON.stringify(dados),
  });
}

export const notificacaoService = {
  listarPorUsuario: (usuarioId: number) =>
    request<Notificacao[]>(
      `/notificacoes?usuarioId=${usuarioId}&_sort=enviadaEm&_order=desc`
    ),

  marcarComoLida: (id: number) =>
    request<Notificacao>(`/notificacoes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ lida: true }),
    }),

  notificar,

  notificarAlunoDoTcc: async (
    tccId: number,
    bancaId: number,
    tipo: TipoNotificacao,
    mensagem: string
  ): Promise<Notificacao> => {
    const tcc = await request<Tcc & { aluno: Aluno }>(
      `/tccs/${tccId}?_expand=aluno`
    );
    return notificar(tcc.aluno.usuarioId, bancaId, tipo, mensagem);
  },

  notificarCoordenadores: async (
    bancaId: number,
    tipo: TipoNotificacao,
    mensagem: string
  ): Promise<void> => {
    const coordenadores = await request<Usuario[]>(
      '/usuarios?perfil=COORDENADOR'
    );
    // Uma gravação por vez: o JSON Server com --watch pode cair com várias
    // escritas simultâneas no db.json.
    for (const c of coordenadores) {
      await notificar(c.id, bancaId, tipo, mensagem);
    }
  },
};
