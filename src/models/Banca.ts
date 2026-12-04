import type { Sala } from './Sala';
import type { Tcc } from './Tcc';

export type ModalidadeBanca = 'PRESENCIAL' | 'REMOTA' | 'HIBRIDA';

export type StatusBanca =
  | 'SOLICITADA'
  | 'CONFIRMADA'
  | 'REALIZADA'
  | 'CANCELADA'
  | 'REAGENDADA';

export type ResultadoBanca = 'APROVADO' | 'APROVADO_COM_RESSALVAS' | 'REPROVADO';

export interface Banca {
  id: number;
  tccId: number;
  salaId?: number;
  arquivoAvaliadoId: number;
  dataHoraInicio: string;
  duracaoMinutos: number;
  modalidade: ModalidadeBanca;
  linkRemoto: string;
  status: StatusBanca;
  notaFinal?: number;
  resultado?: ResultadoBanca;
  prazoCorrecoes?: string;
  criadoEm: string;
}

export function haConflito(
  nova: Pick<Banca, 'salaId' | 'dataHoraInicio' | 'duracaoMinutos'>,
  existentes: Banca[],
  ignorarId?: number
): boolean {
  if (nova.salaId === undefined) return false;

  const inicioA = new Date(nova.dataHoraInicio).getTime();
  const fimA = inicioA + nova.duracaoMinutos * 60000;

  return existentes.some((b) => {
    if (b.id === ignorarId) return false;
    if (b.status === 'CANCELADA') return false;
    if (b.salaId !== nova.salaId) return false;

    const inicioB = new Date(b.dataHoraInicio).getTime();
    const fimB = inicioB + b.duracaoMinutos * 60000;

    return inicioA < fimB && inicioB < fimA;
  });
}

export type BancaDetalhada = Banca & { tcc: Tcc; sala?: Sala };

export function corStatusBanca(
  status: StatusBanca
): 'warning' | 'primary' | 'info' | 'success' | 'secondary' {
  switch (status) {
    case 'SOLICITADA':
      return 'warning';
    case 'CONFIRMADA':
      return 'primary';
    case 'REAGENDADA':
      return 'info';
    case 'REALIZADA':
      return 'success';
    case 'CANCELADA':
      return 'secondary';
  }
}

export type NovaBanca = Omit<Banca, 'id' | 'notaFinal' | 'resultado'>;