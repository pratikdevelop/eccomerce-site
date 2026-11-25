import React, { useState } from 'react';
import { Package } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackTitle?: string;
  fit?: 'cover' | 'contain';
}

const STUDIO_FALLBACK_SRC = '/src/assets/images/fallback_product_studio_1795609437151.jpg';

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  containerClassName = '',
  fallbackTitle,
  fit = 'contain',
}) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [studioFailed, setStudioFailed] = useState(false);

  const hasValidSrc = Boolean(src && src.trim().length > 0 && failedSrc !== src);

  if (!hasValidSrc) {
    return (
      <div
        className={`relative w-full h-full bg-[#F2EFE9] overflow-hidden flex flex-col items-center justify-center ${containerClassName}`}
      >
        {!studioFailed && (
          <img
            src={STUDIO_FALLBACK_SRC}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setStudioFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div className="relative z-10 flex flex-col items-center justify-center px-4 text-center">
          <div className="w-10 h-10 rounded-full bg-white/90 border border-[#E6E2D8] flex items-center justify-center text-[#57534E] mb-2">
            <Package className="w-4 h-4" aria-hidden="true" />
          </div>
          {fallbackTitle && (
            <span className="text-xs font-medium text-[#141413]/80 line-clamp-2 max-w-[18ch]">
              {fallbackTitle}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full bg-[#F2EFE9] overflow-hidden ${containerClassName}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src ?? null)}
        className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain p-4'} ${className}`}
      />
    </div>
  );
};
