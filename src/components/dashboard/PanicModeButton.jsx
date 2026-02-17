import React, { useState } from 'react';
import { Shield, X, Phone, MessageCircle, MapPin } from 'lucide-react';
import { sendPanicAlert } from '../../services/alertService';

export const PanicModeButton = ({ contacts, location, user, onActivate }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isActivating, setIsActivating] = useState(false);

  const handleActivate = async () => {
    if (!location) {
      alert('Location not available. Please enable location services.');
      return;
    }

    const withPhone = (contacts || []).filter((c) => c.phone);
    if (withPhone.length === 0) {
      alert('Please add trusted contacts with phone numbers in the Contacts tab.');
      return;
    }

    setIsActivating(true);

    try {
      const data = await sendPanicAlert(withPhone, user, location);
      setIsExpanded(false);
      const results = data?.results || [];
      const succeeded = results.filter((r) => r.success).length;
      const failed = results.filter((r) => !r.success);
      if (failed.length === 0) {
        alert(`✅ Emergency alerts sent!\n\n${succeeded} contact(s) have been notified with your location via SMS.`);
      } else if (succeeded > 0) {
        alert(`⚠️ Partially sent.\n\n✅ ${succeeded} contact(s) notified.\n❌ Failed for ${failed.length}: ${failed.map((r) => r.name || r.phone).join(', ')}\n\nReason: ${failed[0]?.error || 'Unknown'}`);
      } else {
        alert(`❌ Could not send SMS to any contact.\n\n${failed[0]?.error || 'Check server and Twilio config.'}\n\n• Use a valid Twilio "From" number in server/.env\n• Add real phone numbers in Contacts (e.g. +1xxxxxxxxxx)\n• On Twilio trial: verify the contact number in Twilio Console`);
      }
      if (onActivate) onActivate();
    } catch (err) {
      console.error('Panic alert error:', err);
      alert(`Could not send alerts: ${err.message}. Check that the server is running and Twilio is configured.`);
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <>
      {/* Overlay when expanded */}
      {isExpanded && (
        <div 
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 animate-fade-in"
          onClick={() => setIsExpanded(false)}
        />
      )}

      {/* Floating panic button */}
      <div className="fixed bottom-6 right-6 z-50">
        {isExpanded ? (
          // Expanded panel
          <div className="bg-white rounded-3xl shadow-float p-6 w-80 animate-scale-in">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-alert-100 rounded-full flex items-center justify-center">
                  <Shield className="w-5 h-5 text-alert-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-surface-800">Emergency Alert</h3>
                  <p className="text-xs text-surface-500">Send SOS to contacts</p>
                </div>
              </div>
              <button 
                onClick={() => setIsExpanded(false)}
                className="p-1.5 hover:bg-surface-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-surface-400" />
              </button>
            </div>

            {/* Info cards */}
            <div className="space-y-2 mb-5">
              <div className="flex items-center gap-3 p-3 bg-surface-50 rounded-xl">
                <MapPin className="w-4 h-4 text-primary-600" />
                <span className="text-sm text-surface-600">
                  {location ? 'Location ready to share' : 'Location unavailable'}
                </span>
                {location && <span className="ml-auto text-xs text-green-600">✓</span>}
              </div>
              <div className="flex items-center gap-3 p-3 bg-surface-50 rounded-xl">
                <Phone className="w-4 h-4 text-primary-600" />
                <span className="text-sm text-surface-600">
                  {contacts.length} emergency contact{contacts.length !== 1 ? 's' : ''}
                </span>
                {contacts.length > 0 && <span className="ml-auto text-xs text-green-600">✓</span>}
              </div>
              <div className="flex items-center gap-3 p-3 bg-surface-50 rounded-xl">
                <MessageCircle className="w-4 h-4 text-primary-600" />
                <span className="text-sm text-surface-600">SMS + Call alerts</span>
                <span className="ml-auto text-xs text-green-600">✓</span>
              </div>
            </div>

            {/* Action button */}
            <button
              onClick={handleActivate}
              disabled={contacts.length === 0 || !location || isActivating}
              className={`
                w-full py-4 rounded-2xl font-semibold text-white transition-all duration-200
                ${isActivating 
                  ? 'bg-alert-400 cursor-wait' 
                  : contacts.length === 0 || !location
                    ? 'bg-surface-300 cursor-not-allowed'
                    : 'bg-alert-500 hover:bg-alert-600 active:scale-[0.98]'
                }
              `}
            >
              {isActivating ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Sending alerts...
                </span>
              ) : contacts.length === 0 ? (
                'Add contacts first'
              ) : !location ? (
                'Enable location'
              ) : (
                'Send Emergency Alert'
              )}
            </button>

            <p className="text-xs text-center text-surface-400 mt-3">
              This will notify all your emergency contacts
            </p>
          </div>
        ) : (
          // Collapsed floating button
          <button
            onClick={() => setIsExpanded(true)}
            className="group flex items-center gap-3 bg-alert-500 text-white pl-5 pr-6 py-4 rounded-full shadow-float hover:bg-alert-600 transition-all duration-200 hover:scale-105 panic-pulse"
          >
            <Shield className="w-5 h-5" />
            <span className="font-semibold">I Need Help</span>
          </button>
        )}
      </div>
    </>
  );
};
