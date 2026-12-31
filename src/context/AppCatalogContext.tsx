import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AppRecord, PublicConfig } from '../types.ts';

interface AppCatalogContextValue {
  apps: AppRecord[];
  loading: boolean;
  error: string | null;
  publicConfig: PublicConfig;
  refreshApps: () => Promise<void>;
  refreshPublicConfig: () => Promise<void>;
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
}

const DEFAULT_CONFIG: PublicConfig = {
  appUrl: 'https://www.vashivdigital.online',
  contactEmail: null,
  whatsappNumber: null,
  social: {
    github: null,
    linkedin: null,
    x: null,
    youtube: null,
  },
};

const AppCatalogContext = createContext<AppCatalogContextValue>({
  apps: [],
  loading: true,
  error: null,
  publicConfig: DEFAULT_CONFIG,
  refreshApps: async () => {},
  refreshPublicConfig: async () => {},
  adminToken: null,
  setAdminToken: () => {},
});

export const AppCatalogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [publicConfig, setPublicConfig] = useState<PublicConfig>(DEFAULT_CONFIG);
  // Admin Bearer token is kept exclusively in React memory — never in localStorage or sessionStorage.
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const refreshApps = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/apps');
      if (!res.ok) {
        throw new Error('Unable to load the application catalog right now.');
      }
      const data = (await res.json()) as { apps?: AppRecord[] };
      setApps(Array.isArray(data.apps) ? data.apps : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshPublicConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/public-config');
      if (res.ok) {
        const data = (await res.json()) as PublicConfig;
        setPublicConfig(data);
      }
    } catch {
      // Silent fallback keeps optional contact channels hidden when unconfigured.
    }
  }, []);

  useEffect(() => {
    void refreshApps();
    void refreshPublicConfig();
  }, [refreshApps, refreshPublicConfig]);

  return (
    <AppCatalogContext.Provider
      value={{
        apps,
        loading,
        error,
        publicConfig,
        refreshApps,
        refreshPublicConfig,
        adminToken,
        setAdminToken,
      }}
    >
      {children}
    </AppCatalogContext.Provider>
  );
};

export function useAppCatalog(): AppCatalogContextValue {
  return useContext(AppCatalogContext);
}
