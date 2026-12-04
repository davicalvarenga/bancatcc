import { request } from './api';
import type { Aluno } from '../models/Aluno';
import type { Notificacao, NovaNotificacao } from '../models/Notificacao';
import type { Tcc } from '../models/Tcc';

function notificar(usuarioId: number, mensagem: string): Promise<Notificacao> {
  const dados: NovaNotificacao = {
    usuarioId,
    mensagem,
    lida: false,
    criadaEm: new Date().toISOString(),
  };

  return request<Notificacao>('/notificacoes', {
    method: 'POST',
    body: JSON.stringify(dados),
  });
}

export const notificacaoService = {
  listarPorUsuario: (usuarioId: number) =>
    request<Notificacao[]>(
      `/notificacoes?usuarioId=${usuarioId}&_sort=criadaEm&_order=desc`
    ),

  marcarComoLida: (id: number) =>
    request<Notificacao>(`/notificacoes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ lida: true }),
    }),

  notificar,

  notificarAlunoDoTcc: async (
    tccId: number,
    mensagem: string
  ): Promise<Notificacao> => {
    const tcc = await request<Tcc & { aluno: Aluno }>(
      `/tccs/${tccId}?_expand=aluno`
    );
    return notificar(tcc.aluno.usuarioId, mensagem);
  },
};