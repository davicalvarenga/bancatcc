import { request } from './api';
import type { Aluno } from '../models/Aluno';

export const alunoService = {
  buscarPorUsuario: (usuarioId: number) =>
    request<Aluno[]>(`/alunos?usuarioId=${usuarioId}`),
};