import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import Home from './pages/Home';
import Components from './pages/Components';
import Flows from './pages/Flows';
import FlowEditor from './pages/FlowEditor';
import Settings from './pages/Settings';
import { getEnvironments, getEnvNames } from './api';
import type { Environment } from './types';

interface DarkModeContextValue {
  dark: boolean;
  toggleDark: () => void;
}

export const DarkModeContext = createContext<DarkModeContextValue>({
  dark: false,
  toggleDark: () => {},
});

export function useDarkMode(): DarkModeContextValue {
  return useContext(DarkModeContext);
}

interface EnvContextValue {
  environments: Environment[];
  activeEnv: Environment | null;
  activeEnvId: string | null;
  envOverrides: Record<string, string>;
  setActiveEnvId: (id: string | null) => void;
  reloadEnvironments: () => void;
}

export const EnvContext = createContext<EnvContextValue | undefined>(undefined);

export function useEnv(): EnvContextValue {
  const ctx = useContext(EnvContext);
  if (!ctx) throw new Error('useEnv must be used within EnvContext.Provider');
  return ctx;
}

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [activeEnvId, setActiveEnvIdState] = useState<string | null>(() => {
    return localStorage.getItem('activeEnvId') ?? null;
  });
  const [envOverrides, setEnvOverrides] = useState<Record<string, string>>({});

  const activeEnv = environments.find((e) => e.id === activeEnvId) ?? null;

  const reloadEnvironments = useCallback(() => {
    getEnvironments()
      .then((envs) => setEnvironments(envs))
      .catch(() => {});
  }, []);

  useEffect(() => {
    reloadEnvironments();
  }, [reloadEnvironments]);

  useEffect(() => {
    if (!activeEnvId) {
      setEnvOverrides({});
      return;
    }
    getEnvNames(activeEnvId)
      .then((overrides) => setEnvOverrides(overrides))
      .catch(() => setEnvOverrides({}));
  }, [activeEnvId]);

  function setActiveEnvId(id: string | null) {
    setActiveEnvIdState(id);
    if (id) {
      localStorage.setItem('activeEnvId', id);
    } else {
      localStorage.removeItem('activeEnvId');
    }
  }

  useEffect(() => {
    if (dark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [dark]);

  function toggleDark() {
    setDark((prev) => !prev);
  }

  return (
    <DarkModeContext.Provider value={{ dark, toggleDark }}>
      <EnvContext.Provider value={{ environments, activeEnv, activeEnvId, envOverrides, setActiveEnvId, reloadEnvironments }}>
        <BrowserRouter>
          <Toaster position="top-right" />
          <Layout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/components" element={<Components />} />
              <Route path="/flows" element={<Flows />} />
              <Route path="/flows/:id" element={<FlowEditor />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </EnvContext.Provider>
    </DarkModeContext.Provider>
  );
}
