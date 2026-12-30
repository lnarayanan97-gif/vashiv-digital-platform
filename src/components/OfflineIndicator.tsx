import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#0D1B2A] px-3.5 py-2 text-xs font-medium text-amber-200 ring-1 ring-amber-400/30 shadow-xl"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-300" />
      <span>Offline mode — showing cached content</span>
    </div>
  );
};
