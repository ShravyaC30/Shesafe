// src/utils/constants.js

// App constants
export const APP_NAME = 'SheSafe';
export const APP_VERSION = '1.0.0';

// Location update interval (2 minutes in milliseconds)
export const LOCATION_UPDATE_INTERVAL = 120000;

// Severity levels
export const SEVERITY_LEVELS = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high'
};

// Unsafe area reasons
export const UNSAFE_REASONS = [
  { value: 'poor_lighting', label: 'Poor lighting' },
  { value: 'isolated', label: 'Isolated area' },
  { value: 'harassment', label: 'Harassment/catcalling' },
  { value: 'suspicious_activity', label: 'Suspicious activity' },
  { value: 'no_people', label: 'No people around' },
  { value: 'other', label: 'Other' }
];

// Storage keys
export const STORAGE_KEYS = {
  USER: 'shesafe_user',
  CONTACTS: 'contacts_',
  SAFETY_PINS: 'safety_pins',
  WALK_SESSIONS: 'walk_sessions_'
};

// ========== WALK SESSION CONSTANTS ==========

// Walk session statuses
export const WALK_STATUS = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  OVERDUE: 'overdue',
  CANCELLED: 'cancelled',
  EMERGENCY: 'emergency'
};

// Walk session update intervals (in milliseconds)
export const WALK_UPDATE_INTERVALS = {
  LOCATION_UPDATE: 30000,      // 30 seconds
  SAFETY_CHECK: 60000,         // 1 minute
  OVERDUE_BUFFER: 300000       // 5 minutes buffer after ETA
};

// Walk safety levels based on time
export const WALK_SAFETY_LEVELS = {
  SAFE: { 
    color: 'text-green-600', 
    bg: 'bg-green-100',
    icon: '✅',
    label: 'On Time' 
  },
  WARNING: { 
    color: 'text-yellow-600', 
    bg: 'bg-yellow-100',
    icon: '⚠️',
    label: 'Almost Due' 
  },
  DANGER: { 
    color: 'text-red-600', 
    bg: 'bg-red-100',
    icon: '🚨',
    label: 'Overdue' 
  }
};

// Walking speed constants (km/h)
export const WALKING_SPEED = {
  AVERAGE: 5,      // Average walking speed in km/h
  SLOW: 3,         // Slow walking speed
  FAST: 6          // Fast walking speed
};

// Walk session event types
export const WALK_EVENTS = {
  STARTED: 'walk_started',
  LOCATION_UPDATED: 'location_updated',
  COMPLETED: 'walk_completed',
  OVERDUE: 'walk_overdue',
  EMERGENCY: 'emergency_alert'
};

// Default ETA buffer (in minutes)
export const DEFAULT_ETA_BUFFER = 5;

// Maximum walk duration (in minutes) - safety limit
export const MAX_WALK_DURATION = 180; // 3 hours

// Walk session collection name in Firestore
export const FIRESTORE_COLLECTIONS = {
  WALK_SESSIONS: 'walkSessions',
  CONTACTS: 'contacts',
  SAFETY_PINS: 'safetyPins',
  USERS: 'users'
};