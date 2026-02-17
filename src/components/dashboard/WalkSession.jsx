import React, { useState, useEffect, useRef } from 'react';
import { 
  Navigation, 
  MapPin, 
  Clock, 
  Users, 
  Shield, 
  Send,
  AlertTriangle,
  UserCheck,
  Search,
  Loader2,
  CheckCircle,
  Crosshair,
  ArrowRight,
  Check,
  Info
} from 'lucide-react';
import { useMaps } from '../../context/MapsContext';
import { Autocomplete } from '@react-google-maps/api';
import { sendWalkStartAlert, sendWalkLateAlert, sendWalkArrivedAlert } from '../../services/alertService';

const WalkSession = ({ contacts, location, user }) => {
  // Get maps loading state
  const { isLoaded, loadError } = useMaps();
  
  // Use provided user or fallback
  const currentUser = user || {
    name: 'User',
    email: 'user@example.com'
  };
  
  // State declarations
  const [selectedContacts, setSelectedContacts] = useState([]);
  const [isSharing, setIsSharing] = useState(false);
  const [routeInfo, setRouteInfo] = useState(null);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [monitorTimer, setMonitorTimer] = useState(null);
  const [isWalkActive, setIsWalkActive] = useState(false);

  // Refs so the ETA timeout callback can see latest location and contact/route info
  const locationRef = useRef(location);
  const selectedContactsRef = useRef(selectedContacts);
  const routeInfoRef = useRef(routeInfo);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);
  useEffect(() => {
    selectedContactsRef.current = selectedContacts;
  }, [selectedContacts]);
  useEffect(() => {
    routeInfoRef.current = routeInfo;
  }, [routeInfo]);
  
  // Location states
  const [destination, setDestination] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [currentAddress, setCurrentAddress] = useState('Detecting your location...');
  const [isCalculating, setIsCalculating] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(true);
  
  // Autocomplete ref
  const autocompleteRef = useRef(null);
  
  // Handle place selection from autocomplete
  const onPlaceSelected = () => {
    if (autocompleteRef.current) {
      const place = autocompleteRef.current.getPlace();
      if (place && place.formatted_address) {
        setDestination(place.formatted_address);
      } else if (place && place.name) {
        setDestination(place.name);
      }
    }
  };
  
  // Get user's current location and convert to address
  useEffect(() => {
    const getLocationAndAddress = async () => {
      if (navigator.geolocation) {
        try {
          setIsGettingLocation(true);
          
          const position = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 8000,
              maximumAge: 30000
            });
          });
          
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const coords = `${lat},${lng}`;
          setCurrentLocation(coords);
          
          if (isLoaded && window.google && window.google.maps) {
            const geocoder = new window.google.maps.Geocoder();
            geocoder.geocode({ location: { lat, lng } }, (results, status) => {
              if (status === 'OK' && results[0]) {
                setCurrentAddress(results[0].formatted_address);
              } else {
                setCurrentAddress('Your current location');
              }
              setIsGettingLocation(false);
            });
          } else {
            setCurrentAddress('Your current location');
            setIsGettingLocation(false);
          }
          
        } catch (error) {
          console.error('Location error:', error);
          setCurrentAddress('Location unavailable');
          setIsGettingLocation(false);
        }
      }
    };
    
    getLocationAndAddress();
  }, [isLoaded]);
  
  // Calculate route using Google Maps Directions Service
  const calculateRoute = async () => {
    if (!destination.trim() || !currentLocation) return;
    
    setIsCalculating(true);
    
    try {
      if (!isLoaded || !window.google || !window.google.maps) {
        throw new Error('Google Maps not loaded');
      }
      
      const directionsService = new window.google.maps.DirectionsService();
      const [lat, lng] = currentLocation.split(',').map(Number);
      
      const result = await new Promise((resolve, reject) => {
        directionsService.route(
          {
            origin: { lat, lng },
            destination: destination,
            travelMode: window.google.maps.TravelMode.WALKING
          },
          (response, status) => {
            if (status === 'OK') {
              resolve(response);
            } else {
              reject(new Error(`Directions request failed: ${status}`));
            }
          }
        );
      });
      
      const route = result.routes[0];
      const leg = route.legs[0];
      
      const now = new Date();
      const durationInMinutes = Math.ceil(leg.duration.value / 60);
      const etaDate = new Date(now.getTime() + leg.duration.value * 1000);
      const etaString = etaDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      
      setRouteInfo({
        origin: leg.start_address,
        destination: leg.end_address,
        distance: leg.distance.text,
        estimatedTime: leg.duration.text,
        durationInMinutes: durationInMinutes,
        eta: etaString,
        etaTimestamp: etaDate.getTime(),
        mapLink: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(currentLocation)}&destination=${encodeURIComponent(destination)}&travelmode=walking`
      });
      
    } catch (error) {
      console.error('Route calculation error:', error);
      alert('Could not calculate route. Please check the address and try again.');
    } finally {
      setIsCalculating(false);
    }
  };

  // Start trip monitoring; when ETA+5min passes without arrival, send late alert via Twilio
  const startTripMonitoring = (durationMinutes) => {
    if (!durationMinutes || durationMinutes <= 0) return;

    const monitorDuration = (durationMinutes + 5) * 60 * 1000;

    const timer = setTimeout(async () => {
      const stillMonitoring = true; // closure: we are the timer that was set
      const contacts = selectedContactsRef.current || [];
      const route = routeInfoRef.current;
      const currentLoc = locationRef.current;
      const withPhone = contacts.filter((c) => c.phone);
      if (withPhone.length > 0) {
        try {
          await sendWalkLateAlert(withPhone, currentUser, route, currentLoc);
        } catch (err) {
          console.error('Walk late alert error:', err);
        }
      }
      setIsMonitoring(false);
      alert(`⚠️ Safety Check: You haven't marked yourself as arrived. Your contacts have been notified via SMS.`);
    }, monitorDuration);

    setMonitorTimer(timer);
    setIsMonitoring(true);
  };

  // Share location with selected contacts (send ETA + location via Twilio SMS)
  const shareLocationWithContacts = async () => {
    if (selectedContacts.length === 0) {
      alert('Please select at least one contact');
      return;
    }

    if (!routeInfo) {
      alert('Please calculate your route first');
      return;
    }

    const withPhone = selectedContacts.filter((c) => c.phone);
    if (withPhone.length === 0) {
      alert('Selected contacts need phone numbers to receive SMS. Add phone numbers in the Contacts tab.');
      return;
    }

    setIsSharing(true);

    try {
      await sendWalkStartAlert(withPhone, currentUser, routeInfo);
      setIsWalkActive(true);
      startTripMonitoring(routeInfo.durationInMinutes);
      alert(`✅ Safe walk started!\n\n${withPhone.length} contact(s) have been notified by SMS with your ETA and route.`);
    } catch (err) {
      console.error('Walk start alert error:', err);
      alert(`Could not send notifications: ${err.message}. Check that the server is running.`);
    } finally {
      setIsSharing(false);
    }
  };

  // End walk safely (send "arrived" SMS via Twilio)
  const endWalk = async () => {
    if (monitorTimer) {
      clearTimeout(monitorTimer);
      setMonitorTimer(null);
    }

    setIsMonitoring(false);
    setIsWalkActive(false);

    const withPhone = (selectedContacts || []).filter((c) => c.phone);
    if (withPhone.length > 0) {
      try {
        await sendWalkArrivedAlert(withPhone, currentUser, routeInfo?.destination);
      } catch (err) {
        console.error('Walk arrived alert error:', err);
      }
    }

    alert(`✅ Marked as arrived safely!\n\nYour ${selectedContacts.length} contact(s) have been notified by SMS.`);

    setSelectedContacts([]);
    setRouteInfo(null);
    setDestination('');
  };

  // Available contacts from props
  const availableContacts = contacts || [];
  
  // Calculate progress
  const getStepStatus = (step) => {
    if (isWalkActive) return 'completed';
    switch(step) {
      case 1: return currentLocation && !isGettingLocation ? 'completed' : 'active';
      case 2: return routeInfo ? 'completed' : (currentLocation && !isGettingLocation ? 'active' : 'pending');
      case 3: return selectedContacts.length > 0 ? 'completed' : (routeInfo ? 'active' : 'pending');
      case 4: return isWalkActive ? 'active' : (selectedContacts.length > 0 && routeInfo ? 'active' : 'pending');
      default: return 'pending';
    }
  };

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
  ];

  const getAvatarColor = (index) => avatarColors[index % avatarColors.length];

  return (
    <div className="card p-0 overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-surface-100 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
            <Navigation className="w-5 h-5 text-primary-600" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-surface-800">Safe Walk</h2>
            <p className="text-surface-500 text-sm">Plan your journey with peace of mind</p>
          </div>
        </div>
        
        {/* Progress Steps */}
        <div className="flex items-center justify-between mt-6">
          {[
            { step: 1, label: 'Location', icon: Crosshair },
            { step: 2, label: 'Destination', icon: MapPin },
            { step: 3, label: 'Contacts', icon: Users },
            { step: 4, label: 'Start', icon: Send }
          ].map(({ step, label, icon: Icon }, index) => {
            const status = getStepStatus(step);
            return (
              <div key={step} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div className={`
                    w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300
                    ${status === 'completed' ? 'bg-primary-600 text-white' : 
                      status === 'active' ? 'bg-primary-100 text-primary-600 ring-2 ring-primary-600' : 
                      'bg-surface-100 text-surface-400'}
                  `}>
                    {status === 'completed' ? <Check className="w-5 h-5" /> : <Icon className="w-4 h-4" />}
                  </div>
                  <span className={`text-xs mt-2 ${status === 'pending' ? 'text-surface-400' : 'text-surface-700'}`}>
                    {label}
                  </span>
                </div>
                {index < 3 && (
                  <div className={`w-8 h-0.5 mx-1 ${status === 'completed' ? 'bg-primary-600' : 'bg-surface-200'}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>
      
      {/* Active Walk Banner */}
      {isWalkActive && (
        <div className="bg-green-50 border-b border-green-100 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                <Shield className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="font-medium text-green-800">Safe walk in progress</p>
                <p className="text-sm text-green-600">Tap when you arrive safely</p>
              </div>
            </div>
            <button
              onClick={endWalk}
              className="btn-primary bg-green-600 hover:bg-green-700"
            >
              <CheckCircle className="w-4 h-4" />
              I'm Safe
            </button>
          </div>
          {routeInfo && (
            <div className="mt-3 flex flex-wrap gap-4 text-sm text-green-700">
              <span>📍 {routeInfo.destination}</span>
              <span>⏱️ ETA: {routeInfo.eta}</span>
            </div>
          )}
        </div>
      )}
      
      <div className="p-6 space-y-6">
        {/* Step 1: Current Location */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="step-completed">1</span>
            <h3 className="font-medium text-surface-800">Your Location</h3>
            {!isGettingLocation && currentLocation && (
              <span className="badge-success ml-auto">
                <Check className="w-3 h-3 mr-1" />
                Detected
              </span>
            )}
          </div>
          
          <div className="bg-surface-50 rounded-xl p-4">
            {isGettingLocation ? (
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-primary-600" />
                <span className="text-surface-600">Detecting your location...</span>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center">
                    <Crosshair className="w-5 h-5 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-medium text-surface-800 line-clamp-1">{currentAddress}</p>
                    <p className="text-sm text-surface-500">Starting point</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (navigator.geolocation) {
                      setIsGettingLocation(true);
                      navigator.geolocation.getCurrentPosition(
                        (pos) => {
                          setCurrentLocation(`${pos.coords.latitude},${pos.coords.longitude}`);
                          setIsGettingLocation(false);
                        },
                        () => {
                          alert('Failed to get location');
                          setIsGettingLocation(false);
                        }
                      );
                    }
                  }}
                  className="btn-ghost text-sm"
                  disabled={isWalkActive}
                >
                  <Crosshair className="w-4 h-4" />
                  Refresh
                </button>
              </div>
            )}
          </div>
        </div>
        
        {/* Step 2: Destination */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className={routeInfo ? 'step-completed' : 'step-active'}>2</span>
            <h3 className="font-medium text-surface-800">Where are you going?</h3>
            {routeInfo && (
              <span className="badge-success ml-auto">
                <Check className="w-3 h-3 mr-1" />
                Route ready
              </span>
            )}
          </div>
          
          <div className="flex gap-3">
            {isLoaded && window.google && window.google.maps && window.google.maps.places ? (
              <Autocomplete
                onLoad={(autocomplete) => {
                  autocompleteRef.current = autocomplete;
                }}
                onPlaceChanged={onPlaceSelected}
                options={{
                  types: ['establishment', 'geocode'],
                  fields: ['formatted_address', 'name', 'geometry']
                }}
                className="flex-1"
              >
                <input
                  type="text"
                  className="input"
                  placeholder="Enter destination address"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && calculateRoute()}
                  disabled={isWalkActive}
                />
              </Autocomplete>
            ) : (
              <input
                type="text"
                className="input flex-1"
                placeholder="Enter destination address"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && calculateRoute()}
                disabled={isWalkActive}
              />
            )}
            <button
              onClick={calculateRoute}
              disabled={isCalculating || !destination.trim() || isWalkActive || !currentLocation}
              className="btn-primary"
            >
              {isCalculating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Get Route</span>
            </button>
          </div>
          
          {/* Route Info */}
          {routeInfo && (
            <div className="mt-4 grid grid-cols-3 gap-3">
              <div className="bg-primary-50 rounded-xl p-3 text-center">
                <Clock className="w-5 h-5 text-primary-600 mx-auto mb-1" />
                <p className="text-lg font-semibold text-surface-800">{routeInfo.estimatedTime}</p>
                <p className="text-xs text-surface-500">Duration</p>
              </div>
              <div className="bg-secondary-50 rounded-xl p-3 text-center">
                <Navigation className="w-5 h-5 text-secondary-600 mx-auto mb-1" />
                <p className="text-lg font-semibold text-surface-800">{routeInfo.distance}</p>
                <p className="text-xs text-surface-500">Distance</p>
              </div>
              <div className="bg-green-50 rounded-xl p-3 text-center">
                <CheckCircle className="w-5 h-5 text-green-600 mx-auto mb-1" />
                <p className="text-lg font-semibold text-surface-800">{routeInfo.eta}</p>
                <p className="text-xs text-surface-500">ETA</p>
              </div>
            </div>
          )}
        </div>
        
        {/* Step 3: Select Contacts */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className={selectedContacts.length > 0 ? 'step-completed' : (routeInfo ? 'step-active' : 'step-pending')}>3</span>
            <h3 className="font-medium text-surface-800">Select contacts to notify</h3>
            {selectedContacts.length > 0 && (
              <span className="badge-primary ml-auto">
                {selectedContacts.length} selected
              </span>
            )}
          </div>
          
          {availableContacts.length === 0 ? (
            <div className="text-center py-8 bg-surface-50 rounded-xl border-2 border-dashed border-surface-200">
              <Users className="w-12 h-12 text-surface-300 mx-auto mb-3" />
              <p className="text-surface-600 font-medium">No contacts yet</p>
              <p className="text-sm text-surface-400 mt-1">
                Add contacts in the Contacts tab first
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {availableContacts.map((contact, index) => {
                const isSelected = selectedContacts.some(c => c.id === contact.id);
                return (
                  <div
                    key={contact.id}
                    onClick={() => {
                      if (!isWalkActive) {
                        if (isSelected) {
                          setSelectedContacts(prev => prev.filter(c => c.id !== contact.id));
                        } else {
                          setSelectedContacts(prev => [...prev, contact]);
                        }
                      }
                    }}
                    className={`
                      relative flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all duration-200
                      ${isWalkActive ? 'opacity-50 cursor-not-allowed' : 'hover:shadow-card-hover'}
                      ${isSelected 
                        ? 'border-primary-500 bg-primary-50' 
                        : 'border-surface-200 bg-white hover:border-primary-200'}
                    `}
                  >
                    {/* Selection indicator */}
                    <div className={`
                      absolute top-3 right-3 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all
                      ${isSelected ? 'bg-primary-500 border-primary-500' : 'border-surface-300'}
                    `}>
                      {isSelected && <Check className="w-3 h-3 text-white" />}
                    </div>
                    
                    {/* Avatar */}
                    <div className={`avatar-lg ${getAvatarColor(index)} text-white`}>
                      {getInitials(contact.name)}
                    </div>
                    
                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-surface-800 truncate">{contact.name}</h4>
                      <p className="text-sm text-surface-500 truncate">{contact.phone}</p>
                      {contact.relationship && (
                        <span className="badge-accent text-xs mt-1">
                          {contact.relationship}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
        {/* Step 4: Start Walk */}
        <div className="pt-4 border-t border-surface-100">
          {!isWalkActive ? (
            <>
              <div className="flex items-start gap-3 p-4 bg-amber-50 rounded-xl mb-4">
                <Info className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-amber-800">
                    Your selected contacts will receive your destination and ETA. 
                    They'll be automatically notified if you don't arrive on time.
                  </p>
                </div>
              </div>
              
              <button
                onClick={shareLocationWithContacts}
                disabled={isSharing || selectedContacts.length === 0 || !routeInfo}
                className={`
                  w-full py-4 rounded-xl font-semibold text-lg transition-all duration-200 flex items-center justify-center gap-2
                  ${isSharing || selectedContacts.length === 0 || !routeInfo
                    ? 'bg-surface-200 text-surface-400 cursor-not-allowed'
                    : 'bg-primary-600 text-white hover:bg-primary-700 active:scale-[0.99] shadow-lg hover:shadow-xl'}
                `}
              >
                {isSharing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Starting Safe Walk...
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    Start Safe Walk
                    {selectedContacts.length > 0 && (
                      <span className="bg-white/20 px-2 py-0.5 rounded-full text-sm">
                        {selectedContacts.length} contact{selectedContacts.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              onClick={endWalk}
              className="w-full py-4 rounded-xl font-semibold text-lg bg-green-600 text-white hover:bg-green-700 transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle className="w-5 h-5" />
              I've Arrived Safely
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default WalkSession;
