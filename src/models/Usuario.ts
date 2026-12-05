export type PerfilUsuario = 'ALUNO' | 'PROFESSOR' | 'COORDENADOR';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  senha: string;
  perfil: PerfilUsuario;
  ativo: boolean;
  criadoEm: string;
}

export type NovoUsuario = Omit<Usuario, 'id'>;

export type UsuarioLogado = Omit<Usuario, 'senha'>;

export function paginaInicial(perfil: PerfilUsuario): string {
  switch (perfil) {
    case 'ALUNO':
      return '/aluno';
    case 'PROFESSOR':
      return '/professor';
    case 'COORDENADOR':
      return '/salas';
  }
}
