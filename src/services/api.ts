const BASE_URL = 'http://localhost:3001';

export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!resp.ok) throw new Error(`Erro ${resp.status} em ${path}`);
  return resp.json() as Promise<T>;
}