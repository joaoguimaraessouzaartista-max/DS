import React, { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { AppCategory, SYSTEM_APPS_CATALOG } from '../data/systemApps';

interface AppSlotPickerModalProps {
  drawerPage: 1 | 2 | 3;
  slotIndex: number;
  currentAppId: string;
  onSelectApp: (newAppId: string) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const AppSlotPickerModal: React.FC<AppSlotPickerModalProps> = ({
  drawerPage,
  slotIndex,
  currentAppId,
  onSelectApp,
  onResetDefaults,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | AppCategory>('all');

  const faceNumber = drawerPage === 1 ? 6 : drawerPage === 2 ? 7 : 8;

  const filteredApps =
    filter === 'all'
      ? SYSTEM_APPS_CATALOG
      : SYSTEM_APPS_CATALOG.filter((app) => app.category === filter);

  return (
    <div
      data-no-swipe="true"
      className="absolute inset-0 z-[70] bg-black/82 backdrop-blur-md flex items-center justify-center p-4 select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#111318] border border-red-500/40 shadow-[0_24px_65px_rgba(0,0,0,0.92)] overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 shrink-0">
          <div>
            <h2 className="font-hud text-base font-semibold tracking-wide text-white">
              Trocar Aplicativo · Tela {faceNumber} · Posição {slotIndex + 1}
            </h2>
            <p className="text-xs text-slate-400">
              Escolha qualquer aplicativo do sistema para substituir este ícone
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-sound="default"
              onClick={onResetDefaults}
              title="Restaurar ícones originais"
              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Padrão</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar seletor de aplicativos"
              className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/10 bg-black/30 shrink-0 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'Todos do Sistema' },
              { id: 'vehicle', label: 'Veículo & Cockpit' },
              { id: 'media', label: 'Mídia & Navegação' },
              { id: 'system', label: 'Sistema & Utilitários' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-red-600/85 text-white shadow-[0_0_12px_rgba(239,68,68,0.35)]'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* App Selection Grid */}
        <div className="p-4 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
          {filteredApps.map((app) => {
            const isSelected = app.id === currentAppId;
            return (
              <button
                key={app.id}
                type="button"
                data-sound="app"
                onClick={() => onSelectApp(app.id)}
                className={`relative flex flex-col items-center p-2.5 rounded-xl border text-center transition-all cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'bg-red-950/45 border-red-500 shadow-[0_0_16px_rgba(239,68,68,0.3)]'
                    : 'bg-black/45 border-white/10 hover:border-cyan-400/50 hover:bg-white/5'
                }`}
              >
                {isSelected && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-red-600 flex items-center justify-center text-white">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
                <div className="w-12 h-12 rounded-xl bg-black/50 slot-crimson flex items-center justify-center overflow-hidden mb-1.5">
                  {app.imageSrc ? (
                    <img
                      src={app.imageSrc}
                      alt={app.label}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover mix-blend-lighten"
                    />
                  ) : (
                    app.renderIcon()
                  )}
                </div>
                <span className="text-xs font-medium text-white truncate max-w-full">
                  {app.label}
                </span>
                <span className="text-[10px] text-slate-400 truncate max-w-full">
                  {app.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
