import React, { useState } from 'react';
import { BookOpen, LogOut, Menu, User, X } from 'lucide-react';
import { SessionUser } from '../lib/authStore';
import { AppRoute } from '../lib/router';

interface EditorialPageNavProps {
  currentRoute: AppRoute;
  currentUser: SessionUser | null;
  readingListCount: number;
  onNavigate: (to: string) => void;
  onSignOut: () => void;
}

export const EditorialPageNav: React.FC<EditorialPageNavProps> = ({
  currentRoute,
  currentUser,
  readingListCount,
  onNavigate,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Home', to: '/', active: currentRoute === '/' },
    { label: 'Explore', to: '/explore', active: currentRoute === '/explore' },
    {
      label: currentUser ? `My Library (${readingListCount})` : 'My Library',
      to: '/library',
      active: currentRoute === '/library',
    },
    ...(currentUser
      ? [
          { label: 'Stats', to: '/stats', active: currentRoute === '/stats' },
          { label: 'Profile', to: '/profile', active: currentRoute === '/profile' },
        ]
      : []),
    { label: 'Reading Journal', to: '/#memories', active: false },
  ];

  const handleLinkClick = (to: string) => {
    setMobileOpen(false);
    onNavigate(to);
  };

  return (
    <header
      className="sticky top-0 z-40 border-b border-[#E7E3DC]"
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('/');
          }}
          className="font-serif-editorial text-[24px] font-semibold tracking-[-0.02em] text-[#292723] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
        >
          Folio Room
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-[13.5px]"
        >
          {navItems.map((item) => (
            <a
              key={item.to}
              href={item.to}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.to);
              }}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723] ${
                item.active
                  ? 'text-[#292723] font-medium'
                  : 'text-[#77736C] hover:text-[#292723]'
              }`}
            >
              <span>{item.label}</span>
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-[2px] h-[1.5px] bg-[#292723]"
                />
              )}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single account / primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {currentUser ? (
            <div className="hidden md:flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleLinkClick('/profile')}
                className="inline-flex items-center gap-2 text-[13px] font-medium text-[#292723] hover:text-[#77736C] transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
                title={`Open profile (${currentUser.email})`}
              >
                <User className="w-3.5 h-3.5 text-[#77736C]" strokeWidth={1.75} />
                <span>{currentUser.name}</span>
              </button>
              <span aria-hidden="true" className="text-[#E7E3DC]">
                |
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="press-btn inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E7E3DC] bg-[#F7F5F0] hover:border-[#292723] text-[12.5px] font-medium text-[#292723] transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleLinkClick('/signin')}
              className="hidden md:inline-flex press-btn items-center gap-2 px-4 py-2 bg-[#292723] hover:bg-[#3c3b36] text-[#FFFFFF] text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
            >
              <span>Sign In</span>
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 border border-[#E7E3DC] bg-[#F7F5F0] text-[#292723] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#292723]"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E7E3DC] bg-[#FFFFFF] px-5 py-4 space-y-3">
          <nav className="flex flex-col gap-2" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <a
                key={item.to}
                href={item.to}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.to);
                }}
                className={`py-2 text-[14px] border-b border-[#E7E3DC]/60 flex items-center justify-between ${
                  item.active
                    ? 'text-[#292723] font-semibold'
                    : 'text-[#77736C]'
                }`}
              >
                <span>{item.label}</span>
              </a>
            ))}
          </nav>

          <div className="pt-2 flex items-center justify-between gap-3">
            {currentUser ? (
              <>
                <div className="flex items-center gap-2 text-[13px] text-[#292723] min-w-0">
                  <BookOpen className="w-3.5 h-3.5 text-[#77736C] shrink-0" />
                  <span className="truncate">{currentUser.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="press-btn px-3.5 py-2 border border-[#E7E3DC] bg-[#F7F5F0] text-[12.5px] font-medium text-[#292723] whitespace-nowrap"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => handleLinkClick('/signin')}
                className="press-btn w-full py-2.5 bg-[#292723] text-[#FFFFFF] text-[13px] font-medium"
              >
                Sign In to Your Library
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
