export type PapelMembro = 'PRESIDENTE' | 'AVALIADOR' | 'SUPLENTE';

export type StatusConvite = 'PENDENTE' | 'ACEITO' | 'RECUSADO';

export interface MembroBanca {
  id: number;
  bancaId: number;
  professorId: number;
  papel: PapelMembro;
  statusConvite: StatusConvite;
  respondidoEm?: string;
}

export type NovoMembroBanca = Omit<MembroBanca, 'id'>;

export function corStatusConvite(
  status: StatusConvite
): 'warning' | 'success' | 'danger' {
  switch (status) {
    case 'PENDENTE':
      return 'warning';
    case 'ACEITO':
      return 'success';
    case 'RECUSADO':
      return 'danger';
  }
}

// A banca só pode ser confirmada depois que presidente e avaliadores aceitam
// o convite. O suplente não bloqueia a confirmação.
export function pendenciaConvites(membros: MembroBanca[]): string {
  const titulares = membros.filter((m) => m.papel !== 'SUPLENTE');

  if (titulares.length === 0) {
    return 'A banca não tem membros cadastrados';
  }

  if (titulares.some((m) => m.statusConvite === 'RECUSADO')) {
    return 'Um membro titular recusou o convite. Cancele a banca para o aluno solicitar outra com novos membros.';
  }

  const pendentes = titulares.filter(
    (m) => m.statusConvite === 'PENDENTE'
  ).length;
  if (pendentes > 0) {
    return `Aguardando ${pendentes} membro(s) titular(es) aceitar(em) o convite`;
  }

  return '';
}
