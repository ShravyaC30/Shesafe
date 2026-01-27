import React from 'react';
import { LayoutDashboard, Users, Map } from 'lucide-react';

export const Navigation = ({ activeView, setActiveView }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'contacts', label: 'Contacts', icon: Users },
    { id: 'heatmap', label: 'Safety Map', icon: Map },
  ];
  
  return (
    <nav className="bg-white shadow-sm border-b border-surface-100 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex gap-1 py-2 overflow-x-auto scrollbar-hide">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveView(id)}
              className={`
                relative flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all duration-200 whitespace-nowrap
                ${activeView === id 
                  ? 'bg-surface-100 text-surface-800 shadow-sm' 
                  : 'text-surface-600 hover:bg-surface-100 hover:text-surface-800'
                }
              `}
            >
              {activeView === id && (
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-1 bg-pink-400 rounded-full" />
              )}
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
};
