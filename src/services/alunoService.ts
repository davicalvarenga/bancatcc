import { request } from './api';
import type { Aluno, AlunoComUsuario } from '../models/Aluno';

export const alunoService = {
  listarComUsuario: () =>
    request<AlunoComUsuario[]>('/alunos?_expand=usuario'),

  buscarPorUsuario: (usuarioId: number) =>
    request<Aluno[]>(`/alunos?usuarioId=${usuarioId}`),
};