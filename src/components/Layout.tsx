import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Sun, Moon, GitBranch, Globe } from 'lucide-react';
import { useDarkMode, useEnv } from '../App';
import { updateConfig, getConfig } from '../api';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { dark, toggleDark } = useDarkMode();
  const { environments, activeEnv, activeEnvId, setActiveEnvId } = useEnv();

  const navLinkClass = ({ isActive }: { isActive: boolean }): string => {
    const base =
      'px-3 py-2 rounded-md text-sm font-medium transition-colors';
    return isActive
      ? `${base} bg-blue-600 text-white`
      : `${base} text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800`;
  };

  async function handleEnvChange(id: string) {
    const resolved = id === '' ? null : id;
    setActiveEnvId(resolved);
    try {
      const cfg = await getConfig();
      await updateConfig({ ...cfg, activeEnvironmentId: resolved });
    } catch {
      // Non-critical — local state already updated
    }
  }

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

          <div className="flex items-center gap-2">
            <Globe size={16} className="text-gray-400 dark:text-gray-500 flex-shrink-0" />
            <select
              value={activeEnvId ?? ''}
              onChange={(e) => { void handleEnvChange(e.target.value); }}
              className="text-sm rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title={activeEnv ? `Active environment: ${activeEnv.name}` : 'No environment selected'}
            >
              <option value="">Sin entorno</option>
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={toggleDark}
            className="p-2 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <main key={activeEnvId ?? 'no-env'} className="flex-1 min-w-[1280px]">{children}</main>
    </div>
  );
}
