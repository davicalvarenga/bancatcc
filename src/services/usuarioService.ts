import { request } from './api';
import type { Usuario } from '../models/Usuario';

export const usuarioService = {
  login: (email: string, senha: string) =>
    request<Usuario[]>(
      `/usuarios?email=${encodeURIComponent(email)}&senha=${encodeURIComponent(senha)}`
    ),
};