import type { ReactNode } from 'react';

interface CabecalhoPaginaProps {
  titulo: string;
  sobretitulo?: string;
  children?: ReactNode;
}

// Cabeçalho padrão das telas: linha em fonte mono, título grande e, à direita,
// as ações da página (botões passados como children).
export default function CabecalhoPagina({
  titulo,
  sobretitulo,
  children,
}: CabecalhoPaginaProps) {
  return (
    <section className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
      <div className="d-flex flex-column gap-2">
        {sobretitulo && <span className="bt-sobretitulo">{sobretitulo}</span>}
        <h1 className="bt-titulo-pagina">{titulo}</h1>
      </div>
      {children && (
        <div className="d-flex flex-wrap align-items-center gap-2">
          {children}
        </div>
      )}
    </section>
  );
}
