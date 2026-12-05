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

// Regra de calendário: segunda a sexta em qualquer horário, sábado só pela
// manhã (a banca precisa terminar até 12h) e nunca aos domingos.
export const HORA_LIMITE_SABADO = 12;

export function validarDiaDaBanca(
  dataHoraInicio: string,
  duracaoMinutos: number
): string {
  const inicio = new Date(dataHoraInicio);
  const diaSemana = inicio.getDay(); // 0 = domingo, 6 = sábado

  if (diaSemana === 0) {
    return 'Não há bancas aos domingos';
  }

  if (diaSemana === 6) {
    const limite = new Date(inicio);
    limite.setHours(HORA_LIMITE_SABADO, 0, 0, 0);
    const fim = inicio.getTime() + duracaoMinutos * 60000;
    if (fim > limite.getTime()) {
      return `Aos sábados a banca deve terminar até ${HORA_LIMITE_SABADO}h`;
    }
  }

  return '';
}

export type BancaDetalhada = Banca & { tcc: Tcc; sala?: Sala };

export function corStatusBanca(
  status: StatusBanca
): 'warning' | 'primary' | 'info' | 'success' | 'danger' {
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
      return 'danger';
  }
}

export type NovaBanca = Omit<Banca, 'id' | 'notaFinal' | 'resultado'>;