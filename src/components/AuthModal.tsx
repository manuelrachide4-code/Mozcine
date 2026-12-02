import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  Clapperboard,
  Check,
  Sparkles,
  LogOut,
  ShieldCheck,
  Bookmark,
  Crown,
  ArrowRight
} from 'lucide-react';
import {
  loginWithEmailAccount,
  loginWithGooglePopup,
  logoutAccount,
  registerWithEmailAccount,
  syncProfileToFirestore,
  type CineflixUserProfile
} from '../services/firebase';
import { formatRemainingDaysLabel } from '../utils/plansLogic';
import { TmdbArtwork } from './TmdbArtwork';

export type { CineflixUserProfile } from '../services/firebase';

export const AVATAR_PRESETS: {
  id: CineflixUserProfile['avatarId'];
  label: string;
  gradient: string;
  ring: string;
}[] = [
  {
    id: 'crimson',
    label: 'Cinema Red',
    gradient: 'from-[#E50914] via-[#B20710] to-[#4a0004]',
    ring: 'ring-red-500/60'
  },
  {
    id: 'gold',
    label: 'Ouro VIP',
    gradient: 'from-amber-400 via-amber-600 to-yellow-900',
    ring: 'ring-amber-400/60'
  },
  {
    id: 'emerald',
    label: 'Neon Matrix',
    gradient: 'from-emerald-400 via-teal-600 to-emerald-950',
    ring: 'ring-emerald-400/60'
  },
  {
    id: 'sapphire',
    label: 'Safira 4K',
    gradient: 'from-blue-500 via-indigo-600 to-slate-950',
    ring: 'ring-blue-400/60'
  }
];

export function getAvatarGradient(
  avatarId?: CineflixUserProfile['avatarId']
): string {
  return (
    AVATAR_PRESETS.find((p) => p.id === avatarId)?.gradient ||
    AVATAR_PRESETS[0].gradient
  );
}

interface AuthModalProps {
  initialMode: 'login' | 'register' | 'profile';
  currentUser: CineflixUserProfile | null;
  watchlistIds: string[];
  featuredBackdropPath?: string;
  onClose: () => void;
  onAuthSuccess: (profile: CineflixUserProfile) => void;
  onLogout: () => void;
  onOpenWatchlist: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode,
  currentUser,
  watchlistIds,
  featuredBackdropPath = '/3V4kLQg0kSqPLctI5ziYWabAZYF.jpg',
  onClose,
  onAuthSuccess,
  onLogout,
  onOpenWatchlist
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(
    initialMode === 'register' ? 'register' : 'login'
  );
  const [displayName, setDisplayName] = useState<string>(
    currentUser?.displayName || ''
  );
  const [email, setEmail] = useState<string>(currentUser?.email || '');
  const [password, setPassword] = useState<string>('');
  const [selectedAvatar, setSelectedAvatar] = useState<
    CineflixUserProfile['avatarId']
  >(currentUser?.avatarId || 'crimson');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      const profile = await loginWithGooglePopup(watchlistIds);
      onAuthSuccess(profile);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível concluir o login com Google na janela pop-up. Você também pode entrar ou criar conta com seu e-mail abaixo.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Digite um endereço de e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (mode === 'register' && !displayName.trim()) {
      setErrorMessage('Informe seu nome ou apelido para o perfil.');
      return;
    }

    setIsLoading(true);
    try {
      if (mode === 'register') {
        const profile = await registerWithEmailAccount({
          displayName,
          email,
          password,
          avatarId: selectedAvatar,
          watchlistIds
        });
        onAuthSuccess(profile);
        onClose();
      } else {
        const profile = await loginWithEmailAccount({
          email,
          password,
          currentWatchlistIds: watchlistIds
        });
        onAuthSuccess(profile);
        onClose();
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Ocorreu um erro ao autenticar sua conta.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const updated: CineflixUserProfile = {
        ...currentUser,
        displayName: displayName.trim() || currentUser.displayName,
        avatarId: selectedAvatar,
        watchlistIds,
        updatedAt: new Date().toISOString()
      };
      await syncProfileToFirestore(updated);
      onAuthSuccess(updated);
      setStatusMessage('Perfil atualizado com sucesso!');
    } catch {
      setErrorMessage('Não foi possível salvar as alterações.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    setIsLoading(true);
    await logoutAccount();
    setIsLoading(false);
    onLogout();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        currentUser
          ? 'Meu Perfil CINEFLIX PRO'
          : mode === 'login'
          ? 'Entrar no CINEFLIX PRO'
          : 'Criar Conta no CINEFLIX PRO'
      }
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl rounded-3xl overflow-hidden bg-zinc-950 border border-white/15 shadow-[0_25px_90px_rgba(0,0,0,0.95)] grid grid-cols-1 lg:grid-cols-12 my-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela"
          className="absolute top-4 right-4 z-30 w-10 h-10 rounded-full bg-black/70 hover:bg-[#E50914] text-zinc-300 hover:text-white border border-white/15 flex items-center justify-center transition-all duration-200 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Cinema Showcase Column */}
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[540px] flex flex-col justify-between p-6 sm:p-8 overflow-hidden bg-black">
          <div className="absolute inset-0">
            <TmdbArtwork
              path={featuredBackdropPath}
              alt="Cinema Showcase"
              size="w780"
              aspect="backdrop"
              className="w-full h-full object-cover opacity-45 scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/75 to-black/50" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-zinc-950/90" />
          </div>

          {/* Brand Header */}
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-[#E50914] via-[#B20710] to-[#5a0006] shadow-[0_0_20px_rgba(229,9,20,0.5)] border border-red-500/30">
              <Clapperboard className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 leading-none">
                <span className="text-lg font-black tracking-wider text-white">
                  CINE<span className="text-[#E50914]">FLIX</span>
                </span>
                <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-widest bg-amber-500/20 border border-amber-500/40 text-amber-300 rounded">
                  PRO
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 tracking-widest uppercase mt-0.5">
                Experiência Cinema 4K
              </p>
            </div>
          </div>

          {/* Value Proposition */}
          <div className="relative z-10 space-y-4 my-auto py-6">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-[11px] font-bold text-red-300">
              <Sparkles className="w-3.5 h-3.5 text-[#E50914]" />
              Acesso Ilimitado Sem Anúncios
            </span>

            <h2 className="text-2xl sm:text-3xl font-black text-white leading-tight tracking-tight">
              {currentUser
                ? `Olá, ${currentUser.displayName}!`
                : 'Todo o cinema mundial na sua tela.'}
            </h2>

            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
              {currentUser
                ? 'Sua assinatura PRO 4K sincroniza automaticamente sua Minha Lista e seu histórico de episódios em todos os dispositivos.'
                : 'Crie sua conta gratuita ou faça login para salvar seus filmes e séries favoritos, sincronizar episódios e assistir em qualidade máxima.'}
            </p>

            <ul className="space-y-2 pt-1 text-xs text-zinc-200">
              <li className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Check className="w-2.5 h-2.5" />
                </span>
                <span>Player direto sem propagandas ou pop-ups</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Check className="w-2.5 h-2.5" />
                </span>
                <span>Minha Lista sincronizada na nuvem</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Check className="w-2.5 h-2.5" />
                </span>
                <span>Catálogo atualizado diariamente em Full HD & 4K</span>
              </li>
            </ul>
          </div>

          {/* Bottom Security Footer */}
          <div className="relative z-10 flex items-center gap-2 text-[11px] text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Conta protegida com autenticação criptografada Firebase</span>
          </div>
        </div>

        {/* Right Interactive Column */}
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center bg-zinc-950">
          {currentUser ? (
            /* LOGGED-IN USER PROFILE VIEW */
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div
                  className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${getAvatarGradient(
                    selectedAvatar
                  )} flex items-center justify-center text-2xl font-black text-white shadow-lg border border-white/20 uppercase`}
                >
                  {(displayName || currentUser.displayName || 'U').charAt(0)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold text-white">
                      {currentUser.displayName}
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-md">
                      <Crown className="w-3 h-3" />
                      {currentUser.plan}
                      {(currentUser.plan === 'VIP 7 DIAS' ||
                        currentUser.plan === 'VIP MENSAL') &&
                        currentUser.planExpiresAt && (
                          <span className="text-amber-100 ml-1">
                            • {formatRemainingDaysLabel(currentUser.planExpiresAt)}
                          </span>
                        )}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {currentUser.email || 'Membro Verificado CINEFLIX PRO'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="block text-xs font-semibold text-zinc-300 mb-1.5"
                  >
                    Nome do Perfil
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="profile-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-zinc-300 mb-2">
                    Escolha a Cor do seu Avatar
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {AVATAR_PRESETS.map((preset) => {
                      const active = selectedAvatar === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setSelectedAvatar(preset.id)}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-white/10 border-white text-white font-semibold'
                              : 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg bg-gradient-to-br ${preset.gradient} shrink-0`}
                          />
                          <span className="text-xs truncate">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {statusMessage && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                    {statusMessage}
                  </div>
                )}

                {errorMessage && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                    {errorMessage}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#E50914] to-[#B20710] hover:from-[#ff1f2c] hover:to-[#d40813] text-white font-bold text-xs sm:text-sm shadow-[0_0_25px_rgba(229,9,20,0.4)] transition-all cursor-pointer"
                  >
                    {isLoading ? 'Salvando...' : 'Salvar Perfil'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenWatchlist();
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Bookmark className="w-4 h-4 text-[#E50914]" />
                    <span>Minha Lista ({watchlistIds.length})</span>
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-zinc-900 flex items-center justify-between">
                <span className="text-xs text-zinc-500">
                  Sessão ativa e sincronizada
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair da Conta</span>
                </button>
              </div>
            </div>
          ) : (
            /* LOGIN & REGISTRATION FORM VIEW */
            <div className="space-y-5">
              {/* Mode Switch Tabs */}
              <div className="grid grid-cols-2 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMessage(null);
                  }}
                  className={`py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#E50914] text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Entrar na Conta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMessage(null);
                  }}
                  className={`py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#E50914] text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Criar Conta Grátis
                </button>
              </div>

              <div>
                <h3 className="text-xl sm:text-2xl font-black text-white">
                  {mode === 'login'
                    ? 'Bem-vindo de volta ao CINEFLIX PRO'
                    : 'Crie seu perfil de cinema gratuito'}
                </h3>
                <p className="text-xs text-zinc-400 mt-1">
                  {mode === 'login'
                    ? 'Acesse sua lista personalizada e continue assistindo de onde parou.'
                    : 'Preencha seus dados abaixo para liberar todos os recursos VIP 4K.'}
                </p>
              </div>

              {/* Google Quick Auth Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-100 text-black font-bold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all shadow-md cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.6 0 3 .6 4.1 1.7l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.2-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 13.5s.6 4.5 1.6 6.5l3.7-2.9z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 21.4 7.4 24 12 24z"
                  />
                </svg>
                <span>Continuar com Google</span>
              </button>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-zinc-800 w-full" />
                <span className="bg-zinc-950 px-3 text-[11px] text-zinc-500 uppercase tracking-wider">
                  ou com seu e-mail
                </span>
                <div className="border-t border-zinc-800 w-full" />
              </div>

              <form onSubmit={handleSubmitForm} className="space-y-3.5">
                {mode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-xs font-semibold text-zinc-300 mb-1"
                      >
                        Seu Nome ou Apelido
                      </label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-name"
                          type="text"
                          required
                          placeholder="Ex: Nélio Cinema"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-zinc-300 mb-1.5">
                        Escolha seu Avatar
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {AVATAR_PRESETS.map((preset) => {
                          const active = selectedAvatar === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setSelectedAvatar(preset.id)}
                              className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                                active
                                  ? 'bg-white/10 border-white text-white font-semibold'
                                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-white'
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-full bg-gradient-to-br ${preset.gradient}`}
                              />
                              <span className="text-[10px] truncate w-full">
                                {preset.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-zinc-300 mb-1"
                  >
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      placeholder="seuemail@exemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-zinc-300 mb-1"
                  >
                    Senha
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      placeholder="Mínimo de 6 caracteres"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-[#E50914] to-[#B20710] hover:from-[#ff1f2c] hover:to-[#d40813] text-white font-bold text-sm shadow-[0_0_25px_rgba(229,9,20,0.45)] flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>
                    {isLoading
                      ? 'Autenticando...'
                      : mode === 'login'
                      ? 'Entrar no CINEFLIX PRO'
                      : 'Criar Minha Conta Grátis'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
