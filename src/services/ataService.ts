import { request } from './api';
import type { Ata, NovaAta } from '../models/Ata';

export const ataService = {
  listarPorBanca: (bancaId: number) =>
    request<Ata[]>(`/atas?bancaId=${bancaId}`),

  criar: (dados: NovaAta) =>
    request<Ata>('/atas', {
      method: 'POST',
      body: JSON.stringify(dados),
    }),
};