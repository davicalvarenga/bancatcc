import { request } from './api';
import type {
  MembroBanca,
  NovoMembroBanca,
  StatusConvite,
} from '../models/MembroBanca';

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

  responderConvite: (
    id: number,
    statusConvite: Exclude<StatusConvite, 'PENDENTE'>
  ) =>
    request<MembroBanca>(`/membrosBanca/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        statusConvite,
        respondidoEm: new Date().toISOString(),
      }),
    }),
};
