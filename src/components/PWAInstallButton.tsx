import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Smartphone,
  Download,
  X,
  CheckCircle2,
  WifiOff,
  Share,
  ExternalLink,
  ShieldCheck,
  Zap
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const OfflineStatusBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-500 text-black text-[11px] sm:text-xs font-black px-4 py-1.5 flex items-center justify-center gap-2 z-50"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        Sem internet — Verifique sua conexão para assistir filmes, séries e futebol ao vivo.
      </span>
    </div>
  );
};

interface PWAInstallModalProps {
  onClose: () => void;
  hasNativePrompt: boolean;
  isIOS: boolean;
  onTriggerNativeInstall: () => Promise<void>;
}

const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  onClose,
  hasNativePrompt,
  isIOS,
  onTriggerNativeInstall
}) => {
  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const pwabuilderUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(
    currentOrigin
  )}`;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Instalar Aplicativo Android CINEFLIX PRO"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0E1019] border-t sm:border border-white/15 p-5 sm:p-6 space-y-5 shadow-[0_25px_90px_rgba(0,0,0,0.95)] my-0 sm:my-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Ícone CINEFLIX PRO"
              className="w-12 h-12 rounded-2xl border border-white/15 shadow-lg shrink-0"
            />
            <div>
              <h2 className="text-base sm:text-lg font-black text-white leading-tight">
                Instalar CINEFLIX PRO (Android / APK)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Experiência nativa em tela cheia, ícone na tela inicial e cache offline.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de instalação do app"
            className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-[#E50914] text-zinc-300 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Highlights */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
            <Zap className="w-4 h-4 text-amber-400 mx-auto mb-1" />
            <p className="text-[11px] font-bold text-white">Super Rápido</p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
            <Download className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
            <p className="text-[11px] font-bold text-white">Modo Offline</p>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
            <ShieldCheck className="w-4 h-4 text-[#FF2E4D] mx-auto mb-1" />
            <p className="text-[11px] font-bold text-white">Tela Cheia APK</p>
          </div>
        </div>

        {hasNativePrompt ? (
          <button
            type="button"
            onClick={onTriggerNativeInstall}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#E50914] to-[#FF2E4D] hover:from-[#ff1c28] hover:to-[#ff4763] text-white font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(229,9,20,0.45)] cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
            <span>Instalar App Agora (1 Clique)</span>
          </button>
        ) : isIOS ? (
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2 text-xs text-zinc-300">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Share className="w-4 h-4 text-sky-400" />
              Como instalar no iPhone / iPad (Safari):
            </p>
            <ol className="list-decimal list-inside space-y-1 text-zinc-300">
              <li>
                Toque no botão <strong className="text-white">Compartilhar</strong> na barra inferior do Safari.
              </li>
              <li>
                Role e toque em <strong className="text-white">&ldquo;Adicionar à Tela de Início&rdquo;</strong>.
              </li>
            </ol>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2.5 text-xs text-zinc-300">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              Como instalar no Android (WebAPK Nativo):
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Abra este site no <strong className="text-white">Google Chrome</strong> do seu Android.
              </li>
              <li>
                Toque no menu <strong className="text-white">⋮</strong> (canto superior direito) e escolha{' '}
                <strong className="text-emerald-300">&ldquo;Instalar aplicativo&rdquo;</strong>.
              </li>
              <li>
                O Chrome gera o WebAPK oficial e coloca o ícone CINEFLIX PRO na sua tela inicial!
              </li>
            </ol>
          </div>
        )}

        {/* Export Real Signed .APK via PWABuilder / Android TWA */}
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-black text-emerald-300">
              Gerar Arquivo .APK Instalável (PWABuilder / TWA)
            </p>
            <span className="text-[10px] font-bold uppercase text-emerald-400">
              Android 8+
            </span>
          </div>
          <p className="text-[11px] text-zinc-300 leading-relaxed">
            Este aplicativo já está 100% configurado com Manifesto PWA, Service Worker e ícones Adaptive Maskable 512px prontos para empacotar em <strong>.APK</strong> direto no PWABuilder:
          </p>
          {currentOrigin && (
            <a
              href={pwabuilderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs transition-colors"
            >
              <span>Empacotar .APK no PWABuilder</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export const PWAInstallButton: React.FC = () => {
  const { hasNativePrompt, isInstalled, isIOS, promptInstall } =
    usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleClick = async () => {
    if (hasNativePrompt) {
      const outcome = await promptInstall();
      if (outcome !== 'accepted') {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  if (isInstalled) {
    return (
      <span
        title="Aplicativo CINEFLIX PRO instalado"
        className="hidden 2xl:inline-flex h-9 px-2.5 text-[11px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>App Instalado</span>
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title="Instalar App Android / APK"
        aria-label="Instalar App Android"
        className="h-8 sm:h-10 px-2 sm:px-2.5 2xl:px-3 text-[11px] sm:text-xs font-bold text-zinc-200 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 rounded-lg sm:rounded-xl transition-all duration-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
        <span className="hidden lg:inline">App Android</span>
      </button>

      {showGuideModal && (
        <PWAInstallModal
          onClose={() => setShowGuideModal(false)}
          hasNativePrompt={hasNativePrompt}
          isIOS={isIOS}
          onTriggerNativeInstall={async () => {
            await promptInstall();
            setShowGuideModal(false);
          }}
        />
      )}
    </>
  );
};
