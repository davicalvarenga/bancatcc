export interface Ata {
  id: number;
  bancaId: number;
  caminhoPdf: string;
  geradaEm: string;
  assinada: boolean;
}

export type NovaAta = Omit<Ata, 'id'>;