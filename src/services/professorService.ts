import { request } from './api';
import type { Professor, NovoProfessor } from '../models/Professor';

export const professorService = {
  listar: () => request<Professor[]>('/professores'),

  buscarPorId: (id: number) => request<Professor>(`/professores/${id}`),

  criar: (dados: NovoProfessor) =>
    request<Professor>('/professores', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),

  atualizar: (id: number, dados: Partial<Professor>) =>
    request<Professor>(`/professores/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dados),
    }),

  excluir: (id: number) =>
    request<void>(`/professores/${id}`, {
      method: 'DELETE',
    }),
};