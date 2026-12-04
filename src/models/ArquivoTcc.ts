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

export const TAMANHO_MAXIMO_PDF = 20 * 1024 * 1024;

export function tamanhoEmMb(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function validarArquivoPdf(
  mimeType: string,
  tamanhoBytes: number
): string {
  if (mimeType !== 'application/pdf') {
    return 'O arquivo deve estar no formato PDF';
  }

  if (tamanhoBytes > TAMANHO_MAXIMO_PDF) {
    return `O arquivo deve ter no máximo 20 MB (este tem ${tamanhoEmMb(tamanhoBytes)})`;
  }

  return '';
}

export function proximaVersao(arquivos: ArquivoTcc[]): number {
  let maior = 0;
  for (const arquivo of arquivos) {
    if (arquivo.versao > maior) maior = arquivo.versao;
  }
  return maior + 1;
}

export function corStatusArquivo(
  status: StatusArquivo
): 'warning' | 'success' | 'danger' | 'primary' {
  switch (status) {
    case 'PENDENTE':
      return 'warning';
    case 'APROVADO_ORIENTADOR':
      return 'success';
    case 'REJEITADO':
      return 'danger';
    case 'PUBLICADO':
      return 'primary';
  }
}