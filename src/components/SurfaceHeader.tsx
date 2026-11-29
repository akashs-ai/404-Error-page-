import React, { useEffect, useState } from 'react';

interface SurfaceHeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  onTest404: () => void;
  overlay?: boolean;
  revealed?: boolean;
  scrolled?: boolean;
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

  if (overlay) {
    return (
      <header
        className={`absolute top-0 left-0 right-0 z-30 pointer-events-none border-b transition-all duration-500 ease-out ${
          revealed ? 'opacity-100' : 'opacity-0'
        } ${
          isScrolled
            ? 'bg-[#060706]/45 backdrop-blur-md border-[#f5efe2]/14 shadow-[0_8px_30px_rgba(0,0,0,0.28)]'
            : 'bg-transparent border-transparent'
        }`}
      >
        <div className="w-full flex items-center justify-between py-[16px] px-[18px] min-[821px]:py-[calc(22*var(--u))] min-[821px]:px-[calc(44*var(--u))]">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="pointer-events-auto font-manrope font-medium text-[20px] min-[821px]:text-[calc(26*var(--u))] tracking-[-0.02em] text-[#f5efe2] whitespace-nowrap shrink-0"
          >
            Meridian 404
          </a>

          <div className="pointer-events-auto flex items-center min-[821px]:gap-[calc(44*var(--u))] shrink-0">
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
                        ? 'text-[#f5efe2] underline underline-offset-8 decoration-[#d9b892]'
                        : 'text-[#f5efe2] hover:opacity-60'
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
              className="inline-flex items-center justify-center rounded-full bg-[#f5efe2] text-[#151510] hover:bg-[#e8dec9] hover:-translate-y-px transition-all duration-300 h-[40px] px-[18px] text-[12px] min-[821px]:h-[calc(46*var(--u))] min-[821px]:px-[calc(26*var(--u))] min-[821px]:text-[calc(14.5*var(--u))] font-manrope font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Test a 404
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-all duration-500 ease-out ${
        isScrolled
          ? 'bg-[#0b0a08]/88 border-[#f5efe2]/22 shadow-[0_12px_36px_rgba(0,0,0,0.45)]'
          : 'bg-[#0b0a08]/68 border-[#f5efe2]/10'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4 sm:gap-8">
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
                      ? 'text-[#f5efe2] underline underline-offset-8 decoration-[#d9b892]'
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
            className="inline-flex items-center justify-center rounded-full bg-[#f5efe2] text-[#151510] hover:bg-[#e8dec9] hover:-translate-y-px transition-all duration-300 px-5 h-[40px] font-manrope text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            Test a 404
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile station navigation"
        className={`flex md:hidden items-center justify-between gap-2 px-4 py-2.5 border-t font-manrope text-xs font-medium uppercase tracking-[0.12em] overflow-x-auto transition-colors duration-500 ${
          isScrolled ? 'border-[#f5efe2]/14' : 'border-[#f5efe2]/8'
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
                active ? 'text-[#f5efe2] bg-[#1b1813]' : 'text-[#b9a993] hover:text-[#f5efe2]'
              }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
    </header>
  );
};
