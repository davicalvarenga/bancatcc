import { request } from './api';
import type { Banca, NovaBanca } from '../models/Banca';

export const bancaService = {
  listar: () => request<Banca[]>('/bancas'),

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
};