import React from 'react';
import { Shield, LogOut } from 'lucide-react';

export const Header = ({ user, onLogout }) => {
  const userName =
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'User';

  // Get initials for avatar
  const getInitials = (name) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <header className="bg-gradient-to-r from-pink-600 via-fuchsia-600 to-purple-600 text-white shadow-elevated">
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex justify-between items-center">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="bg-white/20 backdrop-blur-sm p-2 rounded-xl">
              <Shield className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white">
                SheSafe
              </h1>
              <p className="text-xs text-white/80 font-medium">
                Your safety companion
              </p>
            </div>
          </div>

          {/* User section */}
          <div className="flex items-center gap-3">
            {/* User info */}
            <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-white/20">
              <div className="text-right">
                <p className="text-sm font-medium">Welcome back</p>
                <p className="text-xs text-primary-100">{userName}</p>
              </div>
              <div className="w-9 h-9 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-sm font-semibold">
                {getInitials(userName)}
              </div>
            </div>

            {/* Logout button */}
            <button
              onClick={onLogout}
              className="p-2 hover:bg-white/10 rounded-xl transition-colors"
              aria-label="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
