import React from 'react';
import { Link, useLocation } from 'react-router';
import { Home, Compass, PlusCircle, LayoutDashboard, User as UserIcon, LogIn, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '../../store/auth.js';

export const MobileBottomNav: React.FC = () => {
  const location = useLocation();
  const { user } = useAuthStore();

  // Hide bottom navigation on live auction detail pages to give exclusive priority to the sticky bid bar
  const isAuctionDetail =
    location.pathname.startsWith('/auctions/') && location.pathname !== '/auctions';
  if (isAuctionDetail) {
    return null;
  }

  const isSeller = Boolean(user?.roles?.includes('seller'));
  const isAdmin = Boolean(user?.roles?.includes('admin'));

  const navItems = [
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
    ...(isSeller
      ? [
          {
            to: '/seller/new',
            label: 'List Item',
            icon: PlusCircle,
            isActive: location.pathname === '/seller/new',
            highlight: true,
          },
        ]
      : []),
    ...(user
      ? [
          {
            to: '/dashboard',
            label: 'Dashboard',
            icon: LayoutDashboard,
            isActive: location.pathname === '/dashboard',
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            to: '/admin',
            label: 'Admin',
            icon: ShieldAlert,
            isActive: location.pathname === '/admin',
          },
        ]
      : []),
    ...(!user
      ? [
          {
            to: '/login',
            label: 'Sign In',
            icon: LogIn,
            isActive: location.pathname === '/login' || location.pathname === '/register',
          },
        ]
      : [
          {
            to: '/dashboard',
            label: 'Account',
            icon: UserIcon,
            isActive: false,
            isProfile: true,
          },
        ]),
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-nilami-ivory-surface/95 backdrop-blur-md border-t border-nilami-border shadow-[0_-4px_16px_rgba(42,36,26,0.06)] safe-area-bottom"
    >
      <div className="flex items-center justify-around h-15 px-1 max-w-md mx-auto">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const isCurrent = item.isActive;

          if (item.highlight) {
            return (
              <Link
                key={index}
                to={item.to}
                className="flex flex-col items-center justify-center -mt-4 group focus:outline-none"
              >
                <div className="w-11 h-11 rounded-2xl bg-nilami-green-dark text-white flex items-center justify-center shadow-md group-hover:bg-nilami-green-pressed transition-transform active:scale-95">
                  <Icon className="w-5 h-5 text-nilami-sand" />
                </div>
                <span className="text-[10px] font-bold text-nilami-text mt-1">
                  {item.label}
                </span>
              </Link>
            );
          }

          if (item.isProfile && user) {
            return (
              <Link
                key={index}
                to={item.to}
                className="flex flex-col items-center justify-center flex-1 py-1 text-center group focus:outline-none"
              >
                <div className="w-6 h-6 rounded-full bg-nilami-green-dark text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="text-[10px] font-semibold text-nilami-text-secondary mt-1 max-w-[54px] truncate">
                  {user.name.split(' ')[0]}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={index}
              to={item.to}
              className={`flex flex-col items-center justify-center flex-1 py-1 text-center transition-colors focus:outline-none ${
                isCurrent
                  ? 'text-nilami-green-dark font-bold'
                  : 'text-nilami-text-muted hover:text-nilami-text font-medium'
              }`}
            >
              <Icon className={`w-5 h-5 ${isCurrent ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              <span className="text-[10px] mt-1 tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
