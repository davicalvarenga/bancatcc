export type TipoArquivo = 'PRE_BANCA' | 'VERSAO_CORRIGIDA' | 'VERSAO_FINAL';

export type StatusArquivo =
  | 'PENDENTE'
  | 'APROVADO_ORIENTADOR'
  | 'REJEITADO'
  | 'PUBLICADO';

export interface ArquivoTcc {
  id: number;
  tccId: number;
  enviadoPorId: number;
  tipo: TipoArquivo;
  versao: number;
  nomeOriginal: string;
  caminhoStorage: string;
  mimeType: string;
  tamanhoBytes: number;
  hashSha256: string;
  enviadoEm: string;
  status: StatusArquivo;
  observacao: string;
}

export type NovoArquivoTcc = Omit<ArquivoTcc, 'id'>;