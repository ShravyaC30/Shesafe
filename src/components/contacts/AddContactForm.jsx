import React, { useState } from 'react';
import { UserPlus, Phone, Mail, User, Loader2 } from 'lucide-react';

export const AddContactForm = ({ onAddContact }) => {
  const [newContact, setNewContact] = useState({ name: '', phone: '', email: '', relationship: '' });
  const [isAdding, setIsAdding] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const handleAdd = async () => {
    if (newContact.name && (newContact.phone || newContact.email)) {
      setIsAdding(true);
      
      // Simulate async operation
      await new Promise(resolve => setTimeout(resolve, 500));
      
      onAddContact(newContact);
      setNewContact({ name: '', phone: '', email: '', relationship: '' });
      setIsAdding(false);
      setIsExpanded(false);
    }
  };

  if (!isExpanded) {
    return (
      <button
        onClick={() => setIsExpanded(true)}
        className="w-full py-4 border-2 border-dashed border-surface-200 rounded-xl text-surface-500 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50/50 transition-all duration-200 flex items-center justify-center gap-2"
      >
        <UserPlus className="w-5 h-5" />
        Add New Contact
      </button>
    );
  }

  return (
    <div className="bg-surface-50 rounded-xl p-5 mb-6 animate-in">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-surface-800 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-primary-600" />
          Add Emergency Contact
        </h3>
        <button
          onClick={() => setIsExpanded(false)}
          className="text-sm text-surface-500 hover:text-surface-700"
        >
          Cancel
        </button>
      </div>
      
      <div className="space-y-4">
        {/* Name */}
        <div>
          <label className="block text-sm font-medium text-surface-600 mb-1.5">
            Full Name *
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
            <input
              type="text"
              placeholder="e.g. Mom, John Doe"
              value={newContact.name}
              onChange={(e) => setNewContact({...newContact, name: e.target.value})}
              className="input pl-11"
            />
          </div>
        </div>
        
        {/* Phone */}
        <div>
          <label className="block text-sm font-medium text-surface-600 mb-1.5">
            Phone Number *
          </label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
            <input
              type="tel"
              placeholder="+1 (555) 000-0000"
              value={newContact.phone}
              onChange={(e) => setNewContact({...newContact, phone: e.target.value})}
              className="input pl-11"
            />
          </div>
        </div>
        
        {/* Email (optional) */}
        <div>
          <label className="block text-sm font-medium text-surface-600 mb-1.5">
            Email <span className="text-surface-400">(optional)</span>
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" />
            <input
              type="email"
              placeholder="contact@example.com"
              value={newContact.email}
              onChange={(e) => setNewContact({...newContact, email: e.target.value})}
              className="input pl-11"
            />
          </div>
        </div>
        
        {/* Relationship */}
        <div>
          <label className="block text-sm font-medium text-surface-600 mb-1.5">
            Relationship <span className="text-surface-400">(optional)</span>
          </label>
          <select
            value={newContact.relationship}
            onChange={(e) => setNewContact({...newContact, relationship: e.target.value})}
            className="input"
          >
            <option value="">Select relationship</option>
            <option value="Parent">Parent</option>
            <option value="Sibling">Sibling</option>
            <option value="Partner">Partner</option>
            <option value="Friend">Friend</option>
            <option value="Colleague">Colleague</option>
            <option value="Other">Other</option>
          </select>
        </div>
        
        {/* Submit Button */}
        <button 
          onClick={handleAdd}
          disabled={!newContact.name || (!newContact.phone && !newContact.email) || isAdding}
          className="w-full btn-primary py-3"
        >
          {isAdding ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <UserPlus className="w-5 h-5" />
              Add Contact
            </>
          )}
        </button>
      </div>
    </div>
  );
};
