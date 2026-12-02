import { request } from './api';
import type { Periodo, NovoPeriodo } from '../models/Periodo';

export const periodoService = {
  listar: () => request<Periodo[]>('/periodos'),

  buscarPorId: (id: number) => request<Periodo>(`/periodos/${id}`),

  criar: (dados: NovoPeriodo) =>
    request<Periodo>('/periodos', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),

  atualizar: (id: number, dados: Partial<Periodo>) =>
    request<Periodo>(`/periodos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dados),
    }),

  excluir: (id: number) =>
    request<void>(`/periodos/${id}`, {
      method: 'DELETE',
    }),
};