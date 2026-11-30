import React, { useEffect, useState } from 'react';

interface SurfaceHeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onTest404: () => void;
  overlay?: boolean;
  revealed?: boolean;
  scrolled?: boolean;
  className?: string;
}

const NAV_LINKS = [
  { path: '/', label: 'Lobby' },
  { path: '/archive', label: 'Archive' },
  { path: '/map', label: 'Directory' },
  { path: '/about', label: 'Credits' },
];

export const SurfaceHeader: React.FC<SurfaceHeaderProps> = ({
  currentPath,
  onNavigate,
  onTest404,
  overlay = false,
  revealed = true,
  scrolled: scrolledProp,
  className,
}) => {
  const [internalScrolled, setInternalScrolled] = useState(false);

  useEffect(() => {
    if (typeof scrolledProp === 'boolean') return;
    const onScroll = () => {
      setInternalScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [scrolledProp]);

  const isScrolled = typeof scrolledProp === 'boolean' ? scrolledProp : internalScrolled;

  const defaultSurfaceClasses = overlay
    ? `backdrop-blur-md border-b transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isScrolled
          ? 'bg-[#0a0608]/84 border-[#ff5c61]/22 shadow-[0_12px_36px_rgba(0,0,0,0.58)]'
          : 'bg-transparent border-transparent shadow-none'
      }`
    : `backdrop-blur-md border-b transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isScrolled
          ? 'bg-[#0a0608]/86 border-[#ff5c61]/22 shadow-[0_12px_36px_rgba(0,0,0,0.58)]'
          : 'bg-[#0a0608]/62 border-transparent shadow-none'
      }`;

  const surfaceClasses = className ?? defaultSurfaceClasses;

  if (overlay) {
    return (
      <header
        className={`fixed top-0 left-0 right-0 z-40 ${
          revealed ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        } ${surfaceClasses}`}
      >
        <div
          className={`w-full flex items-center justify-between px-[18px] min-[821px]:px-[calc(44*var(--u))] transition-[padding] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isScrolled
              ? 'py-[13px] min-[821px]:py-[calc(15*var(--u))]'
              : 'py-[16px] min-[821px]:py-[calc(22*var(--u))]'
          }`}
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="font-manrope font-medium text-[20px] min-[821px]:text-[calc(26*var(--u))] tracking-[-0.02em] text-[#f5efe2] whitespace-nowrap shrink-0 transition-opacity duration-300 hover:opacity-80"
          >
            Meridian 404
          </a>

          <div className="flex items-center min-[821px]:gap-[calc(44*var(--u))] shrink-0">
            <nav
              aria-label="Station navigation"
              className="hidden min-[821px]:flex items-center gap-[calc(44*var(--u))] font-manrope text-[calc(14.5*var(--u))] font-medium uppercase tracking-[0.16em]"
            >
              {NAV_LINKS.map((item) => {
                const active = currentPath === item.path;
                return (
                  <a
                    key={item.path}
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(item.path);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`whitespace-nowrap shrink-0 transition-all duration-300 ${
                      active
                        ? 'text-[#f5efe2] underline underline-offset-8 decoration-[#ff5c61]'
                        : 'text-[#f5efe2] hover:opacity-65'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={onTest404}
              className="inline-flex items-center justify-center rounded-full bg-[#f5efe2] text-[#151510] hover:bg-[#ff5c61] hover:text-[#0b0507] hover:-translate-y-px transition-all duration-300 h-[40px] px-[18px] text-[12px] min-[821px]:h-[calc(46*var(--u))] min-[821px]:px-[calc(26*var(--u))] min-[821px]:text-[calc(14.5*var(--u))] font-manrope font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Test a 404
            </button>
          </div>
        </div>

        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-[#ff5c61]/48 to-transparent transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isScrolled ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </header>
    );
  }

  return (
    <header className={`sticky top-0 z-40 ${surfaceClasses}`}>
      <div
        className={`mx-auto max-w-6xl px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 transition-[padding] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isScrolled ? 'py-3' : 'py-4'
        }`}
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="font-manrope text-lg sm:text-xl font-medium tracking-[-0.02em] text-[#f5efe2] whitespace-nowrap shrink-0 transition-opacity duration-300 hover:opacity-80"
        >
          Meridian 404
        </a>

        <div className="flex items-center gap-7 sm:gap-10 shrink-0">
          <nav
            aria-label="Station navigation"
            className="hidden md:flex items-center gap-8 font-manrope text-xs font-medium uppercase tracking-[0.16em]"
          >
            {NAV_LINKS.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 transition-all duration-300 ${
                    active
                      ? 'text-[#f5efe2] underline underline-offset-8 decoration-[#ff5c61]'
                      : 'text-[#cbbda8] hover:text-[#f5efe2]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onTest404}
            className="inline-flex items-center justify-center rounded-full bg-[#f5efe2] text-[#151510] hover:bg-[#ff5c61] hover:text-[#0b0507] hover:-translate-y-px transition-all duration-300 px-5 h-[40px] font-manrope text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            Test a 404
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile station navigation"
        className={`flex md:hidden items-center justify-between gap-2 px-4 py-2.5 border-t font-manrope text-xs font-medium uppercase tracking-[0.12em] overflow-x-auto transition-colors duration-500 ${
          isScrolled ? 'border-[#ff5c61]/18' : 'border-transparent'
        }`}
      >
        {NAV_LINKS.map((item) => {
          const active = currentPath === item.path;
          return (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.path);
              }}
              aria-current={active ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 py-1 px-2.5 rounded transition-colors duration-300 ${
                active ? 'text-[#f5efe2] bg-[#1e0d12]' : 'text-[#b9a993] hover:text-[#f5efe2]'
              }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-[#ff5c61]/48 to-transparent transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isScrolled ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </header>
  );
};
