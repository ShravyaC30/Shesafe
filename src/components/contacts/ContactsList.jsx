import React from 'react';
import { Users, Phone, Mail, Trash2, Shield, UserCheck } from 'lucide-react';
import { AddContactForm } from './AddContactForm';

export const ContactsList = ({ contacts, onAddContact, onRemoveContact }) => {
  // Get initials for avatar
  const getInitials = (name) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Avatar colors
  const avatarColors = [
    'bg-primary-500',
    'bg-secondary-500',
    'bg-pink-500',
    'bg-amber-500',
    'bg-emerald-500',
    'bg-blue-500',
    'bg-rose-500',
    'bg-cyan-500',
  ];

  const getAvatarColor = (index) => avatarColors[index % avatarColors.length];

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="animate-in">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-pink-100 rounded-xl flex items-center justify-center">
            <Users className="w-6 h-6 text-pink-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-surface-800">Emergency Contacts</h2>
            <p className="text-surface-500">
              {contacts.length === 0 
                ? "Add people you trust to contact in emergencies"
                : `${contacts.length} trusted contact${contacts.length > 1 ? 's' : ''}`
              }
            </p>
          </div>
        </div>
      </div>

      {/* Add Contact Form */}
      <div className="animate-in stagger-1">
        <AddContactForm onAddContact={onAddContact} />
      </div>

      {/* Contacts List */}
      <div className="space-y-4">
        {contacts.length === 0 ? (
          <div className="card text-center py-12 animate-in stagger-2">
            <div className="w-16 h-16 bg-surface-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <UserCheck className="w-8 h-8 text-surface-400" />
            </div>
            <h3 className="font-medium text-surface-800 mb-2">No contacts yet</h3>
            <p className="text-surface-500 max-w-sm mx-auto">
              Add your first trusted contact above. They'll be notified during your safe walks and emergencies.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {contacts.map((contact, index) => (
              <div 
                key={contact.id} 
                className="card group hover:shadow-elevated transition-all duration-200 animate-in"
                style={{ animationDelay: `${index * 0.1}s` }}
              >
                <div className="flex items-start gap-4">
                  {/* Avatar */}
                  <div className={`avatar-lg ${getAvatarColor(index)} text-white flex-shrink-0`}>
                    {getInitials(contact.name)}
                  </div>
                  
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-semibold text-surface-800">{contact.name}</h3>
                        {contact.relationship && (
                          <span className="badge-accent text-xs mt-1">
                            {contact.relationship}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => onRemoveContact(contact.id)}
                        className="p-2 text-surface-400 hover:text-alert-500 hover:bg-alert-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        aria-label="Remove contact"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    
                    {/* Contact details */}
                    <div className="mt-3 space-y-2">
                      {contact.phone && (
                        <div className="flex items-center gap-2 text-sm text-surface-600">
                          <Phone className="w-4 h-4 text-surface-400" />
                          <span>{contact.phone}</span>
                        </div>
                      )}
                      {contact.email && (
                        <div className="flex items-center gap-2 text-sm text-surface-600">
                          <Mail className="w-4 h-4 text-surface-400" />
                          <span className="truncate">{contact.email}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                {/* Footer badge */}
                <div className="mt-4 pt-3 border-t border-surface-100 flex items-center gap-2 text-xs text-surface-500">
                  <Shield className="w-3 h-3" />
                  <span>Will be notified during emergencies</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tips section */}
      {contacts.length > 0 && (
        <div className="bg-gradient-to-r from-primary-50 to-secondary-50 rounded-2xl p-6 border border-primary-100 animate-in">
          <h3 className="font-semibold text-surface-800 mb-3 flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary-600" />
            Safety Tips
          </h3>
          <ul className="space-y-2 text-sm text-surface-600">
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 bg-primary-500 rounded-full mt-2"></span>
              <span>Add at least 2-3 trusted contacts for better coverage</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 bg-primary-500 rounded-full mt-2"></span>
              <span>Include contacts who are usually available and nearby</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 bg-primary-500 rounded-full mt-2"></span>
              <span>Make sure your contacts know they're listed as emergency contacts</span>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
