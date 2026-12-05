import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { BasePhotoRecipe } from '../types/studio';
import { createSvgBlobUrl } from '../utils/imageProcessing';
import { buildCssFilterString } from '../utils/svgSanitizer';

interface DesignRendererProps {
  svgCode: string;
  title: string;
  basePhotoDataUrl?: string;
  usesBasePhoto?: boolean;
  baseFilter?: BasePhotoRecipe;
  className?: string;
}

/**
 * Renders sanitized SVG artwork inside a sandboxed <img src="blob:..."> context
 * (zero script execution, zero dangerouslySetInnerHTML) with optional real base photograph compositing.
 */
export function DesignRenderer({
  svgCode,
  title,
  basePhotoDataUrl,
  usesBasePhoto = false,
  baseFilter,
  className = '',
}: DesignRendererProps) {
  const [svgBlobUrl, setSvgBlobUrl] = useState<string>('');
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
    if (!svgCode) {
      setSvgBlobUrl('');
      return;
    }
    const url = createSvgBlobUrl(svgCode);
    setSvgBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [svgCode]);

  const showBase = Boolean(usesBasePhoto && basePhotoDataUrl);
  const cssFilter = showBase ? buildCssFilterString(baseFilter) : 'none';
  const tintHex = showBase ? baseFilter?.tintHex : undefined;
  const tintOpacity = showBase ? baseFilter?.tintOpacity ?? 0 : 0;
  const vignette = showBase ? baseFilter?.vignette ?? 0 : 0;

  if (hasError || !svgBlobUrl) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-slate-100 text-slate-500 ${className}`}
      >
        <ImageOff className="h-6 w-6 mb-2 text-slate-400" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600 px-4 text-center truncate max-w-full">
          {title || 'Design preview unavailable'}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-white select-none ${className}`}>
      {showBase && basePhotoDataUrl && (
        <>
          <img
            src={basePhotoDataUrl}
            alt={`${title} base photograph`}
            referrerPolicy="no-referrer"
            draggable={false}
            style={{ filter: cssFilter }}
            className="absolute inset-0 h-full w-full object-cover"
          />
          {tintHex && tintOpacity > 0 && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{ backgroundColor: tintHex, opacity: tintOpacity }}
            />
          )}
          {vignette > 0 && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at center, transparent 42%, rgba(0, 0, 0, ${vignette.toFixed(2)}) 100%)`,
              }}
            />
          )}
        </>
      )}
      <img
        src={svgBlobUrl}
        alt={title}
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setHasError(true)}
        className="relative block h-full w-full object-contain"
      />
    </div>
  );
}
