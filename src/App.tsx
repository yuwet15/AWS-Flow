import { createContext, useContext, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Layout from './components/Layout';
import Home from './pages/Home';
import Components from './pages/Components';
import Flows from './pages/Flows';
import FlowEditor from './pages/FlowEditor';
import Settings from './pages/Settings';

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

export default function App() {
  const [dark, setDark] = useState<boolean>(() => {
    return localStorage.getItem('theme') === 'dark';
  });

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
    </DarkModeContext.Provider>
  );
}
