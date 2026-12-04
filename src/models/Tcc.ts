export type StatusTcc =
  | 'EM_ANDAMENTO'
  | 'APTO_BANCA'
  | 'AGENDADO'
  | 'APROVADO'
  | 'APROVADO_COM_RESSALVAS'
  | 'REPROVADO'
  | 'CONCLUIDO';

export interface Tcc {
  id: number;
  alunoId: number;
  orientadorId: number;
  coorientadorId: number | null;
  periodoId: number;
  titulo: string;
  resumo: string;
  palavrasChave: string;
  status: StatusTcc;
  criadoEm: string;
}

export function corStatusTcc(
  status: StatusTcc
): 'secondary' | 'info' | 'primary' | 'success' | 'warning' | 'danger' | 'dark' {
  switch (status) {
    case 'EM_ANDAMENTO':
      return 'secondary';
    case 'APTO_BANCA':
      return 'info';
    case 'AGENDADO':
      return 'primary';
    case 'APROVADO':
      return 'success';
    case 'APROVADO_COM_RESSALVAS':
      return 'warning';
    case 'REPROVADO':
      return 'danger';
    case 'CONCLUIDO':
      return 'dark';
  }
}

export type NovoTcc = Omit<Tcc, 'id'>;