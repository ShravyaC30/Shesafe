import React from 'react';
import { PanicModeButton } from './PanicModeButton';
import WalkSession from './WalkSession';
import FakeCall from '../call/FakeCall';
import { Navigation2, Clock, Shield } from 'lucide-react';

export const Dashboard = ({ contacts, location, user }) => {
  const userName =
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'there';

  return (
    <div className="space-y-6 pb-24">
      {/* Welcome Section */}
      <div className="animate-in">
        <h2 className="text-2xl font-bold text-surface-800">
          Hi {userName} 👋
        </h2>
        <p className="text-surface-500 mt-1">
          Stay safe and connected with your trusted circle
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-4 animate-in stagger-1">
        <div className="card flex flex-col items-center py-4 border-t-4 border-pink-400">
          <div className="w-10 h-10 bg-pink-100 rounded-xl flex items-center justify-center mb-2">
            <Shield className="w-5 h-5 text-pink-600" />
          </div>
          <span className="text-2xl font-bold text-surface-800">{contacts.length}</span>
          <span className="text-xs text-surface-500">Contacts</span>
        </div>
        <div className="card flex flex-col items-center py-4 border-t-4 border-primary-400">
          <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center mb-2">
            <Navigation2 className="w-5 h-5 text-primary-600" />
          </div>
          <span className="text-2xl font-bold text-surface-800">0</span>
          <span className="text-xs text-surface-500">Safe Walks</span>
        </div>
        <div className="card flex flex-col items-center py-4 border-t-4 border-secondary-400">
          <div className="w-10 h-10 bg-secondary-100 rounded-xl flex items-center justify-center mb-2">
            <Clock className="w-5 h-5 text-secondary-600" />
          </div>
          <span className="text-2xl font-bold text-surface-800">--</span>
          <span className="text-xs text-surface-500">Last Walk</span>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Walk Session - Takes 2 columns on large screens */}
        <div className="lg:col-span-2 animate-in stagger-2">
          <WalkSession 
            contacts={contacts} 
            location={location} 
            user={user} 
          />
        </div>
        
        {/* Fake Call Widget */}
        <div className="animate-in stagger-3">
          <FakeCall />
        </div>
      </div>

      {/* Floating Panic Button */}
      <PanicModeButton 
        contacts={contacts} 
        location={location} 
        user={user} 
      />
    </div>
  );
};
