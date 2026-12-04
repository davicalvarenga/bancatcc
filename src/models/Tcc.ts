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

export function proximaAcaoAluno(
  status: StatusTcc | null
): { texto: string; caminho: string } {
  if (status === null) {
    return { texto: 'Cadastre seu TCC', caminho: '/aluno' };
  }

  switch (status) {
    case 'EM_ANDAMENTO':
      return {
        texto: 'Envie a versão pré-banca e aguarde a aprovação do orientador',
        caminho: '/envio-pdf',
      };
    case 'APTO_BANCA':
      return {
        texto: 'Solicite (ou acompanhe) a sua banca',
        caminho: '/solicitar-banca',
      };
    case 'AGENDADO':
      return {
        texto: 'Sua banca está agendada; prepare a apresentação',
        caminho: '/aluno',
      };
    case 'APROVADO':
    case 'APROVADO_COM_RESSALVAS':
    case 'REPROVADO':
      return {
        texto: 'Confira o resultado da banca',
        caminho: '/aluno',
      };
    case 'CONCLUIDO':
      return { texto: 'TCC concluído', caminho: '/aluno' };
  }
}

export type NovoTcc = Omit<Tcc, 'id'>;