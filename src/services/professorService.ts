import { request } from './api';
import type {
  NovoProfessor,
  Professor,
  ProfessorComUsuario,
} from '../models/Professor';

export const professorService = {
  listar: () => request<Professor[]>('/professores'),

  listarComUsuario: () =>
    request<ProfessorComUsuario[]>('/professores?_expand=usuario'),

  buscarPorId: (id: number) => request<Professor>(`/professores/${id}`),

  buscarPorUsuario: (usuarioId: number) =>
    request<Professor[]>(`/professores?usuarioId=${usuarioId}`),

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