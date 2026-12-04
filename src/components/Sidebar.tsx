import { NavLink } from 'react-router-dom';

export interface MenuItem {
  rotulo: string;
  caminho: string;
}

interface SidebarProps {
  itens: MenuItem[];
}

export default function Sidebar({ itens }: SidebarProps) {
  return (
    <nav className="nav flex-column gap-1">
      {itens.map((item) => (
        <NavLink
          key={item.caminho}
          to={item.caminho}
          className={({ isActive }) =>
            `nav-link rounded ${
              isActive
                ? 'bg-white bg-opacity-10 text-white fw-semibold'
                : 'text-white-50'
            }`
          }
        >
          {item.rotulo}
        </NavLink>
      ))}
    </nav>
  );
}