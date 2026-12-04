import type { MembroBanca } from './MembroBanca';
import type { ResultadoBanca } from './Banca';

export interface Avaliacao {
  id: number;
  membroBancaId: number;
  nota: number;
  parecer: string;
  registradaEm: string;
  exigeCorrecoes: boolean;
}

export type NovaAvaliacao = Omit<Avaliacao, 'id'>;

export interface ResultadoCalculo {
  notaFinal: number;
  resultado: ResultadoBanca;
}

export function calcularNotaFinal(
  avaliacoes: Avaliacao[],
  membros: MembroBanca[]
): ResultadoCalculo {
  const titulares = membros.filter((membro) => membro.papel !== 'SUPLENTE');

  const avaliacoesTitulares = avaliacoes.filter((avaliacao) =>
    titulares.some((titular) => titular.id === avaliacao.membroBancaId)
  );

  if (avaliacoesTitulares.length === 0) {
    return { notaFinal: 0, resultado: 'REPROVADO' };
  }

  let soma = 0;
  for (const avaliacao of avaliacoesTitulares) {
    soma = soma + avaliacao.nota;
  }

  const media = Math.round((soma / avaliacoesTitulares.length) * 100) / 100;

  const algumExigeCorrecoes = avaliacoesTitulares.some(
    (avaliacao) => avaliacao.exigeCorrecoes
  );

  let resultado: ResultadoBanca;
  if (media < 6) {
    resultado = 'REPROVADO';
  } else if (algumExigeCorrecoes) {
    resultado = 'APROVADO_COM_RESSALVAS';
  } else {
    resultado = 'APROVADO';
  }

  return { notaFinal: media, resultado };
}

export function todosTitularesAvaliaram(
  membros: MembroBanca[],
  avaliacoes: Avaliacao[]
): boolean {
  const titulares = membros.filter((m) => m.papel !== 'SUPLENTE');
  return titulares.every((t) =>
    avaliacoes.some((a) => a.membroBancaId === t.id)
  );
}