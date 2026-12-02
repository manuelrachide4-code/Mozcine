import React from 'react';
import {
  Search,
  Clapperboard,
  UserPlus,
  LogIn,
  ShieldAlert,
  MessageCircle,
  Crown,
  Mic
} from 'lucide-react';
import {
  getAvatarGradient,
  type NavTab
} from '../utils/catalogLogic';
import {
  isAdminEmail,
  isRootAdminEmail,
  OFFICIAL_SUPPORT_PHONE,
  type CineflixUserProfile,
  type PlatformSettings
} from '../services/firebase';
import { formatSupportWhatsAppUrl } from './AdminModal';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeTab: NavTab;
  watchlistCount: number;
  supportPhone?: string;
  maintenanceActive?: boolean;
  platformSettings?: PlatformSettings;
  currentUser: CineflixUserProfile | null;
  onSelectTab: (tab: NavTab) => void;
  onOpenAuthModal: (mode: 'login' | 'register' | 'profile') => void;
  onOpenAdminModal: () => void;
  onToggleSearch: () => void;
  onStartVoiceSearch?: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'all', label: 'Início' },
  { id: 'movie', label: 'Filmes' },
  { id: 'tv', label: 'Séries' },
  { id: 'dorama', label: 'Doramas' },
  { id: 'anime', label: 'Animes' },
  { id: 'upcoming', label: 'Em Breve' },
  { id: 'football', label: 'Futebol' },
  { id: 'plans', label: 'Planos' },
  { id: 'mylist', label: 'Minha Lista' }
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  watchlistCount,
  supportPhone = OFFICIAL_SUPPORT_PHONE,
  maintenanceActive = false,
  platformSettings,
  currentUser,
  onSelectTab,
  onOpenAuthModal,
  onOpenAdminModal,
  onToggleSearch,
  onStartVoiceSearch
}) => {
  const isMasterAdmin = isAdminEmail(currentUser?.email, platformSettings);
  const isRootMaster = isRootAdminEmail(currentUser?.email);
  const supportUrl = formatSupportWhatsAppUrl(supportPhone);

  return (
    <header className="sticky top-0 z-40 bg-[#07080D]/90 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_6px_32px_rgba(0,0,0,0.75)]">
      {/* Admin Maintenance Mode Status Strip (Only visible to Admin when Maintenance is ON) */}
      {isMasterAdmin && maintenanceActive && (
        <div className="bg-amber-500 text-black text-[11px] font-black uppercase tracking-wider py-1 px-4 text-center flex items-center justify-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>
            Modo Manutenção Ativo para Usuários Normais — Você está navegando como Administrador ({currentUser?.email})
          </span>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-3 lg:gap-4 px-3 sm:px-5 lg:px-6 py-2.5 sm:py-3">
        {/* Zone 1: Brand Identity + Concise Single-Line Desktop Navigation */}
        <div className="flex items-center gap-3 lg:gap-5 2xl:gap-7 min-w-0">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('all');
            }}
            aria-label="CINEFLIX Início"
            className="group inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-transform duration-200 hover:scale-[1.03]"
          >
            <div className="relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-[#E50914] via-[#FF2E4D] to-amber-500 shadow-[0_0_20px_rgba(229,9,20,0.45)] border border-white/20">
              <Clapperboard className="w-4 h-4 sm:w-5 sm:h-5 text-white drop-shadow" />
            </div>

            <div className="flex items-center gap-1 leading-none">
              <span className="text-base sm:text-xl font-black tracking-wider text-white">
                CINE<span className="text-[#FF2E4D]">FLIX</span>
              </span>
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-amber-400">
                PRO
              </span>
            </div>
          </a>

          <nav
            aria-label="Navegação Principal"
            className="hidden xl:flex items-center gap-3.5 2xl:gap-5 text-xs 2xl:text-sm font-semibold text-zinc-300 min-w-0"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const isPlans = item.id === 'plans';
              const labelText =
                item.id === 'mylist' && watchlistCount > 0
                  ? `${item.label} (${watchlistCount})`
                  : item.label;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1.5 text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 inline-flex items-center gap-1 cursor-pointer ${
                    isActive
                      ? isPlans
                        ? 'text-amber-400'
                        : 'text-white'
                      : isPlans
                      ? 'text-amber-300/90 hover:text-amber-300'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {isPlans && <Crown className="w-3.5 h-3.5 shrink-0" />}
                  <span>{labelText}</span>
                  {isActive && (
                    <span
                      className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full ${
                        isPlans
                          ? 'bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_10px_#f59e0b]'
                          : 'bg-gradient-to-r from-transparent via-[#FF2E4D] to-transparent shadow-[0_0_10px_#E50914]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Zone 3: Search + WhatsApp Support + Downloads + Exclusive ADM Button + Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <a
            href={supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`Suporte Oficial WhatsApp: ${supportPhone}`}
            aria-label={`Suporte Oficial WhatsApp ${supportPhone}`}
            className="hidden md:inline-flex h-9 sm:h-10 px-2.5 2xl:px-3 text-xs font-bold text-emerald-300 hover:text-white bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-xl transition-all duration-200 items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="hidden 2xl:inline">Suporte {supportPhone}</span>
            <span className="2xl:hidden">Suporte</span>
          </a>

          <button
            type="button"
            onClick={onToggleSearch}
            title="Buscar filmes, séries, doramas e animes"
            aria-label="Buscar filmes, séries, doramas e animes"
            className="h-8 sm:h-10 w-8 sm:w-auto px-0 sm:px-2.5 2xl:px-3 text-xs font-semibold text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 rounded-lg sm:rounded-xl transition-all duration-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-300" />
            <span className="hidden md:inline xl:hidden 2xl:inline text-xs text-zinc-300">
              Buscar
            </span>
          </button>

          {onStartVoiceSearch && (
            <button
              type="button"
              onClick={onStartVoiceSearch}
              title="Pesquisar filmes por voz (microfone)"
              aria-label="Pesquisar filmes por voz"
              className="hidden sm:inline-flex h-8 sm:h-10 w-8 sm:w-10 text-zinc-300 hover:text-white bg-white/[0.04] hover:bg-[#E50914]/20 border border-white/10 hover:border-[#E50914]/50 rounded-lg sm:rounded-xl transition-all duration-200 items-center justify-center shrink-0 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FF2E4D]" />
            </button>
          )}

          <PWAInstallButton />

          {/* ADM BUTTON — VISIBLE TO MASTER & DELEGATED ADMINS */}
          {isMasterAdmin && (
            <button
              type="button"
              onClick={onOpenAdminModal}
              aria-label="Abrir Painel Administrativo ADM"
              className={`h-8 sm:h-10 px-2 sm:px-3 text-[11px] sm:text-xs font-black uppercase tracking-wider rounded-lg sm:rounded-xl shadow-[0_0_20px_rgba(245,158,11,0.28)] transition-all duration-200 inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer border ${
                activeTab === 'admin'
                  ? 'bg-amber-400 text-black border-amber-300'
                  : 'text-amber-300 hover:text-black bg-amber-500/15 hover:bg-amber-400 border-amber-500/50'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>ADM</span>
            </button>
          )}

          {currentUser ? (
            <button
              type="button"
              onClick={() => onOpenAuthModal('profile')}
              aria-label="Abrir perfil da conta"
              className="h-8 sm:h-10 pl-1.5 pr-2 sm:pr-3 py-1 rounded-lg sm:rounded-xl bg-[#10121C] hover:bg-white/[0.08] border border-white/15 flex items-center gap-2 transition-all shrink-0 cursor-pointer"
            >
              <span
                className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-gradient-to-br ${getAvatarGradient(
                  currentUser.avatarId
                )} flex items-center justify-center text-xs font-black text-white uppercase shadow-sm shrink-0`}
              >
                {currentUser.displayName.charAt(0)}
              </span>
              <div className="text-left hidden md:block">
                <p className="text-xs font-bold text-white leading-none truncate max-w-[96px]">
                  {currentUser.displayName}
                </p>
                <p className="text-[9px] font-semibold text-amber-400 tracking-wider uppercase mt-0.5">
                  {isRootMaster
                    ? 'ADMIN MASTER'
                    : isMasterAdmin
                    ? 'ADMIN'
                    : currentUser.plan}
                </p>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuthModal('login')}
                className="h-8 sm:h-10 px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold text-zinc-200 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 rounded-lg sm:rounded-xl transition-all duration-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-zinc-300 shrink-0 hidden sm:inline" />
                <span>Entrar</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAuthModal('register')}
                className="h-8 sm:h-10 px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-bold text-white bg-gradient-to-r from-[#E50914] to-[#FF2E4D] hover:from-[#ff1a26] hover:to-[#ff4762] rounded-lg sm:rounded-xl shadow-[0_0_20px_rgba(229,9,20,0.35)] transition-all duration-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border border-red-500/30"
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                <span className="hidden sm:inline">Criar Conta</span>
                <span className="sm:hidden">Conta</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Sub-Navigation Strip for Mobile & Tablet (< xl) */}
      <nav
        aria-label="Navegação Rápida Mobile e Tablet"
        className="xl:hidden border-t border-white/[0.06] bg-[#07080D]/80 px-3 sm:px-6 py-1.5 flex items-center gap-2 overflow-x-auto no-scrollbar"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const isPlans = item.id === 'plans';
          const labelText =
            item.id === 'mylist' && watchlistCount > 0
              ? `${item.label} (${watchlistCount})`
              : item.label;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-all cursor-pointer ${
                isActive
                  ? isPlans
                    ? 'bg-amber-500 text-black shadow-[0_0_12px_rgba(245,158,11,0.4)]'
                    : 'bg-[#E50914] text-white shadow-[0_0_12px_rgba(229,9,20,0.4)]'
                  : isPlans
                  ? 'text-amber-300 bg-amber-500/10 border border-amber-500/30'
                  : 'text-zinc-300 hover:text-white bg-white/[0.04]'
              }`}
            >
              {isPlans && <Crown className="w-3 h-3 shrink-0" />}
              <span>{labelText}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
};
