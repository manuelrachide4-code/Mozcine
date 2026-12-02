import React, { memo, useEffect, useState } from 'react';
import {
  buildTmdbImageUrl,
  type ArtworkTheme,
  type TmdbImageSize
} from '../utils/catalogLogic';

const DEFAULT_THEME: ArtworkTheme = {
  primaryHex: '#0a0a0f',
  secondaryHex: '#1f1218',
  accentHex: '#e50914',
  motif: 'noir'
};

interface TmdbArtworkProps {
  path: string;
  alt: string;
  size?: TmdbImageSize;
  aspect?: 'poster' | 'backdrop' | 'still';
  theme?: ArtworkTheme;
  title?: string;
  subtitle?: string;
  priority?: boolean;
  className?: string;
}

export const TmdbArtwork: React.FC<TmdbArtworkProps> = memo(
  ({
    path,
    alt,
    size = 'w780',
    aspect = 'poster',
    theme = DEFAULT_THEME,
    title,
    subtitle,
    priority = false,
    className = ''
  }) => {
    const [imgError, setImgError] = useState(false);
    const [imgLoaded, setImgLoaded] = useState(false);

    useEffect(() => {
      setImgError(false);
    }, [path]);

    const safeTheme = theme || DEFAULT_THEME;
    const imageUrl = buildTmdbImageUrl(path, size);
    const showImage = Boolean(imageUrl) && !imgError;

    return (
      <div
        className={`relative overflow-hidden select-none bg-[#09090b] ${className}`}
        style={{
          background: `radial-gradient(circle at 65% 25%, ${safeTheme.secondaryHex} 0%, ${safeTheme.primaryHex} 75%, #050505 100%)`
        }}
      >
        {/* Lightweight Fallback Vector Layer — unmounted once real TMDB image is loaded for maximum GPU performance */}
        {(!showImage || !imgLoaded) && (
          <svg
            viewBox={aspect === 'poster' ? '0 0 600 900' : '0 0 1280 720'}
            className="absolute inset-0 w-full h-full object-cover opacity-75 pointer-events-none"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <circle
              cx="65%"
              cy="30%"
              r="140"
              fill={safeTheme.accentHex}
              fillOpacity="0.18"
            />
            <rect
              width="100%"
              height="100%"
              fill={safeTheme.primaryHex}
              fillOpacity="0.45"
            />
          </svg>
        )}

        {/* Editorial Watermark Title when Poster Fallback is visible */}
        {(!showImage || !imgLoaded) && title && (
          <div className="absolute inset-0 flex flex-col justify-end p-4 pointer-events-none">
            <div className="space-y-1">
              {subtitle && (
                <p className="text-[10px] font-mono tracking-wider text-zinc-400">
                  {subtitle}
                </p>
              )}
              <p className="text-sm font-bold leading-tight text-zinc-100 line-clamp-2">
                {title}
              </p>
            </div>
          </div>
        )}

        {/* Official TMDB Image CDN Layer */}
        {showImage && (
          <img
            src={imageUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            className={`relative z-10 w-full h-full object-cover transition-opacity duration-200 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}
      </div>
    );
  }
);
