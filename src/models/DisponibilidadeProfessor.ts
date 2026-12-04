export interface DisponibilidadeProfessor {
  id: number;
  professorId: number;
  inicio: string;
  fim: string;
}

export type NovaDisponibilidadeProfessor = Omit<DisponibilidadeProfessor, 'id'>;
