import type { Usuario, UsuarioLogado } from '../models/Usuario';

const CHAVE_STORAGE = 'usuario';

export const authService = {
  entrar: (usuario: Usuario): void => {
    const usuarioSemSenha: UsuarioLogado = {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil,
      ativo: usuario.ativo,
      criadoEm: usuario.criadoEm,
    };
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(usuarioSemSenha));
  },

  usuarioLogado: (): UsuarioLogado | null => {
    const dados = localStorage.getItem(CHAVE_STORAGE);
    return JSON.parse(dados ?? 'null') as UsuarioLogado | null;
  },

  sair: (): void => {
    localStorage.removeItem(CHAVE_STORAGE);
  },
};