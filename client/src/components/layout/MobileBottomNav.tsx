import React from 'react';
import { Link, useLocation } from 'react-router';
import { Home, Compass, Bookmark, Gavel, User as UserIcon, LogIn, UserPlus } from 'lucide-react';
import { useAuthStore } from '../../store/auth.js';

export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const { user } = useAuthStore();

  // Hide bottom navigation on live auction detail pages so the sticky bid bar takes focus
  const isAuctionDetail =
    location.pathname.startsWith('/auctions/') && location.pathname !== '/auctions';
  if (isAuctionDetail) {
    return null;
  }

  const currentTab = new URLSearchParams(location.search).get('tab');

  const navItems = user
    ? [
        {
          to: '/',
          label: 'Home',
          icon: Home,
          isActive: location.pathname === '/',
        },
        {
          to: '/auctions',
          label: 'Browse',
          icon: Compass,
          isActive: location.pathname === '/auctions',
        },
        {
          to: '/dashboard?tab=watchlist',
          label: 'Watchlist',
          icon: Bookmark,
          isActive: location.pathname === '/dashboard' && currentTab === 'watchlist',
        },
        {
          to: '/dashboard?tab=bids',
          label: 'Bids',
          icon: Gavel,
          isActive: location.pathname === '/dashboard' && currentTab === 'bids',
        },
        {
          to: '/dashboard',
          label: 'Account',
          icon: UserIcon,
          isActive:
            location.pathname === '/dashboard' &&
            currentTab !== 'watchlist' &&
            currentTab !== 'bids',
        },
      ]
    : [
        {
          to: '/',
          label: 'Home',
          icon: Home,
          isActive: location.pathname === '/',
        },
        {
          to: '/auctions',
          label: 'Browse',
          icon: Compass,
          isActive: location.pathname === '/auctions',
        },
        {
          to: '/login',
          label: 'Sign In',
          icon: LogIn,
          isActive: location.pathname === '/login',
        },
        {
          to: '/register',
          label: 'Register',
          icon: UserPlus,
          isActive: location.pathname === '/register',
        },
      ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-nilami-ivory-surface/95 backdrop-blur-md border-t border-nilami-border shadow-[0_-4px_16px_rgba(31,42,36,0.08)] safe-area-bottom"
    >
      <div className="flex items-center justify-around min-h-[56px] px-1 max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isCurrent = item.isActive;

          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex flex-col items-center justify-center flex-1 min-h-[44px] py-1.5 text-center transition-colors focus:outline-none ${
                isCurrent
                  ? 'text-nilami-green-dark font-bold'
                  : 'text-nilami-text-muted hover:text-nilami-text font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${isCurrent ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              <span className="text-[11px] mt-0.5 tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
