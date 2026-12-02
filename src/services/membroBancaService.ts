import { request } from './api';
import type { MembroBanca, NovoMembroBanca } from '../models/MembroBanca';

export const membroBancaService = {
  listarPorBanca: (bancaId: number) =>
    request<MembroBanca[]>(`/membrosBanca?bancaId=${bancaId}`),

  listarPorProfessor: (professorId: number) =>
    request<MembroBanca[]>(`/membrosBanca?professorId=${professorId}`),

  criar: (dados: NovoMembroBanca) =>
    request<MembroBanca>('/membrosBanca', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),
};