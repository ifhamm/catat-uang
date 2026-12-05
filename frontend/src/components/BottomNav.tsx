import React from 'react';
import { Home, History, Download } from 'lucide-react';

interface BottomNavProps {
  activeTab: 'HOME' | 'HISTORY';
  onChangeTab: (tab: 'HOME' | 'HISTORY') => void;
  onOpenExport?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab, onOpenExport }) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card border-t border-line pb-[env(safe-area-inset-bottom)] z-30">
      <div className="max-w-md mx-auto flex items-center justify-around h-16 px-6">
        <button
          type="button"
          onClick={() => onChangeTab('HOME')}
          className={`flex flex-col items-center justify-center w-20 min-h-[48px] rounded-[10px] transition-colors duration-[140ms] relative active:scale-[0.98] ${
            activeTab === 'HOME' ? 'text-sage-deep font-bold' : 'text-muted hover:text-ink'
          }`}
        >
          {activeTab === 'HOME' && (
            <span aria-hidden="true" className="absolute -top-2 w-6 h-0.5 bg-sage rounded-full" />
          )}
          <Home className="w-5 h-5 mb-1" aria-hidden="true" />
          <span className="text-[11px]">Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('HISTORY')}
          className={`flex flex-col items-center justify-center w-20 min-h-[48px] rounded-[10px] transition-colors duration-[140ms] relative active:scale-[0.98] ${
            activeTab === 'HISTORY' ? 'text-sage-deep font-bold' : 'text-muted hover:text-ink'
          }`}
        >
          {activeTab === 'HISTORY' && (
            <span aria-hidden="true" className="absolute -top-2 w-6 h-0.5 bg-sage rounded-full" />
          )}
          <History className="w-5 h-5 mb-1" aria-hidden="true" />
          <span className="text-[11px]">Riwayat</span>
        </button>

        {onOpenExport && (
          <button
            type="button"
            onClick={onOpenExport}
            className="flex flex-col items-center justify-center w-20 min-h-[48px] rounded-[10px] text-muted hover:text-ink transition-colors duration-[140ms] active:scale-[0.98]"
            title="Ekspor CSV"
          >
            <Download className="w-5 h-5 mb-1" aria-hidden="true" />
            <span className="text-[11px]">Ekspor</span>
          </button>
        )}
      </div>
    </nav>
  );
};
