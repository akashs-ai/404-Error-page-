import React from 'react';

interface HauntedAtmosphereLayerProps {
  variant?: 'surface' | 'error';
  reduceMotion?: boolean;
}

/**
 * Restrained, high-craft World: Haunted atmosphere shared across every page.
 * Uses deep blackout-cabinet vignette (#12090c), subtle moving sea-fog mist,
 * and faint analog CRT scanlines without hurting text legibility.
 */
export const HauntedAtmosphereLayer: React.FC<HauntedAtmosphereLayerProps> = ({
  variant = 'surface',
  reduceMotion = false,
}) => {
  const isError = variant === 'error';

  return (
    <>
      {/* Drifting spectral mist & crimson-phosphor cabinet aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2] overflow-hidden"
      >
        <div
          className={`absolute -inset-[18%] ${
            reduceMotion ? '' : 'haunted-mist-a'
          }`}
          style={{
            background: isError
              ? 'radial-gradient(ellipse 46% 36% at 24% 26%, rgba(255, 92, 97, 0.085) 0%, rgba(18, 9, 12, 0) 70%), radial-gradient(ellipse 42% 34% at 78% 72%, rgba(157, 255, 122, 0.055) 0%, rgba(18, 9, 12, 0) 68%)'
              : 'radial-gradient(ellipse 48% 36% at 18% 22%, rgba(255, 92, 97, 0.065) 0%, rgba(12, 7, 9, 0) 70%), radial-gradient(ellipse 44% 34% at 82% 76%, rgba(157, 255, 122, 0.04) 0%, rgba(12, 7, 9, 0) 70%)',
          }}
        />
        <div
          className={`absolute -inset-[14%] ${
            reduceMotion ? '' : 'haunted-mist-b'
          }`}
          style={{
            background: isError
              ? 'radial-gradient(ellipse 52% 40% at 74% 20%, rgba(230, 199, 156, 0.055) 0%, rgba(10, 6, 8, 0) 72%)'
              : 'radial-gradient(ellipse 52% 40% at 76% 18%, rgba(230, 199, 156, 0.045) 0%, rgba(10, 6, 8, 0) 72%)',
          }}
        />
      </div>

      {/* Faint analog 1974 monitor scanlines + deep cabinet vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[3] haunted-scanlines"
        style={{ opacity: isError ? 0.24 : 0.14 }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[3]"
        style={{
          background: isError
            ? 'radial-gradient(ellipse 78% 74% at 50% 48%, rgba(10, 6, 8, 0) 48%, rgba(8, 4, 6, 0.62) 100%)'
            : 'radial-gradient(ellipse 82% 78% at 50% 48%, rgba(10, 6, 8, 0) 56%, rgba(8, 4, 6, 0.48) 100%)',
        }}
      />
    </>
  );
};
