import { NavLink } from 'react-router-dom';

export interface MenuItem {
  rotulo: string;
  caminho: string;
}

interface SidebarProps {
  itens: MenuItem[];
}

// Menu principal: na direção 2 ele fica no topo, como uma linha de "pílulas".
export default function Sidebar({ itens }: SidebarProps) {
  return (
    <nav className="bt-menu" aria-label="Menu principal">
      {itens.map((item) => (
        <NavLink
          key={item.caminho}
          to={item.caminho}
          className={({ isActive }) =>
            `bt-menu-link ${isActive ? 'active' : ''}`.trim()
          }
        >
          {item.rotulo}
        </NavLink>
      ))}
    </nav>
  );
}
