import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Button from './Button';

interface NavbarProps {
  nomeUsuario: string;
  perfil: string;
  onSair: () => void;
  children?: ReactNode;
}

export default function Navbar({
  nomeUsuario,
  perfil,
  onSair,
  children,
}: NavbarProps) {
  return (
    <header className="bt-topo">
      <Link to="/painel" className="bt-logo">
        banca<span>/</span>tcc
      </Link>

      {children}

      <div className="d-flex align-items-center gap-2">
        <span className="bt-avatar" aria-hidden="true">
          {nomeUsuario.charAt(0)}
        </span>
        <div className="lh-sm me-2">
          <div className="fw-semibold small">{nomeUsuario}</div>
          <div className="bt-mono text-muted" style={{ fontSize: 11 }}>
            {perfil}
          </div>
        </div>
        <Button variant="outline-secondary" size="sm" onClick={onSair}>
          Sair
        </Button>
      </div>
    </header>
  );
}
