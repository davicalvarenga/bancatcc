export interface Notificacao {
  id: number;
  usuarioId: number;
  mensagem: string;
  lida: boolean;
  criadaEm: string;
}

export type NovaNotificacao = Omit<Notificacao, 'id'>;