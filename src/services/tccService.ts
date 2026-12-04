import { request } from './api';
import type { Tcc, NovoTcc } from '../models/Tcc';

export const tccService = {
  listar: () => request<Tcc[]>('/tccs'),

  listarPorAluno: (alunoId: number) =>
    request<Tcc[]>(`/tccs?alunoId=${alunoId}`),

  listarPorOrientador: (orientadorId: number) =>
    request<Tcc[]>(`/tccs?orientadorId=${orientadorId}`),

  listarPorCoorientador: (coorientadorId: number) =>
    request<Tcc[]>(`/tccs?coorientadorId=${coorientadorId}`),

  listarPorPeriodo: (periodoId: number) =>
    request<Tcc[]>(`/tccs?periodoId=${periodoId}`),

  buscarPorId: (id: number) => request<Tcc>(`/tccs/${id}`),

  criar: (dados: NovoTcc) =>
    request<Tcc>('/tccs', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),

  atualizar: (id: number, dados: Partial<Tcc>) =>
    request<Tcc>(`/tccs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dados),
    }),
};