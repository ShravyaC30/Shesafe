import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  GoogleMap,
  Marker,
  Autocomplete,
  DirectionsRenderer,
  InfoWindow
} from '@react-google-maps/api';
import { useMaps } from '../../context/MapsContext';
import { Navigation, MapPin, Clock, Map, Search } from 'lucide-react';

const mapContainerStyle = {
  width: '100%',
  height: '500px',
  borderRadius: '12px',
  border: '1px solid #e5e7eb',
};

const defaultCenter = {
  lat: 40.7128,
  lng: -74.0060,
};

const defaultZoom = 12;

const GoogleMapWithSearch = ({ onRouteCalculated, initialLocation }) => {
  const { isLoaded, loadError } = useMaps();
  const [map, setMap] = useState(null);
  const [center, setCenter] = useState(initialLocation || defaultCenter);
  const [marker, setMarker] = useState(null);
  const [directions, setDirections] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [distance, setDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [loading, setLoading] = useState(false);
  
  const originRef = useRef();
  const destinationRef = useRef();
  const autocompleteOriginRef = useRef();
  const autocompleteDestRef = useRef();

  // Update center when initialLocation changes (live location updates)
  useEffect(() => {
    if (initialLocation && initialLocation.lat && initialLocation.lng) {
      setCenter(initialLocation);
      // Pan map to new location if map is already loaded
      if (map) {
        map.panTo(initialLocation);
      }
    }
  }, [initialLocation, map]);

  const onMapLoad = useCallback((map) => {
    setMap(map);
    // Center map on initial location if provided
    if (initialLocation && initialLocation.lat && initialLocation.lng) {
      map.panTo(initialLocation);
    }
  }, [initialLocation]);

  const onPlaceChanged = (type) => {
    let autocomplete;
    let setStateFunc;
    
    if (type === 'origin') {
      autocomplete = autocompleteOriginRef.current;
      setStateFunc = setOrigin;
    } else {
      autocomplete = autocompleteDestRef.current;
      setStateFunc = setDestination;
    }
    
    if (!autocomplete) {
      console.error('Autocomplete not initialized');
      return;
    }
    
    try {
      const place = autocomplete.getPlace();
      
      if (!place || !place.geometry) {
        console.log("No details available for input");
        return;
      }
      
      setStateFunc(place.formatted_address || place.name);
      
      if (type === 'destination') {
        const location = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng(),
        };
        setMarker(location);
        setCenter(location);
        setSelectedPlace({
          address: place.formatted_address,
          location: location,
          name: place.name,
        });
      }
    } catch (error) {
      console.error('Error processing place selection:', error);
      alert('Error loading place details. Please try again or enter the address manually.');
    }
  };

  const calculateRoute = async () => {
    if (!isLoaded || !window.google || !window.google.maps) {
      alert('Google Maps is still loading. Please wait...');
      return;
    }

    if (!origin || !destination) {
      alert('Please enter both origin and destination');
      return;
    }

    setLoading(true);
    const directionsService = new window.google.maps.DirectionsService();
    
    directionsService.route(
      {
        origin: origin,
        destination: destination,
        travelMode: window.google.maps.TravelMode.WALKING,
      },
      (result, status) => {
        setLoading(false);
        if (status === 'OK') {
          setDirections(result);
          
          const route = result.routes[0].legs[0];
          setDistance(route.distance.text);
          setDuration(route.duration.text);
          
          // Call parent callback with route info
          if (onRouteCalculated) {
            onRouteCalculated({
              origin: origin,
              destination: destination,
              distance: route.distance.text,
              estimatedTime: route.duration.text,
              currentLocation: center,
              coordinates: {
                start: { 
                  lat: route.start_location.lat(), 
                  lng: route.start_location.lng() 
                },
                end: { 
                  lat: route.end_location.lat(), 
                  lng: route.end_location.lng() 
                }
              },
              mapLink: `https://www.google.com/maps/dir/${encodeURIComponent(origin)}/${encodeURIComponent(destination)}`
            });
          }
          
          const bounds = new window.google.maps.LatLngBounds();
          route.steps.forEach(step => {
            bounds.extend(step.start_location);
            bounds.extend(step.end_location);
          });
          map.fitBounds(bounds);
        } else {
          console.error(`Error fetching directions: ${status}`);
          alert('Could not calculate route. Please check the addresses.');
        }
      }
    );
  };

  const clearRoute = () => {
    setDirections(null);
    setDistance('');
    setDuration('');
    setOrigin('');
    setDestination('');
    setMarker(null);
    setSelectedPlace(null);
    setCenter(defaultCenter);
    if (originRef.current) originRef.current.value = '';
    if (destinationRef.current) destinationRef.current.value = '';
    
    if (onRouteCalculated) {
      onRouteCalculated(null);
    }
  };

  const handleMapClick = (event) => {
    if (!isLoaded || !window.google || !window.google.maps) {
      return;
    }

    const clickedLocation = {
      lat: event.latLng.lat(),
      lng: event.latLng.lng(),
    };
    
    setMarker(clickedLocation);
    setCenter(clickedLocation);
    
    // Reverse geocode to get address
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: clickedLocation }, (results, status) => {
      if (status === 'OK' && results[0]) {
        const address = results[0].formatted_address;
        setSelectedPlace({
          address: address,
          location: clickedLocation,
          name: 'Selected Location',
        });
        setDestination(address);
        if (destinationRef.current) {
          destinationRef.current.value = address;
        }
      }
    });
  };

  // Show error if maps failed to load
  if (loadError) {
    return (
      <div className="w-full p-6 bg-red-50 border-2 border-red-300 rounded-lg">
        <h3 className="font-bold text-xl text-red-800 mb-2">⚠️ Google Maps Error</h3>
        <p className="text-red-700 mb-2">{loadError.message}</p>
        <p className="text-sm text-red-600 mb-2">
          Please check your API key in the .env file and ensure the following APIs are enabled in Google Cloud Console:
        </p>
        <ul className="text-sm text-red-600 list-disc list-inside space-y-1">
          <li>Maps JavaScript API</li>
          <li>Places API (required for address autocomplete)</li>
          <li>Directions API (required for route calculation)</li>
        </ul>
      </div>
    );
  }

  // Show loading state
  if (!isLoaded) {
    return (
      <div className="w-full">
        <div className="h-96 bg-gray-100 animate-pulse rounded-lg flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-700 font-semibold">Loading Google Maps...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="space-y-4">
          {/* Search Container */}
          <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Origin Input */}
              <div className="space-y-2">
                <label className="flex items-center text-sm font-medium text-gray-700">
                  <Navigation className="w-4 h-4 mr-2" />
                  Starting Point
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 z-10" />
                  {isLoaded && window.google && window.google.maps && window.google.maps.places ? (
                    <Autocomplete
                      onLoad={(autocomplete) => {
                        autocompleteOriginRef.current = autocomplete;
                      }}
                      onPlaceChanged={() => onPlaceChanged('origin')}
                      options={{
                        types: ['address', 'establishment'],
                        componentRestrictions: { country: [] }
                      }}
                    >
                      <input
                        ref={originRef}
                        type="text"
                        placeholder="Enter starting location"
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        value={origin}
                        onChange={(e) => setOrigin(e.target.value)}
                      />
                    </Autocomplete>
                  ) : (
                    <input
                      ref={originRef}
                      type="text"
                      placeholder="Enter starting location"
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      value={origin}
                      onChange={(e) => setOrigin(e.target.value)}
                    />
                  )}
                </div>
              </div>

              {/* Destination Input */}
              <div className="space-y-2">
                <label className="flex items-center text-sm font-medium text-gray-700">
                  <MapPin className="w-4 h-4 mr-2" />
                  Destination
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 z-10" />
                  {isLoaded && window.google && window.google.maps && window.google.maps.places ? (
                    <Autocomplete
                      onLoad={(autocomplete) => {
                        autocompleteDestRef.current = autocomplete;
                      }}
                      onPlaceChanged={() => onPlaceChanged('destination')}
                      options={{
                        types: ['address', 'establishment'],
                        componentRestrictions: { country: [] }
                      }}
                    >
                      <input
                        ref={destinationRef}
                        type="text"
                        placeholder="Enter destination"
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                      />
                    </Autocomplete>
                  ) : (
                    <input
                      ref={destinationRef}
                      type="text"
                      placeholder="Enter destination"
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={calculateRoute}
                disabled={loading}
                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Calculating...
                  </>
                ) : (
                  <>
                    <Map className="w-4 h-4 mr-2" />
                    Get Directions
                  </>
                )}
              </button>
              <button
                onClick={clearRoute}
                className="flex items-center px-4 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition"
              >
                Clear Route
              </button>
            </div>

            {/* Route Info */}
            {(distance || duration) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-blue-50 rounded-lg border border-blue-100">
                <div className="flex items-center">
                  <div className="p-2 bg-white rounded-lg mr-3 border border-blue-200">
                    <Map className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Distance</p>
                    <p className="font-semibold text-gray-900">{distance}</p>
                  </div>
                </div>
                <div className="flex items-center">
                  <div className="p-2 bg-white rounded-lg mr-3 border border-blue-200">
                    <Clock className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Estimated Time</p>
                    <p className="font-semibold text-gray-900">{duration}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Map Container */}
          <div className="relative">
            <GoogleMap
              mapContainerStyle={mapContainerStyle}
              zoom={defaultZoom}
              center={center}
              onLoad={onMapLoad}
              onClick={handleMapClick}
              options={{
                zoomControl: true,
                streetViewControl: true,
                mapTypeControl: true,
                fullscreenControl: true,
                styles: [
                  {
                    featureType: "poi",
                    elementType: "labels",
                    stylers: [{ visibility: "off" }]
                  }
                ]
              }}
            >
              {/* Marker for user's current location */}
              {initialLocation && initialLocation.lat && initialLocation.lng && (
                <Marker 
                  position={initialLocation}
                  icon={{
                    url: 'https://maps.google.com/mapfiles/ms/icons/blue-dot.png',
                    scaledSize: { width: 40, height: 40 }
                  }}
                  title="Your Current Location"
                />
              )}
              
              {/* Marker for selected place */}
              {marker && (
                <Marker 
                  position={marker}
                  icon={{
                    url: 'https://maps.google.com/mapfiles/ms/icons/red-dot.png'
                  }}
                />
              )}
              
              {/* Directions renderer */}
              {directions && (
                <DirectionsRenderer 
                  directions={directions}
                  options={{
                    polylineOptions: {
                      strokeColor: '#3b82f6',
                      strokeWeight: 5,
                      strokeOpacity: 0.8
                    },
                    suppressMarkers: true
                  }}
                />
              )}
              
              {/* InfoWindow for selected place */}
              {selectedPlace && (
                <InfoWindow
                  position={selectedPlace.location}
                  onCloseClick={() => setSelectedPlace(null)}
                >
                  <div className="p-2 max-w-xs">
                    <h3 className="font-bold text-gray-900">{selectedPlace.name}</h3>
                    <p className="text-sm text-gray-600 mt-1">{selectedPlace.address}</p>
                    <button
                      onClick={() => {
                        setDestination(selectedPlace.address);
                        if (destinationRef.current) {
                          destinationRef.current.value = selectedPlace.address;
                        }
                      }}
                      className="mt-2 text-sm text-blue-600 hover:text-blue-800 font-medium"
                    >
                      Set as Destination
                    </button>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
            
            {/* Map Instructions */}
            <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg p-3 shadow-sm max-w-xs">
              <p className="text-sm text-gray-700">
                <span className="font-medium">Tip:</span> Click on map to select a location
              </p>
            </div>
          </div>
        </div>
    </div>
  );
};

export default GoogleMapWithSearch;