import React from 'react';
import { ASSETS } from '../types/cockpit';

interface CockpitFrameProps {
  children: React.ReactNode;
  backgroundSrc?: string;
  hideInnerSlots?: boolean;
  bottomCaption?: string;
  showDsLogo?: boolean;
}

/**
 * Shared enlarged 16:9 metallic DS cockpit bezel stage.
 * Enlarges the cockpit bezel so the metallic design and quilted leather
 * fill the horizontal viewport, and blends black margins transparently.
 */
export const CockpitFrame: React.FC<CockpitFrameProps> = ({
  children,
  backgroundSrc = ASSETS.cockpitAppsFrame,
  hideInnerSlots = true,
  bottomCaption,
  showDsLogo = true,
}) => {
  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse 75% 70% at 50% 50%, rgba(16, 26, 38, 0.55) 0%, rgba(4, 7, 12, 0.94) 70%, #000000 100%)',
      }}
    >
      {/* Enlarged 16:9 cockpit stage so the metallic frame & leather design dominate the screen */}
      <div className="cockpit-stage relative aspect-video max-h-full overflow-visible select-none shrink-0">
        {/* Base metallic cockpit bezel image with lighten blend to make black margins transparent */}
        <img
          src={backgroundSrc}
          alt="Moldura do painel DS"
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none mix-blend-lighten"
        />

        {/* Soft translucent veil over static 7 boxes so quilted leather still shines through */}
        {hideInnerSlots && (
          <div
            className="absolute left-[25.5%] right-[25.5%] top-[39.5%] bottom-[22.5%] rounded-xl pointer-events-none backdrop-blur-[2px]"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(8, 10, 14, 0.42) 0%, rgba(8, 10, 14, 0.22) 72%, transparent 100%)',
            }}
          />
        )}

        {/* Translucent softener over static bottom APPS label when custom caption is rendered */}
        {hideInnerSlots && (
          <div className="absolute left-[43%] right-[43%] bottom-[11.5%] h-[5%] bg-[#071118]/55 backdrop-blur-[3px] rounded-full pointer-events-none" />
        )}

        {/* Clean quilted leather patch when DS emblem should be hidden (e.g., Face 3 Speedometer) */}
        {!showDsLogo && (
          <div
            className="absolute left-[41%] right-[41%] top-[21%] h-[21%] bg-ds-quilted pointer-events-none rounded-xl"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 80% 78% at 50% 50%, black 65%, transparent 100%)',
              maskImage:
                'radial-gradient(ellipse 80% 78% at 50% 50%, black 65%, transparent 100%)',
            }}
          />
        )}

        {/* Interactive cockpit stage content */}
        <div className="absolute inset-0 z-10">{children}</div>

        {/* Bottom centered caption */}
        {bottomCaption && (
          <div className="absolute left-0 right-0 bottom-[11.5%] flex justify-center pointer-events-none z-20">
            <span className="font-hud text-[clamp(9px,1.15vw,15px)] tracking-[0.22em] text-cyan-200/90 uppercase drop-shadow-[0_0_8px_rgba(34,211,238,0.55)]">
              {bottomCaption}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
