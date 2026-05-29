import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Sun, Moon, GitBranch } from 'lucide-react';
import { useDarkMode } from '../App';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { dark, toggleDark } = useDarkMode();

  const navLinkClass = ({ isActive }: { isActive: boolean }): string => {
    const base =
      'px-3 py-2 rounded-md text-sm font-medium transition-colors';
    return isActive
      ? `${base} bg-blue-600 text-white`
      : `${base} text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800`;
  };

  return (
    <div className="min-h-screen flex flex-col dark:bg-gray-950">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shadow-sm">
        <div className="min-w-[1280px] px-6 h-14 flex items-center gap-6">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-lg mr-4">
            <GitBranch size={22} />
            <span>AWS Flow Mapper</span>
          </div>

          <nav className="flex items-center gap-1 flex-1">
            <NavLink to="/" className={navLinkClass} end>
              Home
            </NavLink>
            <NavLink to="/flows" className={navLinkClass}>
              Flows
            </NavLink>
            <NavLink to="/components" className={navLinkClass}>
              Components
            </NavLink>
            <NavLink to="/settings" className={navLinkClass}>
              Settings
            </NavLink>
          </nav>

          <button
            onClick={toggleDark}
            className="p-2 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <main className="flex-1 min-w-[1280px]">{children}</main>
    </div>
  );
}
