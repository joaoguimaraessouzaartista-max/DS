import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'settings' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'settings',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'compact') {
      return (
        <button
          type="button"
          onClick={install}
          title="Instalar DS Cockpit para uso offline"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-600/85 hover:bg-cyan-500 border border-cyan-300/40 text-[10px] font-medium text-white shadow-[0_0_12px_rgba(6,182,212,0.35)] transition-colors cursor-pointer"
        >
          <Download className="w-3 h-3" />
          <span>Instalar App</span>
        </button>
      );
    }

    return (
      <div className="flex items-center justify-between p-3 rounded-xl bg-cyan-950/35 border border-cyan-500/35">
        <div>
          <p className="text-sm font-medium text-white">Instalar Aplicativo Offline</p>
          <p className="text-[11px] text-cyan-200/80">
            Salva painel, vídeos, áudios e rotas no dispositivo
          </p>
        </div>
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white cursor-pointer transition-colors shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Instalar</span>
        </button>
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        {variant === 'compact' ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/70 border border-white/20 text-[10px] font-medium text-slate-200 hover:text-white cursor-pointer"
          >
            <Download className="w-3 h-3 text-cyan-300" />
            <span>Instalar iOS</span>
          </button>
        ) : (
          <div className="flex items-center justify-between p-3 rounded-xl bg-black/45 border border-white/10">
            <span className="text-sm text-slate-200">Instalar no iPhone / iPad</span>
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-cyan-300 cursor-pointer"
            >
              Como Instalar
            </button>
          </div>
        )}

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl bg-zinc-950 border border-white/15 p-5 shadow-2xl">
              <h3 className="text-base font-semibold text-white">
                Instalar no iPhone / iPad
              </h3>
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                1. Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                <br />
                2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-xl bg-red-600/85 hover:bg-red-500 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="pointer-events-none fixed top-2 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/90 backdrop-blur-md text-[10px] font-semibold text-zinc-950 shadow-lg">
      <WifiOff className="w-3 h-3" />
      <span>Modo Offline · Cache ativo</span>
    </div>
  );
};
