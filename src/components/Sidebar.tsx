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
    <nav className="nav flex-column nav-pills">
      {itens.map((item) => (
        <NavLink
          key={item.caminho}
          to={item.caminho}
          className={({ isActive }) =>
            `nav-link ${isActive ? 'active' : ''}`.trim()
          }
        >
          {item.rotulo}
        </NavLink>
      ))}
    </nav>
  );
}