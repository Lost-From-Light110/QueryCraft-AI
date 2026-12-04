import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ConnectionProvider } from './context/ConnectionContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import QueryEditor from './pages/QueryEditor';
import SchemaExplorer from './pages/SchemaExplorer';
import QueryHistory from './pages/QueryHistory';
import Settings from './pages/Settings';

export default function App() {
  return (
    <ThemeProvider>
      <ConnectionProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="query" element={<QueryEditor />} />
              <Route path="schema" element={<SchemaExplorer />} />
              <Route path="history" element={<QueryHistory />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ConnectionProvider>
    </ThemeProvider>
  );
}
