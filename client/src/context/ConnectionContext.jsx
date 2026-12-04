import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  fetchDatabaseStatus,
  fetchHealth,
  connectDatabase,
  disconnectDatabase,
  fetchCollections,
} from '../services/api';

const ConnectionContext = createContext(null);

export function ConnectionProvider({ children }) {
  const [dbStatus, setDbStatus] = useState({
    targetDb: { connected: false, databaseName: null, connectedAt: null },
    appDb: { configured: false, connected: false },
  });
  const [health, setHealth] = useState(null);
  const [collections, setCollections] = useState([]);
  const [collectionsLoading, setCollectionsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  const refreshCollections = useCallback(async () => {
    setCollectionsLoading(true);
    try {
      const res = await fetchCollections();
      setCollections(res?.data?.collections || []);
    } catch {
      setCollections([]);
    } finally {
      setCollectionsLoading(false);
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      setError(null);
      const [statusRes, healthRes] = await Promise.all([
        fetchDatabaseStatus(),
        fetchHealth(),
      ]);
      if (statusRes?.data) {
        setDbStatus(statusRes.data);
        if (statusRes.data.targetDb?.connected) {
          await refreshCollections();
        } else {
          setCollections([]);
        }
      }
      if (healthRes?.data) {
        setHealth(healthRes.data);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [refreshCollections]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const connect = useCallback(
    async (uri, databaseName) => {
      const res = await connectDatabase(uri, databaseName);
      if (res?.data) {
        setDbStatus((prev) => ({
          ...prev,
          targetDb: res.data,
        }));
        await refreshCollections();
      }
      return res;
    },
    [refreshCollections]
  );

  const disconnect = useCallback(async () => {
    await disconnectDatabase();
    setDbStatus((prev) => ({
      ...prev,
      targetDb: { connected: false, databaseName: null, connectedAt: null },
    }));
    setCollections([]);
  }, []);

  return (
    <ConnectionContext.Provider
      value={{
        dbStatus,
        health,
        collections,
        collectionsLoading,
        loading,
        error,
        isConnectModalOpen,
        openConnectModal: () => setIsConnectModalOpen(true),
        closeConnectModal: () => setIsConnectModalOpen(false),
        refreshStatus,
        refreshCollections,
        connect,
        disconnect,
      }}
    >
      {children}
    </ConnectionContext.Provider>
  );
}

export function useConnection() {
  const ctx = useContext(ConnectionContext);
  if (!ctx) {
    throw new Error('useConnection must be used within a ConnectionProvider');
  }
  return ctx;
}
