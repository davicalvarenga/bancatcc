import { request } from './api';
import type { Avaliacao, NovaAvaliacao } from '../models/Avaliacao';

export const avaliacaoService = {
  listar: () => request<Avaliacao[]>('/avaliacoes'),

  listarPorMembro: (membroBancaId: number) =>
    request<Avaliacao[]>(`/avaliacoes?membroBancaId=${membroBancaId}`),

  criar: (dados: NovaAvaliacao) =>
    request<Avaliacao>('/avaliacoes', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),
};