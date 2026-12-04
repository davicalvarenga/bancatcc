import Button from './Button';

interface NavbarProps {
  nomeUsuario: string;
  perfil: string;
  onSair: () => void;
}

export default function Navbar({ nomeUsuario, perfil, onSair }: NavbarProps) {
  const perfilFormatado = perfil.charAt(0) + perfil.slice(1).toLowerCase();

  return (
    <nav className="navbar bg-white border-bottom px-4">
      <span className="text-muted small">Sistema de agendamento de bancas</span>
      <div className="d-flex align-items-center gap-3">
        <div className="text-end lh-sm">
          <div className="fw-semibold">{nomeUsuario}</div>
          <small className="text-muted">{perfilFormatado}</small>
        </div>
        <span
          className="rounded-circle bg-primary text-white fw-semibold d-inline-flex align-items-center justify-content-center"
          style={{ width: 40, height: 40 }}
        >
          {nomeUsuario.charAt(0)}
        </span>
        <Button variant="outline-secondary" size="sm" onClick={onSair}>
          Sair
        </Button>
      </div>
    </nav>
  );
}