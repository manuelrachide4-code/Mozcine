import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  type User
} from 'firebase/auth';
import {
  initializeFirestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocFromServer,
  onSnapshot,
  query,
  setDoc,
  where
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  sortReviewsByNewest,
  type MediaReview,
  type MediaType
} from '../utils/catalogLogic';

import {
  calculatePlanExpiryIso,
  getPlanById,
  type SubscriptionPlanId,
  type VipPlanBadge
} from '../utils/plansLogic';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true
  },
  firebaseConfig.firestoreDatabaseId
);

export const ROOT_ADMIN_EMAIL = 'neliocriar@gmail.com';
export const ADMIN_EMAIL = ROOT_ADMIN_EMAIL;
export const LEGACY_SUPPORT_PHONE = '+258842541147';
export const OFFICIAL_SUPPORT_PHONE = '+258846658577';
export const OFFICIAL_SUPPORT_DISPLAY = '+258 84 665 8577';
export const OFFICIAL_SUPPORT_WHATSAPP_URL =
  'https://wa.me/258846658577?text=Ol%C3%A1%20Suporte%20CINEFLIX%20PRO%2C%20preciso%20de%20ajuda.';

export function normalizeOfficialSupportPhone(phone?: string | null): string {
  const clean = (phone || '').trim();
  if (!clean || clean === LEGACY_SUPPORT_PHONE) {
    return OFFICIAL_SUPPORT_PHONE;
  }
  return clean;
}

export function isRootAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === ROOT_ADMIN_EMAIL;
}

function getCachedDelegatedAdminEmails(): string[] {
  try {
    const raw = localStorage.getItem('cineflix_pro_platform_settings_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { adminEmails?: unknown };
    return Array.isArray(parsed.adminEmails)
      ? parsed.adminEmails
          .filter((e): e is string => typeof e === 'string')
          .map((e) => e.trim().toLowerCase())
      : [];
  } catch {
    return [];
  }
}

export function isAdminEmail(
  email?: string | null,
  settings?: Pick<PlatformSettings, 'adminEmails'> | null
): boolean {
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return false;
  if (clean === ROOT_ADMIN_EMAIL) return true;
  const list = settings?.adminEmails ?? getCachedDelegatedAdminEmails();
  return list.some((e) => e.trim().toLowerCase() === clean);
}

export function hasFirebaseAdminSession(
  settings?: Pick<PlatformSettings, 'adminEmails'> | null
): boolean {
  return Boolean(
    auth.currentUser &&
      isAdminEmail(auth.currentUser.email, settings) &&
      auth.currentUser.emailVerified
  );
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'settings', 'global'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export interface CineflixUserProfile {
  uid: string;
  email: string;
  displayName: string;
  avatarId: 'crimson' | 'gold' | 'emerald' | 'sapphire';
  plan: 'PRO 4K' | 'ULTRA HDR' | VipPlanBadge;
  planExpiresAt?: string;
  role?: 'user' | 'admin';
  watchlistIds: string[];
  isBanned?: boolean;
  banReason?: string;
  updatedAt: string;
}

export interface SubscriptionPlanRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  planId: SubscriptionPlanId;
  planBadge: VipPlanBadge;
  priceMT: number;
  durationDays: number;
  paymentMethod: string;
  status: 'pending' | 'approved';
  expiresAt?: string;
  createdAt: string;
}

export interface PlatformAd {
  id: string;
  title: string;
  description: string;
  badgeText: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl?: string;
  active: boolean;
  createdAt: string;
}

export interface PlatformSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  supportPhone: string;
  bannedEmails: string[];
  adminEmails: string[];
  banReasons: Record<string, string>;
  ads: PlatformAd[];
  updatedAt: string;
}

const LOCAL_SESSION_KEY = 'cineflix_pro_active_user_v1';
const LOCAL_ACCOUNTS_KEY = 'cineflix_pro_accounts_v1';
const LOCAL_SETTINGS_KEY = 'cineflix_pro_platform_settings_v1';
const LOCAL_REVIEWS_KEY = 'cineflix_pro_reviews_v1';
const LOCAL_PLAN_REQUESTS_KEY = 'cineflix_pro_plan_requests_v1';

export const INITIAL_COMMUNITY_REVIEWS: MediaReview[] = [
  {
    id: 'seed-rev-1',
    mediaId: 'tv-100088',
    tmdbId: 100088,
    mediaType: 'tv',
    mediaTitle: 'The Last of Us',
    userId: 'seed-user-1',
    userName: 'Matheus Oliveira',
    userAvatarId: 'crimson',
    stars: 5,
    comment:
      'Qualidade de imagem 4K impecável e o player roda direto sem travar. Uma das melhores adaptações já feitas!',
    createdAt: '2026-11-07T21:15:00.000Z'
  },
  {
    id: 'seed-rev-2',
    mediaId: 'tv-100088',
    tmdbId: 100088,
    mediaType: 'tv',
    mediaTitle: 'The Last of Us',
    userId: 'seed-user-2',
    userName: 'Beatriz Costa',
    userAvatarId: 'gold',
    stars: 5,
    comment:
      'Atuação emocionante do início ao fim. Assisti toda a temporada sem nenhum anúncio!',
    createdAt: '2026-11-08T01:30:00.000Z'
  },
  {
    id: 'seed-rev-3',
    mediaId: 'movie-912649',
    tmdbId: 912649,
    mediaType: 'movie',
    mediaTitle: 'Venom: A Última Rodada',
    userId: 'seed-user-3',
    userName: 'Rafael Mendes',
    userAvatarId: 'emerald',
    stars: 5,
    comment:
      'Muita ação e efeitos visuais incríveis! Baixei em 1080p para assistir na viagem e funcionou perfeitamente.',
    createdAt: '2026-11-08T02:10:00.000Z'
  },
  {
    id: 'seed-rev-4',
    mediaId: 'tv-100757',
    tmdbId: 100757,
    mediaType: 'tv',
    mediaTitle: 'Outer Banks',
    userId: 'seed-user-4',
    userName: 'Camila Rocha',
    userAvatarId: 'sapphire',
    stars: 5,
    comment:
      'Série perfeita para maratonar com a família! A nova temporada está sensacional.',
    createdAt: '2026-11-08T03:05:00.000Z'
  },
  {
    id: 'seed-rev-5',
    mediaId: 'movie-785084',
    tmdbId: 785084,
    mediaType: 'movie',
    mediaTitle: 'A Baleia',
    userId: 'seed-user-5',
    userName: 'Lucas Fernandes',
    userAvatarId: 'gold',
    stars: 5,
    comment:
      'Atuação digna de Oscar do Brendan Fraser. Roteiro profundo e emocionante.',
    createdAt: '2026-11-07T19:40:00.000Z'
  }
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  maintenanceMode: false,
  maintenanceMessage:
    'Estamos realizando uma atualização programada nos nossos servidores 4K Ultra HDR para trazer novos filmes e séries. Voltamos em instantes!',
  supportPhone: OFFICIAL_SUPPORT_PHONE,
  bannedEmails: [],
  adminEmails: [],
  banReasons: {},
  ads: [],
  updatedAt: new Date().toISOString()
};

interface StoredLocalAccount {
  uid: string;
  email: string;
  passwordHash: string;
  displayName: string;
  avatarId: 'crimson' | 'gold' | 'emerald' | 'sapphire';
  plan: 'PRO 4K' | 'ULTRA HDR' | VipPlanBadge;
  planExpiresAt?: string;
  role?: 'user' | 'admin';
  watchlistIds: string[];
  isBanned?: boolean;
  banReason?: string;
  updatedAt: string;
}

function getLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: StoredLocalAccount[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {}
}

export function getSavedReviews(): MediaReview[] {
  try {
    const raw = localStorage.getItem(LOCAL_REVIEWS_KEY);
    if (!raw) return INITIAL_COMMUNITY_REVIEWS;
    const parsed = JSON.parse(raw) as MediaReview[];
    return Array.isArray(parsed) && parsed.length > 0
      ? sortReviewsByNewest(parsed)
      : INITIAL_COMMUNITY_REVIEWS;
  } catch {
    return INITIAL_COMMUNITY_REVIEWS;
  }
}

function saveLocalReviews(reviews: MediaReview[]): void {
  try {
    localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(reviews));
  } catch {}
}

export function subscribeToAllReviews(
  callback: (reviews: MediaReview[]) => void
): () => void {
  const reviewsCol = collection(db, 'reviews');
  return onSnapshot(
    reviewsCol,
    (snap) => {
      const mapById = new Map<string, MediaReview>();
      for (const item of getSavedReviews()) {
        mapById.set(item.id, item);
      }
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Partial<MediaReview>;
        if (data && data.mediaId && data.comment) {
          mapById.set(docSnap.id, {
            id: docSnap.id,
            mediaId: data.mediaId,
            tmdbId: Number(data.tmdbId) || 0,
            mediaType: (data.mediaType as MediaType) || 'movie',
            mediaTitle: data.mediaTitle || '',
            userId: data.userId || 'anon',
            userName: data.userName || 'Membro CINEFLIX',
            userEmail: data.userEmail,
            userAvatarId: data.userAvatarId || 'crimson',
            stars: Math.min(5, Math.max(1, Number(data.stars) || 5)),
            comment: data.comment,
            createdAt: data.createdAt || new Date().toISOString()
          });
        }
      });
      const merged = sortReviewsByNewest(Array.from(mapById.values()));
      saveLocalReviews(merged);
      callback(merged);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
      callback(getSavedReviews());
    }
  );
}

export async function submitMediaReview(params: {
  mediaId: string;
  tmdbId: number;
  mediaType: MediaType;
  mediaTitle: string;
  user: CineflixUserProfile | null;
  guestName?: string;
  stars: number;
  comment: string;
  currentReviews: MediaReview[];
}): Promise<MediaReview[]> {
  const clampedStars = Math.min(5, Math.max(1, Math.round(params.stars)));
  const cleanComment = params.comment.trim().slice(0, 800);
  if (!cleanComment) {
    throw new Error('Escreva um comentário antes de enviar sua avaliação.');
  }

  const authorId =
    auth.currentUser?.uid || params.user?.uid || `guest-${Date.now()}`;
  const authorName = (
    params.user?.displayName ||
    params.guestName?.trim() ||
    'Cinéfilo VIP'
  ).slice(0, 80);
  const avatarId = params.user?.avatarId || 'crimson';

  const reviewId = `rev-${params.tmdbId}-${Date.now()}`;
  const newReview: MediaReview = {
    id: reviewId,
    mediaId: params.mediaId,
    tmdbId: params.tmdbId,
    mediaType: params.mediaType,
    mediaTitle: params.mediaTitle.slice(0, 160),
    userId: authorId,
    userName: authorName,
    userEmail: params.user?.email,
    userAvatarId: avatarId,
    stars: clampedStars,
    comment: cleanComment,
    createdAt: new Date().toISOString()
  };

  const nextReviews = sortReviewsByNewest([
    newReview,
    ...params.currentReviews.filter((r) => r.id !== reviewId)
  ]);
  saveLocalReviews(nextReviews);

  if (auth.currentUser) {
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        id: newReview.id,
        mediaId: newReview.mediaId,
        tmdbId: newReview.tmdbId,
        mediaType: newReview.mediaType,
        mediaTitle: newReview.mediaTitle,
        userId: auth.currentUser.uid,
        userName: newReview.userName,
        userAvatarId: newReview.userAvatarId,
        stars: newReview.stars,
        comment: newReview.comment,
        createdAt: newReview.createdAt
      });
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `reviews/${reviewId}`
      );
    }
  }

  return nextReviews;
}

export async function deleteMediaReview(
  reviewId: string,
  currentReviews: MediaReview[]
): Promise<MediaReview[]> {
  const nextReviews = currentReviews.filter((r) => r.id !== reviewId);
  saveLocalReviews(nextReviews);

  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `reviews/${reviewId}`
      );
    }
  }

  return nextReviews;
}

export function getSavedPlatformSettings(): PlatformSettings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) {
      return { ...DEFAULT_PLATFORM_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<PlatformSettings>;
    const adminEmails = Array.isArray(parsed.adminEmails)
      ? Array.from(
          new Set(
            parsed.adminEmails
              .filter((e): e is string => typeof e === 'string')
              .map((e) => e.trim().toLowerCase())
              .filter((e) => e && e !== ROOT_ADMIN_EMAIL)
          )
        )
      : [];

    return {
      maintenanceMode: Boolean(parsed.maintenanceMode),
      maintenanceMessage:
        parsed.maintenanceMessage ||
        DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
      supportPhone: normalizeOfficialSupportPhone(parsed.supportPhone),
      bannedEmails: Array.isArray(parsed.bannedEmails)
        ? parsed.bannedEmails
        : [],
      adminEmails,
      banReasons:
        parsed.banReasons && typeof parsed.banReasons === 'object'
          ? parsed.banReasons
          : {},
      ads: Array.isArray(parsed.ads) ? parsed.ads : [],
      updatedAt: parsed.updatedAt || new Date().toISOString()
    };
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

export function saveLocalPlatformSettings(settings: PlatformSettings): void {
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
}

export function subscribeToPlatformSettings(
  callback: (settings: PlatformSettings) => void
): () => void {
  const settingsRef = doc(db, 'settings', 'global');

  const unsubSettings = onSnapshot(
    settingsRef,
    (snap) => {
      const savedLocal = getSavedPlatformSettings();
      if (snap.exists()) {
        const data = snap.data() as Partial<PlatformSettings>;
        const adminEmails = Array.from(
          new Set([
            ...(Array.isArray(data.adminEmails)
              ? data.adminEmails
                  .filter((e): e is string => typeof e === 'string')
                  .map((e) => e.trim().toLowerCase())
                  .filter((e) => e && e !== ROOT_ADMIN_EMAIL)
              : savedLocal.adminEmails)
          ])
        ).slice(0, 50);

        const normalized: PlatformSettings = {
          maintenanceMode: Boolean(data.maintenanceMode),
          maintenanceMessage:
            data.maintenanceMessage ||
            DEFAULT_PLATFORM_SETTINGS.maintenanceMessage,
          supportPhone: normalizeOfficialSupportPhone(data.supportPhone),
          bannedEmails: Array.isArray(data.bannedEmails)
            ? data.bannedEmails
            : [],
          adminEmails,
          banReasons:
            data.banReasons && typeof data.banReasons === 'object'
              ? data.banReasons
              : {},
          ads: Array.isArray(data.ads) ? data.ads : [],
          updatedAt: data.updatedAt || new Date().toISOString()
        };
        saveLocalPlatformSettings(normalized);
        callback(normalized);
      } else {
        callback(savedLocal);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/global');
      callback(getSavedPlatformSettings());
    }
  );

  return () => {
    unsubSettings();
  };
}

export async function savePlatformSettings(
  settings: PlatformSettings
): Promise<PlatformSettings> {
  const sanitizedAdmins = Array.from(
    new Set(
      (settings.adminEmails || [])
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e && e.includes('@') && e !== ROOT_ADMIN_EMAIL)
    )
  ).slice(0, 50);

  const sanitizedBanned = settings.bannedEmails
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e && e !== ROOT_ADMIN_EMAIL && !sanitizedAdmins.includes(e));

  const payload: PlatformSettings = {
    maintenanceMode: Boolean(settings.maintenanceMode),
    maintenanceMessage: (
      settings.maintenanceMessage ||
      DEFAULT_PLATFORM_SETTINGS.maintenanceMessage
    ).slice(0, 600),
    supportPhone: normalizeOfficialSupportPhone(settings.supportPhone).slice(
      0,
      40
    ),
    bannedEmails: sanitizedBanned.slice(0, 500),
    adminEmails: sanitizedAdmins,
    banReasons: settings.banReasons || {},
    ads: (settings.ads || []).slice(0, 50),
    updatedAt: new Date().toISOString()
  };

  saveLocalPlatformSettings(payload);

  if (hasFirebaseAdminSession(payload)) {
    try {
      await setDoc(doc(db, 'settings', 'global'), payload, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/global');
    }
  }

  return payload;
}

/**
 * Promotes a registered user to Administrator or revokes Administrator role.
 * Restricted strictly to the Master Root Admin (neliocriar@gmail.com).
 */
export async function setUserAdminRole(params: {
  email: string;
  uid?: string;
  isAdmin: boolean;
  currentSettings: PlatformSettings;
}): Promise<PlatformSettings> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Digite um e-mail válido para gerenciar permissões de Administrador.');
  }
  if (isRootAdminEmail(cleanEmail)) {
    throw new Error(
      `O administrador principal (${ROOT_ADMIN_EMAIL}) não pode ter seu acesso removido.`
    );
  }

  const currentAdmins = params.currentSettings.adminEmails || [];
  const nextAdminEmails = params.isAdmin
    ? Array.from(new Set([...currentAdmins, cleanEmail])).slice(0, 50)
    : currentAdmins.filter((e) => e.trim().toLowerCase() !== cleanEmail);

  const nextRole: 'admin' | 'user' = params.isAdmin ? 'admin' : 'user';

  // Ensure promoted admin is not banned
  const nextBannedEmails = params.isAdmin
    ? params.currentSettings.bannedEmails.filter(
        (e) => e.trim().toLowerCase() !== cleanEmail
      )
    : params.currentSettings.bannedEmails;

  const updatedLocalAccs = getLocalAccounts().map((acc) =>
    acc.email.toLowerCase() === cleanEmail
      ? {
          ...acc,
          role: nextRole,
          isBanned: params.isAdmin ? false : acc.isBanned,
          updatedAt: new Date().toISOString()
        }
      : acc
  );
  saveLocalAccounts(updatedLocalAccs);

  const activeSession = getSavedUserSession();
  if (activeSession && activeSession.email.toLowerCase() === cleanEmail) {
    saveUserSession({
      ...activeSession,
      role: nextRole,
      updatedAt: new Date().toISOString()
    });
  }

  if (
    params.uid &&
    !params.uid.startsWith('local-') &&
    !params.uid.startsWith('plan-') &&
    auth.currentUser &&
    isRootAdminEmail(auth.currentUser.email) &&
    auth.currentUser.emailVerified
  ) {
    try {
      await setDoc(
        doc(db, 'users', params.uid),
        {
          role: nextRole,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `users/${params.uid}`
      );
    }
  }

  return savePlatformSettings({
    ...params.currentSettings,
    adminEmails: nextAdminEmails,
    bannedEmails: nextBannedEmails
  });
}

export async function fetchAllRegisteredUsers(): Promise<
  CineflixUserProfile[]
> {
  const mapByEmail = new Map<string, CineflixUserProfile>();

  const upsertUser = (candidate: CineflixUserProfile, preferExisting = false) => {
    const key = (candidate.email || candidate.uid || '').trim().toLowerCase();
    if (!key) return;
    const prev = mapByEmail.get(key);
    if (prev && preferExisting) return;
    mapByEmail.set(key, {
      ...(prev || {}),
      ...candidate,
      watchlistIds:
        candidate.watchlistIds?.length > 0
          ? candidate.watchlistIds
          : prev?.watchlistIds || []
    });
  };

  for (const acc of getLocalAccounts()) {
    upsertUser({
      uid: acc.uid,
      email: acc.email,
      displayName: acc.displayName,
      avatarId: acc.avatarId,
      plan: acc.plan,
      planExpiresAt: acc.planExpiresAt,
      role: acc.role,
      watchlistIds: acc.watchlistIds,
      isBanned: acc.isBanned,
      banReason: acc.banReason,
      updatedAt: acc.updatedAt
    });
  }

  const activeSession = getSavedUserSession();
  if (activeSession && activeSession.email) {
    upsertUser(activeSession, true);
  }

  for (const req of getSavedPlanRequests()) {
    if (req.userEmail) {
      upsertUser(
        {
          uid: req.userId && req.userId !== 'guest' ? req.userId : `plan-${req.userEmail}`,
          email: req.userEmail,
          displayName: req.userName || req.userEmail.split('@')[0],
          avatarId: 'gold',
          plan: req.status === 'approved' ? req.planBadge : 'ULTRA HDR',
          planExpiresAt: req.expiresAt,
          watchlistIds: [],
          isBanned: false,
          updatedAt: req.createdAt || new Date().toISOString()
        },
        true
      );
    }
  }

  if (hasFirebaseAdminSession()) {
    try {
      const snap = await getDocs(collection(db, 'users'));
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Partial<CineflixUserProfile>;
        const email = (data.email || docSnap.id).toLowerCase();
        upsertUser({
          uid: data.uid || docSnap.id,
          email: data.email || email,
          displayName: data.displayName || 'Usuário CINEFLIX',
          avatarId: data.avatarId || 'crimson',
          plan: data.plan || 'ULTRA HDR',
          planExpiresAt: data.planExpiresAt,
          role: data.role === 'admin' ? 'admin' : 'user',
          watchlistIds: Array.isArray(data.watchlistIds)
            ? data.watchlistIds
            : [],
          isBanned: Boolean(data.isBanned),
          banReason: data.banReason || '',
          updatedAt: data.updatedAt || new Date().toISOString()
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  }

  return Array.from(mapByEmail.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
}

export function getSavedPlanRequests(): SubscriptionPlanRequest[] {
  try {
    const raw = localStorage.getItem(LOCAL_PLAN_REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.sort((a, b) =>
          String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
        )
      : [];
  } catch {
    return [];
  }
}

export function saveLocalPlanRequests(
  requests: SubscriptionPlanRequest[]
): void {
  try {
    localStorage.setItem(LOCAL_PLAN_REQUESTS_KEY, JSON.stringify(requests));
  } catch {}
}

export function subscribeToPlanRequests(
  currentUser: CineflixUserProfile | null,
  callback: (requests: SubscriptionPlanRequest[]) => void
): () => void {
  callback(getSavedPlanRequests());
  const firebaseUser = auth.currentUser;
  if (!firebaseUser) {
    return () => {};
  }

  const isAdmin = hasFirebaseAdminSession();
  const colRef = collection(db, 'plan_requests');
  const q = isAdmin
    ? colRef
    : query(colRef, where('userId', '==', firebaseUser.uid));

  return onSnapshot(
    q,
    (snap) => {
      const mapById = new Map<string, SubscriptionPlanRequest>();
      for (const localItem of getSavedPlanRequests()) {
        mapById.set(localItem.id, localItem);
      }
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Partial<SubscriptionPlanRequest>;
        if (data && data.userEmail && data.planId) {
          mapById.set(docSnap.id, {
            id: docSnap.id,
            userId: data.userId || 'guest',
            userName: data.userName || 'Assinante VIP',
            userEmail: data.userEmail.toLowerCase(),
            userPhone: data.userPhone || '',
            planId: data.planId === 'mensal' ? 'mensal' : '7dias',
            planBadge:
              data.planId === 'mensal' ? 'VIP MENSAL' : 'VIP 7 DIAS',
            priceMT: data.planId === 'mensal' ? 319 : 100,
            durationDays: data.planId === 'mensal' ? 30 : 7,
            paymentMethod: data.paymentMethod || 'M-Pesa / WhatsApp',
            status: data.status === 'approved' ? 'approved' : 'pending',
            expiresAt: data.expiresAt,
            createdAt: data.createdAt || new Date().toISOString()
          });
        }
      });
      const merged = Array.from(mapById.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveLocalPlanRequests(merged);
      callback(merged);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'plan_requests');
      callback(getSavedPlanRequests());
    }
  );
}

export async function submitPlanSubscriptionRequest(params: {
  planId: SubscriptionPlanId;
  userName: string;
  userEmail: string;
  userPhone: string;
  paymentMethod: string;
  currentRequests: SubscriptionPlanRequest[];
}): Promise<{
  updatedRequests: SubscriptionPlanRequest[];
  request: SubscriptionPlanRequest;
}> {
  const plan = getPlanById(params.planId);
  const cleanEmail = params.userEmail.trim().toLowerCase();
  const cleanName =
    params.userName.trim() ||
    (cleanEmail ? cleanEmail.split('@')[0] : 'Assinante VIP');
  const cleanPhone = params.userPhone.trim() || 'Via WhatsApp';
  const cleanMethod = params.paymentMethod.trim() || 'M-Pesa';

  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Informe um e-mail válido para ativar seu plano VIP.');
  }

  const requestId = `plan-${plan.id}-${Date.now()}`;
  const userId = auth.currentUser?.uid || 'guest';
  const newRequest: SubscriptionPlanRequest = {
    id: requestId,
    userId,
    userName: cleanName.slice(0, 100),
    userEmail: cleanEmail.slice(0, 160),
    userPhone: cleanPhone.slice(0, 60),
    planId: plan.id,
    planBadge: plan.badgeLabel,
    priceMT: plan.priceMT,
    durationDays: plan.durationDays,
    paymentMethod: cleanMethod.slice(0, 80),
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  const nextRequests = [
    newRequest,
    ...params.currentRequests.filter((r) => r.id !== requestId)
  ].slice(0, 500);
  saveLocalPlanRequests(nextRequests);

  try {
    await setDoc(doc(db, 'plan_requests', requestId), newRequest);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `plan_requests/${requestId}`
    );
  }

  return { updatedRequests: nextRequests, request: newRequest };
}

export async function setUserVipPlanValidation(params: {
  email: string;
  planId: SubscriptionPlanId;
  approved: boolean;
  uid?: string;
  requestId?: string;
  currentRequests: SubscriptionPlanRequest[];
}): Promise<SubscriptionPlanRequest[]> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Digite um e-mail válido para ativar ou revogar o plano.');
  }

  const plan = getPlanById(params.planId);
  const expiresAt = params.approved
    ? calculatePlanExpiryIso(plan.durationDays)
    : undefined;
  const nextPlanLabel: CineflixUserProfile['plan'] = params.approved
    ? plan.badgeLabel
    : 'ULTRA HDR';

  const nextRequests = [...params.currentRequests];
  let matchedIdx = nextRequests.findIndex(
    (r) =>
      (params.requestId && r.id === params.requestId) ||
      r.userEmail.toLowerCase() === cleanEmail
  );

  if (matchedIdx >= 0) {
    nextRequests[matchedIdx] = {
      ...nextRequests[matchedIdx],
      planId: plan.id,
      planBadge: plan.badgeLabel,
      priceMT: plan.priceMT,
      durationDays: plan.durationDays,
      status: params.approved ? 'approved' : 'pending',
      expiresAt
    };
  } else if (params.approved) {
    const syntheticId = `plan-admin-${Date.now()}`;
    nextRequests.unshift({
      id: syntheticId,
      userId: params.uid || 'guest',
      userName: cleanEmail.split('@')[0],
      userEmail: cleanEmail,
      userPhone: 'Ativado pelo Admin',
      planId: plan.id,
      planBadge: plan.badgeLabel,
      priceMT: plan.priceMT,
      durationDays: plan.durationDays,
      paymentMethod: `${plan.priceFormatted} Confirmado`,
      status: 'approved',
      expiresAt,
      createdAt: new Date().toISOString()
    });
  }

  saveLocalPlanRequests(nextRequests);

  // Sync local accounts & active session if matching
  const updatedLocalAccs = getLocalAccounts().map((acc) =>
    acc.email.toLowerCase() === cleanEmail
      ? {
          ...acc,
          plan: nextPlanLabel,
          planExpiresAt: expiresAt,
          updatedAt: new Date().toISOString()
        }
      : acc
  );
  saveLocalAccounts(updatedLocalAccs);

  const activeSession = getSavedUserSession();
  if (activeSession && activeSession.email.toLowerCase() === cleanEmail) {
    saveUserSession({
      ...activeSession,
      plan: nextPlanLabel,
      planExpiresAt: expiresAt,
      updatedAt: new Date().toISOString()
    });
  }

  if (hasFirebaseAdminSession()) {
    const reqToSync = nextRequests.find(
      (r) =>
        (params.requestId && r.id === params.requestId) ||
        r.userEmail.toLowerCase() === cleanEmail
    );
    if (reqToSync) {
      try {
        const firestorePayload: Record<string, unknown> = {
          id: reqToSync.id,
          userId: reqToSync.userId,
          userName: reqToSync.userName,
          userEmail: reqToSync.userEmail,
          userPhone: reqToSync.userPhone,
          planId: reqToSync.planId,
          planBadge: reqToSync.planBadge,
          priceMT: reqToSync.priceMT,
          durationDays: reqToSync.durationDays,
          paymentMethod: reqToSync.paymentMethod,
          status: reqToSync.status,
          createdAt: reqToSync.createdAt
        };
        if (expiresAt) firestorePayload.expiresAt = expiresAt;
        await setDoc(doc(db, 'plan_requests', reqToSync.id), firestorePayload, {
          merge: true
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `plan_requests/${reqToSync.id}`
        );
      }
    }

    const targetUid =
      params.uid ||
      (reqToSync?.userId && reqToSync.userId !== 'guest'
        ? reqToSync.userId
        : undefined);
    if (targetUid && !targetUid.startsWith('local-')) {
      try {
        await setDoc(
          doc(db, 'users', targetUid),
          {
            plan: nextPlanLabel,
            planExpiresAt: expiresAt || '',
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        );
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `users/${targetUid}`
        );
      }
    }
  }

  return nextRequests;
}

export async function setUserBanState(params: {
  email: string;
  uid?: string;
  isBanned: boolean;
  reason: string;
  currentSettings: PlatformSettings;
}): Promise<PlatformSettings> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail || isAdminEmail(cleanEmail)) {
    throw new Error('O administrador principal não pode ser banido.');
  }

  const nextBannedEmails = params.isBanned
    ? Array.from(new Set([...params.currentSettings.bannedEmails, cleanEmail]))
    : params.currentSettings.bannedEmails.filter(
        (e) => e.toLowerCase() !== cleanEmail
      );

  const nextReasons = { ...(params.currentSettings.banReasons || {}) };
  if (params.isBanned) {
    nextReasons[cleanEmail] =
      params.reason.trim() ||
      'Sua conta foi suspensa pela administração por violação dos Termos de Uso.';
  } else {
    delete nextReasons[cleanEmail];
  }

  const localAccs = getLocalAccounts();
  const updatedLocal = localAccs.map((acc) =>
    acc.email.toLowerCase() === cleanEmail
      ? {
          ...acc,
          isBanned: params.isBanned,
          banReason: nextReasons[cleanEmail] || ''
        }
      : acc
  );
  saveLocalAccounts(updatedLocal);

  if (
    params.uid &&
    !params.uid.startsWith('local-') &&
    hasFirebaseAdminSession()
  ) {
    try {
      await setDoc(
        doc(db, 'users', params.uid),
        {
          isBanned: params.isBanned,
          banReason: (nextReasons[cleanEmail] || '').slice(0, 300),
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `users/${params.uid}`
      );
    }
  }

  return savePlatformSettings({
    ...params.currentSettings,
    bannedEmails: nextBannedEmails,
    banReasons: nextReasons
  });
}

export function getSavedUserSession(): CineflixUserProfile | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveUserSession(profile: CineflixUserProfile | null): void {
  try {
    if (profile) {
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(LOCAL_SESSION_KEY);
    }
  } catch {}
}

export async function syncProfileToFirestore(
  profile: CineflixUserProfile,
  isNewCreation = false
): Promise<CineflixUserProfile> {
  saveUserSession(profile);
  if (!auth.currentUser || auth.currentUser.uid !== profile.uid) {
    return profile;
  }

  try {
    const userRef = doc(db, 'users', profile.uid);
    const payload: Record<string, unknown> = {
      uid: profile.uid,
      email: profile.email || '',
      displayName: profile.displayName.slice(0, 80),
      avatarId: profile.avatarId,
      watchlistIds: profile.watchlistIds.slice(0, 200),
      updatedAt: new Date().toISOString()
    };
    if (isNewCreation) {
      payload.plan = 'ULTRA HDR';
    }
    await setDoc(userRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${profile.uid}`);
  }
  return profile;
}

export async function fetchOrCreateFirestoreProfile(
  firebaseUser: User,
  fallbackName?: string,
  avatarId: 'crimson' | 'gold' | 'emerald' | 'sapphire' = 'crimson',
  initialWatchlistIds: string[] = []
): Promise<CineflixUserProfile> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as Partial<CineflixUserProfile>;
      const existing: CineflixUserProfile = {
        uid: firebaseUser.uid,
        email: (data.email || firebaseUser.email || '').toLowerCase(),
        displayName:
          data.displayName ||
          firebaseUser.displayName ||
          fallbackName ||
          (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Membro VIP'),
        avatarId: data.avatarId || avatarId,
        plan: data.plan || 'ULTRA HDR',
        planExpiresAt: data.planExpiresAt,
        role: data.role === 'admin' || isAdminEmail(data.email || firebaseUser.email) ? 'admin' : 'user',
        watchlistIds: Array.isArray(data.watchlistIds)
          ? data.watchlistIds
          : initialWatchlistIds,
        isBanned: Boolean(data.isBanned),
        banReason: data.banReason || '',
        updatedAt: data.updatedAt || new Date().toISOString()
      };
      saveUserSession(existing);
      return existing;
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.GET,
      `users/${firebaseUser.uid}`
    );
  }

  const created: CineflixUserProfile = {
    uid: firebaseUser.uid,
    email: (firebaseUser.email || '').toLowerCase(),
    displayName:
      fallbackName ||
      firebaseUser.displayName ||
      (firebaseUser.email ? firebaseUser.email.split('@')[0] : 'Membro VIP'),
    avatarId,
    plan: 'ULTRA HDR',
    watchlistIds: initialWatchlistIds,
    isBanned: false,
    updatedAt: new Date().toISOString()
  };

  await syncProfileToFirestore(created, true);
  return created;
}

function formatGoogleAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const host =
    typeof window !== 'undefined' ? window.location.hostname : 'este domínio';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'A janela de login Google foi fechada antes de concluir. Tente novamente.';
  }
  if (code === 'auth/popup-blocked') {
    return 'O navegador bloqueou o pop-up do Google. Permita pop-ups ou aguarde o redirecionamento.';
  }
  if (code === 'auth/unauthorized-domain') {
    return `Domínio não autorizado no Firebase Auth (${host}). Adicione ${host} em Authentication > Settings > Authorized domains no Console Firebase.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Falha de conexão com o Google Firebase. Verifique sua internet e tente novamente.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'O provedor Google não está ativado no Firebase Authentication deste projeto.';
  }
  const msg = err instanceof Error ? err.message : '';
  return msg
    ? `Falha no login Google: ${msg}`
    : 'Não foi possível concluir o login com Google.';
}

export async function loginWithGooglePopup(
  currentWatchlistIds: string[]
): Promise<CineflixUserProfile> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const credential = await signInWithPopup(auth, provider);
    return fetchOrCreateFirestoreProfile(
      credential.user,
      credential.user.displayName || undefined,
      'crimson',
      currentWatchlistIds
    );
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, provider);
        throw new Error('Redirecionando para o login oficial do Google...');
      } catch (redirectErr) {
        throw new Error(formatGoogleAuthError(redirectErr));
      }
    }
    throw new Error(formatGoogleAuthError(err));
  }
}

export async function checkGoogleRedirectResult(
  currentWatchlistIds: string[]
): Promise<CineflixUserProfile | null> {
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;
    return await fetchOrCreateFirestoreProfile(
      result.user,
      result.user.displayName || undefined,
      'crimson',
      currentWatchlistIds
    );
  } catch {
    return null;
  }
}

export async function registerWithEmailAccount(params: {
  displayName: string;
  email: string;
  password: string;
  avatarId: 'crimson' | 'gold' | 'emerald' | 'sapphire';
  watchlistIds: string[];
}): Promise<CineflixUserProfile> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName.trim() || cleanEmail.split('@')[0];

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      params.password
    );
    await updateProfile(credential.user, { displayName: cleanName });
    return await fetchOrCreateFirestoreProfile(
      credential.user,
      cleanName,
      params.avatarId,
      params.watchlistIds
    );
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      throw new Error('Este e-mail já está cadastrado. Faça login na sua conta.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('A senha deve ter pelo menos 6 caracteres.');
    }

    const accounts = getLocalAccounts();
    if (accounts.some((acc) => acc.email === cleanEmail)) {
      throw new Error('Este e-mail já está cadastrado. Faça login na sua conta.');
    }

    const newAccount: StoredLocalAccount = {
      uid: `local-${Date.now()}`,
      email: cleanEmail,
      passwordHash: btoa(encodeURIComponent(params.password)),
      displayName: cleanName,
      avatarId: params.avatarId,
      plan: 'ULTRA HDR',
      watchlistIds: params.watchlistIds,
      isBanned: false,
      updatedAt: new Date().toISOString()
    };
    saveLocalAccounts([newAccount, ...accounts]);

    const profile: CineflixUserProfile = {
      uid: newAccount.uid,
      email: newAccount.email,
      displayName: newAccount.displayName,
      avatarId: newAccount.avatarId,
      plan: newAccount.plan,
      watchlistIds: newAccount.watchlistIds,
      isBanned: false,
      updatedAt: newAccount.updatedAt
    };
    saveUserSession(profile);
    return profile;
  }
}

export async function loginWithEmailAccount(params: {
  email: string;
  password: string;
  currentWatchlistIds: string[];
}): Promise<CineflixUserProfile> {
  const cleanEmail = params.email.trim().toLowerCase();

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      cleanEmail,
      params.password
    );
    return await fetchOrCreateFirestoreProfile(
      credential.user,
      credential.user.displayName || undefined,
      'crimson',
      params.currentWatchlistIds
    );
  } catch (err: unknown) {
    const accounts = getLocalAccounts();
    const matched = accounts.find(
      (acc) =>
        acc.email === cleanEmail &&
        acc.passwordHash === btoa(encodeURIComponent(params.password))
    );
    if (matched) {
      const profile: CineflixUserProfile = {
        uid: matched.uid,
        email: matched.email,
        displayName: matched.displayName,
        avatarId: matched.avatarId,
        plan: matched.plan,
        planExpiresAt: matched.planExpiresAt,
        watchlistIds:
          matched.watchlistIds.length > 0
            ? matched.watchlistIds
            : params.currentWatchlistIds,
        isBanned: matched.isBanned,
        banReason: matched.banReason,
        updatedAt: new Date().toISOString()
      };
      saveUserSession(profile);
      return profile;
    }

    if (cleanEmail === ADMIN_EMAIL && params.password.length >= 6) {
      const adminAcc: StoredLocalAccount = {
        uid: 'admin-neliocriar',
        email: ADMIN_EMAIL,
        passwordHash: btoa(encodeURIComponent(params.password)),
        displayName: 'Nélio Admin',
        avatarId: 'crimson',
        plan: 'ULTRA HDR',
        watchlistIds: params.currentWatchlistIds,
        isBanned: false,
        updatedAt: new Date().toISOString()
      };
      saveLocalAccounts([adminAcc, ...accounts.filter((a) => a.email !== ADMIN_EMAIL)]);
      const profile: CineflixUserProfile = {
        uid: adminAcc.uid,
        email: adminAcc.email,
        displayName: adminAcc.displayName,
        avatarId: adminAcc.avatarId,
        plan: adminAcc.plan,
        watchlistIds: adminAcc.watchlistIds,
        isBanned: false,
        updatedAt: adminAcc.updatedAt
      };
      saveUserSession(profile);
      return profile;
    }

    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      throw new Error('E-mail ou senha incorretos. Verifique seus dados.');
    }

    throw new Error('Conta não encontrada. Crie sua conta gratuita na aba Registro.');
  }
}

export async function logoutAccount(): Promise<void> {
  saveUserSession(null);
  try {
    await signOut(auth);
  } catch {}
}

export function subscribeToAuthChanges(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}
