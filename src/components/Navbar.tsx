import Badge from './Badge';
import Button from './Button';

interface NavbarProps {
  nomeUsuario: string;
  perfil: string;
  onSair: () => void;
}

export default function Navbar({ nomeUsuario, perfil, onSair }: NavbarProps) {
  return (
    <nav className="navbar navbar-dark bg-primary">
      <div className="container-fluid">
        <span className="navbar-brand mb-0 h1">BancaTCC</span>
        <div className="d-flex align-items-center gap-2 text-white">
          <span>{nomeUsuario}</span>
          <Badge variant="light">{perfil}</Badge>
          <Button variant="outline-light" size="sm" onClick={onSair}>
            Sair
          </Button>
        </div>
      </div>
    </nav>
  );
}