import { request } from './api';
import type { Banca, BancaDetalhada, NovaBanca } from '../models/Banca';
import type { Sala } from '../models/Sala';
import type { Tcc } from '../models/Tcc';

export const bancaService = {
  listar: () => request<Banca[]>('/bancas'),

  // A sala é juntada aqui em vez de usar _expand=sala: banca remota não tem
  // salaId, e o _expand do JSON Server responde erro 500 nesse caso.
  listarDetalhado: async (): Promise<BancaDetalhada[]> => {
    const [bancas, salas] = await Promise.all([
      request<(Banca & { tcc: Tcc })[]>(
        '/bancas?_expand=tcc&_sort=dataHoraInicio&_order=asc'
      ),
      request<Sala[]>('/salas'),
    ]);
    return bancas.map((b) => ({
      ...b,
      sala: salas.find((s) => s.id === b.salaId),
    }));
  },

  listarPorTcc: (tccId: number) => request<Banca[]>(`/bancas?tccId=${tccId}`),

  listarPorSala: (salaId: number) =>
    request<Banca[]>(`/bancas?salaId=${salaId}`),

  buscarPorId: (id: number) => request<Banca>(`/bancas/${id}`),

  criar: (dados: NovaBanca) =>
    request<Banca>('/bancas', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),

  atualizar: (id: number, dados: Partial<Banca>) =>
    request<Banca>(`/bancas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dados),
    }),

  excluir: (id: number) =>
    request<void>(`/bancas/${id}`, {
      method: 'DELETE',
    }),
};