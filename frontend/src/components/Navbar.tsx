import { Link, NavLink } from 'react-router-dom';
import { routes } from '../routes';

export default function Navbar() {
  return (
    <header className="site-header">
      <Link className="brand" to="/">MindBalance</Link>
      <nav aria-label="Main navigation">
        {routes.filter(({ label }) => label).map(({ path, label }) => (
          <NavLink key={path} to={path} end>{label}</NavLink>
        ))}
      </nav>
    </header>
  );
}
