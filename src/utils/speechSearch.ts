/**
 * Pure Web Speech API helpers for Portuguese voice search in CINEFLIX PRO.
 */

export interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

export interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionConstructor(
  win: unknown = typeof window !== 'undefined' ? window : undefined
): SpeechRecognitionConstructor | null {
  if (!win || typeof win !== 'object') return null;
  const candidate = win as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  const ctor = candidate.SpeechRecognition || candidate.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as SpeechRecognitionConstructor) : null;
}

export function isSpeechRecognitionSupported(
  win: unknown = typeof window !== 'undefined' ? window : undefined
): boolean {
  return getSpeechRecognitionConstructor(win) !== null;
}

/**
 * Normalizes voice transcripts by stripping trailing punctuation added by mobile keyboards/STT engines
 * so movie titles like "Vingadores." become "Vingadores".
 */
export function cleanVoiceSearchTranscript(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.,!?;:"""''`]+|[.,!?;:"""''`]+$/g, '')
    .trim();
}

export function formatSpeechErrorMessage(errorCode: string): string {
  switch ((errorCode || '').toLowerCase()) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permissão do microfone negada. Ative o microfone nas configurações do navegador para pesquisar por voz.';
    case 'no-speech':
      return 'Nenhuma fala detectada. Tente falar o nome do filme ou série mais perto do microfone.';
    case 'audio-capture':
      return 'Nenhum microfone encontrado neste aparelho.';
    case 'network':
      return 'Sem ligação ao serviço de reconhecimento de fala. Verifique a sua internet.';
    case 'aborted':
      return 'Pesquisa por voz cancelada.';
    default:
      return 'Não foi possível iniciar o reconhecimento de voz neste navegador. Use Google Chrome no Android ou Desktop.';
  }
}
