import React, { useMemo, useState } from 'react';
import {
  Star,
  MessageSquarePlus,
  Trash2,
  X,
  Play,
  Sparkles,
  CheckCircle2,
  User as UserIcon
} from 'lucide-react';
import {
  calculateMediaRatingSummary,
  sortReviewsByNewest,
  type MediaItem,
  type MediaReview
} from '../utils/catalogLogic';
import {
  isAdminEmail,
  type CineflixUserProfile
} from '../services/firebase';
import { getAvatarGradient } from './AuthModal';
import { TmdbArtwork } from './TmdbArtwork';

const STAR_LABELS: Record<number, string> = {
  1: '1 Estrela — Ruim',
  2: '2 Estrelas — Regular',
  3: '3 Estrelas — Bom',
  4: '4 Estrelas — Muito Bom',
  5: '5 Estrelas — Obra-Prima!'
};

function formatReviewDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Agora mesmo';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return 'Recente';
  }
}

interface ReviewsSectionProps {
  item: MediaItem;
  reviews: MediaReview[];
  currentUser: CineflixUserProfile | null;
  onSubmitReview: (params: {
    stars: number;
    comment: string;
    guestName?: string;
  }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onOpenAuthModal?: () => void;
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({
  item,
  reviews,
  currentUser,
  onSubmitReview,
  onDeleteReview,
  onOpenAuthModal
}) => {
  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [hoveredStars, setHoveredStars] = useState<number | null>(null);
  const [commentText, setCommentText] = useState<string>('');
  const [guestName, setGuestName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const itemReviews = useMemo(() => {
    const filtered = reviews.filter(
      (r) => r.mediaId === item.id || r.tmdbId === item.tmdbId
    );
    return sortReviewsByNewest(filtered);
  }, [reviews, item.id, item.tmdbId]);

  const summary = useMemo(
    () => calculateMediaRatingSummary(itemReviews),
    [itemReviews]
  );

  // If no user reviews yet, show a baseline 1-5 score derived from TMDB rating
  const displayedAverage =
    summary.totalReviews > 0
      ? summary.averageStars
      : Math.min(5, Math.max(1, Math.round((item.rating / 2) * 10) / 10));

  const activeStarPreview = hoveredStars ?? selectedStars;
  const isMasterAdmin = isAdminEmail(currentUser?.email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    if (!commentText.trim()) {
      setErrorMsg('Por favor, escreva seu comentário sobre o título.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitReview({
        stars: selectedStars,
        comment: commentText,
        guestName: guestName.trim() || undefined
      });
      setCommentText('');
      setFeedback('Sua avaliação e comentário foram publicados!');
      window.setTimeout(() => setFeedback(null), 4000);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível enviar sua avaliação.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-label={`Avaliações e Comentários de ${item.title}`}
      className="p-5 sm:p-6 bg-[#09090d] border-t border-white/[0.08] space-y-6"
    >
      {/* Top Header + Average Rating Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Average 1-5 Star Score & Distribution Bars */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-zinc-950 border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Avaliação Média dos Usuários
              </span>
              <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
                {item.title}
              </h3>
            </div>

            <div className="text-right">
              <div className="flex items-baseline justify-end gap-1">
                <span className="text-3xl sm:text-4xl font-black text-white">
                  {displayedAverage.toFixed(1)}
                </span>
                <span className="text-xs font-bold text-zinc-400">/ 5</span>
              </div>
              <div
                className="flex items-center justify-end gap-0.5 mt-1"
                aria-label={`Média de ${displayedAverage.toFixed(1)} de 5 estrelas`}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-3.5 h-3.5 ${
                      star <= Math.round(displayedAverage)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-zinc-700'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[11px] text-zinc-400 mt-1">
                {summary.totalReviews > 0
                  ? `${summary.totalReviews} ${
                      summary.totalReviews === 1
                        ? 'avaliação publicada'
                        : 'avaliações publicadas'
                    }`
                  : 'Baseado na nota oficial · Seja o 1º a comentar'}
              </p>
            </div>
          </div>

          {/* 5-to-1 Star Distribution Progress Bars */}
          <div className="space-y-1.5 pt-2 border-t border-white/10">
            {([5, 4, 3, 2, 1] as const).map((starLevel) => {
              const count = summary.starDistribution[starLevel] || 0;
              const pct =
                summary.totalReviews > 0
                  ? Math.round((count / summary.totalReviews) * 100)
                  : starLevel === 5
                  ? 75
                  : starLevel === 4
                  ? 20
                  : 5;

              return (
                <div
                  key={starLevel}
                  className="flex items-center gap-2.5 text-xs"
                >
                  <span className="w-12 font-semibold text-zinc-300 flex items-center gap-1 shrink-0">
                    <span>{starLevel}</span>
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[11px] text-zinc-400 font-mono">
                    {summary.totalReviews > 0 ? count : `${pct}%`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Interactive 1-5 Star Rating & Comment Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 p-5 rounded-2xl bg-zinc-950 border border-white/10 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#E50914]" />
              <span>Deixe sua Nota (1 a 5 Estrelas) e Comentário</span>
            </h4>

            {currentUser ? (
              <span className="text-xs text-zinc-400">
                Comentando como{' '}
                <strong className="text-white">{currentUser.displayName}</strong>
              </span>
            ) : (
              onOpenAuthModal && (
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="text-xs font-bold text-[#E50914] hover:underline cursor-pointer"
                >
                  Entrar na conta VIP
                </button>
              )
            )}
          </div>

          {/* 1 to 5 Interactive Star Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-zinc-900/80 border border-white/[0.07]">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((starValue) => {
                const active = starValue <= activeStarPreview;
                return (
                  <button
                    key={starValue}
                    type="button"
                    onClick={() => setSelectedStars(starValue)}
                    onMouseEnter={() => setHoveredStars(starValue)}
                    onMouseLeave={() => setHoveredStars(null)}
                    aria-label={`Avaliar com ${starValue} ${
                      starValue === 1 ? 'estrela' : 'estrelas'
                    }`}
                    className="p-1.5 rounded-lg hover:bg-white/10 transition-transform hover:scale-110 cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        active
                          ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]'
                          : 'text-zinc-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <span className="text-xs font-bold text-amber-300">
              {STAR_LABELS[activeStarPreview]}
            </span>
          </div>

          {/* Optional Guest Name Input if not logged in */}
          {!currentUser && (
            <div>
              <label
                htmlFor={`guest-name-${item.id}`}
                className="block text-[11px] font-semibold text-zinc-400 mb-1"
              >
                Seu Nome
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id={`guest-name-${item.id}`}
                  type="text"
                  placeholder="Ex: João Silva"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
                />
              </div>
            </div>
          )}

          {/* Comment Textarea */}
          <div>
            <label
              htmlFor={`review-comment-${item.id}`}
              className="block text-[11px] font-semibold text-zinc-400 mb-1"
            >
              Seu Comentário sobre {item.title}
            </label>
            <textarea
              id={`review-comment-${item.id}`}
              rows={3}
              required
              maxLength={600}
              placeholder="O que você achou da história, atuações e qualidade? Compartilhe sua opinião com a comunidade..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="w-full p-3.5 text-xs sm:text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E50914]"
            />
          </div>

          {feedback && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-xs font-semibold text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#E50914] to-[#B20710] hover:from-[#ff1f2c] hover:to-[#d40813] text-white font-bold text-xs sm:text-sm shadow-[0_0_20px_rgba(229,9,20,0.4)] transition-all cursor-pointer"
            >
              {isSubmitting ? 'Publicando...' : 'Publicar Avaliação'}
            </button>
          </div>
        </form>
      </div>

      {/* Recent Comments List ("exiba os comentários mais recentes") */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-black text-white uppercase tracking-wider">
            Comentários Mais Recentes ({itemReviews.length})
          </h4>
        </div>

        {itemReviews.length === 0 ? (
          <div className="p-8 rounded-2xl bg-zinc-950 border border-white/10 text-center space-y-2">
            <p className="text-sm font-bold text-zinc-200">
              Ainda não há comentários para {item.title}
            </p>
            <p className="text-xs text-zinc-400">
              Seja o primeiro a avaliar de 1 a 5 estrelas e deixar sua opinião acima!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {itemReviews.map((rev) => {
              const canDelete =
                isMasterAdmin ||
                (currentUser &&
                  (rev.userId === currentUser.uid ||
                    (rev.userEmail &&
                      rev.userEmail.toLowerCase() ===
                        currentUser.email.toLowerCase())));

              return (
                <article
                  key={rev.id}
                  className="p-4 rounded-2xl bg-zinc-950 border border-white/10 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-9 h-9 rounded-xl bg-gradient-to-br ${getAvatarGradient(
                            rev.userAvatarId
                          )} flex items-center justify-center text-xs font-black text-white uppercase shrink-0`}
                        >
                          {rev.userName.charAt(0)}
                        </span>
                        <div>
                          <p className="text-xs sm:text-sm font-bold text-white leading-tight">
                            {rev.userName}
                          </p>
                          <p className="text-[10px] text-zinc-500">
                            {formatReviewDate(rev.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div
                          className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30"
                          aria-label={`Nota ${rev.stars} de 5 estrelas`}
                        >
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                s <= rev.stars
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-zinc-700'
                              }`}
                            />
                          ))}
                          <span className="ml-1 text-[11px] font-black text-amber-300">
                            {rev.stars}.0
                          </span>
                        </div>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteReview(rev.id)}
                            title="Excluir comentário"
                            aria-label="Excluir comentário"
                            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 border border-white/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * STANDALONE REVIEWS MODAL (When clicking "Avaliações" on a Poster Card or Hero)
 * ============================================================================ */
interface ReviewsModalProps {
  item: MediaItem;
  reviews: MediaReview[];
  currentUser: CineflixUserProfile | null;
  onClose: () => void;
  onPlayItem: (item: MediaItem) => void;
  onSubmitReview: (params: {
    stars: number;
    comment: string;
    guestName?: string;
  }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onOpenAuthModal: () => void;
}

export const ReviewsModal: React.FC<ReviewsModalProps> = ({
  item,
  reviews,
  currentUser,
  onClose,
  onPlayItem,
  onSubmitReview,
  onDeleteReview,
  onOpenAuthModal
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Avaliações e Comentários de ${item.title}`}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl rounded-t-3xl sm:rounded-3xl overflow-hidden bg-[#09090d] border-t sm:border border-white/15 shadow-[0_25px_90px_rgba(0,0,0,0.95)] my-0 sm:my-auto max-h-[92vh] sm:max-h-[90vh] flex flex-col">
        {/* Top Banner Header */}
        <div className="relative p-4 sm:p-6 bg-zinc-950 border-b border-white/10 flex items-center justify-between gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-11 sm:w-14 aspect-[2/3] rounded-xl overflow-hidden shrink-0 border border-white/15">
              <TmdbArtwork
                path={item.posterPath}
                alt={item.title}
                size="w500"
                aspect="poster"
                theme={item.artworkTheme}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-[#E50914]">
                Comunidade CINEFLIX PRO
              </span>
              <h2 className="text-sm sm:text-xl font-black text-white truncate">
                Avaliações & Comentários — {item.title}
              </h2>
              <p className="text-[11px] sm:text-xs text-zinc-400 truncate">
                {item.releaseYear} • {item.genres.join(' / ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onPlayItem(item);
              }}
              className="px-3 sm:px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#ff1f2c] text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Assistir Agora</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar avaliações"
              className="w-9 h-9 rounded-full bg-zinc-900 hover:bg-[#E50914] text-zinc-400 hover:text-white border border-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Reviews Section */}
        <div className="overflow-y-auto">
          <ReviewsSection
            item={item}
            reviews={reviews}
            currentUser={currentUser}
            onSubmitReview={onSubmitReview}
            onDeleteReview={onDeleteReview}
            onOpenAuthModal={onOpenAuthModal}
          />
        </div>
      </div>
    </div>
  );
};
