import React, { useState, useEffect, useRef } from 'react';
import { GoogleMap, Marker, InfoWindow, DirectionsRenderer } from '@react-google-maps/api';
import { useMaps } from '../../context/MapsContext';

export const GoogleMapView = ({
  location,
  pins,
  onMapClick,
  selectedReportLocation,
  directionsResult = null,
  showDirectionsOnly = false,
  mapHeight = 500,
  isNavigating = false,
}) => {
  const containerStyle = {
    width: '100%',
    height: `${mapHeight}px`,
    borderRadius: '12px',
  };
  const { isLoaded, loadError } = useMaps();
  const [map, setMap] = useState(null);
  const [selectedPin, setSelectedPin] = useState(null);
  const [liveLocation, setLiveLocation] = useState(null); // Local GPS when navigating – ensures blue dot updates on map
  const lastPanRef = useRef(0);
  const center = location || { lat: 34.0522, lng: -118.2437 };

  // When navigating, start a dedicated watchPosition in THIS component so the blue dot on the map updates in real time
  useEffect(() => {
    if (!isNavigating || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setLiveLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
      },
      (err) => console.warn('Navigation GPS:', err),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 5000 }
    );
    return () => {
      navigator.geolocation.clearWatch(watchId);
      setLiveLocation(null);
    };
  }, [isNavigating]);

  // Use live location for the blue dot when navigating, otherwise use prop
  const blueDotPosition = isNavigating && liveLocation ? liveLocation : location;

  useEffect(() => {
    if (map && location && !directionsResult) {
      map.panTo(location);
    }
  }, [location, map, directionsResult]);

  // Fit bounds to include BOTH route AND user location so blue dot is visible (only when not navigating)
  useEffect(() => {
    if (!map || !directionsResult?.routes?.[0] || isNavigating) return;
    const route = directionsResult.routes[0];
    const bounds = new window.google.maps.LatLngBounds();
    route.legs.forEach((leg) => {
      bounds.extend(leg.start_location);
      bounds.extend(leg.end_location);
    });
    if (location) bounds.extend(location);
    map.fitBounds(bounds, { top: 60, right: 60, bottom: 60, left: 60 });
  }, [map, directionsResult, isNavigating, location]);

  // When user starts navigating: center map on them right away
  useEffect(() => {
    if (map && isNavigating && blueDotPosition) {
      map.panTo(blueDotPosition);
      lastPanRef.current = Date.now();
    }
  }, [map, isNavigating]); // Run when navigation starts; blueDotPosition updates then handle below

  // When navigating: follow the blue dot (pan to live position every 2s)
  useEffect(() => {
    if (!map || !isNavigating || !blueDotPosition) return;
    const now = Date.now();
    if (now - lastPanRef.current < 2000) return;
    lastPanRef.current = now;
    map.panTo(blueDotPosition);
  }, [map, isNavigating, blueDotPosition]);

  if (loadError) {
    return (
      <div className="p-6 bg-red-50 text-red-700 rounded-xl border-2 border-red-300">
        <h3 className="font-bold text-xl mb-2">⚠️ Google Maps Error</h3>
        <p className="text-sm">{loadError.message}</p>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-96 bg-gray-100 rounded-xl">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-700 font-semibold text-lg">Loading Google Maps...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {!showDirectionsOnly && (
        <div className="mb-3 bg-blue-50 border-2 border-blue-300 rounded-lg p-4">
          <p className="text-blue-800 font-semibold text-center">
            🗺️ Click anywhere on the map to select where you want to report an unsafe area
          </p>
        </div>
      )}

      <div className="shadow-xl rounded-xl overflow-hidden border-2 border-gray-200 relative">
        <GoogleMap
          mapContainerStyle={containerStyle}
          center={center}
          zoom={directionsResult ? 14 : 15}
          onLoad={(map) => setMap(map)}
          onClick={showDirectionsOnly ? undefined : (e) => {
            const clickedLocation = {
              lat: e.latLng.lat(),
              lng: e.latLng.lng()
            };
            onMapClick(clickedLocation);
          }}
          options={{
            zoomControl: true,
            streetViewControl: false,
            mapTypeControl: true,
            fullscreenControl: true,
          }}
        >
          {/* Directions route */}
          {directionsResult && (
            <DirectionsRenderer
              directions={directionsResult}
              options={{
                suppressMarkers: false,
                polylineOptions: {
                  strokeColor: '#0d9488',
                  strokeWeight: 5,
                  strokeOpacity: 0.9,
                },
              }}
            />
          )}

          {/* Blue dot: uses live GPS when navigating so it moves on the map like Google Maps */}
          {blueDotPosition && (
            <>
              {/* Outer ring */}
              <Marker
                position={blueDotPosition}
                icon={{
                  path: window.google.maps.SymbolPath.CIRCLE,
                  scale: isNavigating ? 32 : 20,
                  fillColor: '#4285F4',
                  fillOpacity: isNavigating ? 0.2 : 0.2,
                  strokeColor: '#4285F4',
                  strokeWeight: 2,
                }}
                zIndex={999}
                optimized={false}
              />
              {/* Inner blue dot - Google Maps blue #4285F4 */}
              <Marker
                position={blueDotPosition}
                title="You are here"
                icon={{
                  path: window.google.maps.SymbolPath.CIRCLE,
                  scale: isNavigating ? 16 : 10,
                  fillColor: '#4285F4',
                  fillOpacity: 1,
                  strokeColor: '#FFFFFF',
                  strokeWeight: isNavigating ? 4 : 3,
                }}
                zIndex={1000}
                optimized={false}
              />
            </>
          )}

          {/* Selected Location for Report - Green Pulsing */}
          {selectedReportLocation && (
            <>
              <Marker
                position={selectedReportLocation}
                icon={{
                  path: window.google.maps.SymbolPath.CIRCLE,
                  scale: 25,
                  fillColor: '#10B981',
                  fillOpacity: 0.3,
                  strokeColor: '#10B981',
                  strokeWeight: 2,
                }}
                animation={window.google.maps.Animation.BOUNCE}
              />
              <Marker
                position={selectedReportLocation}
                title="Report location (click below to submit)"
                icon={{
                  path: window.google.maps.SymbolPath.CIRCLE,
                  scale: 12,
                  fillColor: '#10B981',
                  fillOpacity: 1,
                  strokeColor: '#FFFFFF',
                  strokeWeight: 3,
                }}
                animation={window.google.maps.Animation.BOUNCE}
              />
            </>
          )}

          {/* Reported Unsafe Areas - always show pins */}
          {pins && pins.length > 0 && pins.map((pin, index) => {
            if (!pin.lat || !pin.lng) return null;

            const position = { 
              lat: Number(pin.lat), 
              lng: Number(pin.lng) 
            };

            return (
              <Marker
                key={pin.id}
                position={position}
                onClick={() => setSelectedPin(pin)}
                label={{
                  text: `${index + 1}`,
                  color: 'white',
                  fontSize: '12px',
                  fontWeight: 'bold'
                }}
                icon={{
                  path: window.google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
                  scale: 7,
                  fillColor: 
                    pin.severity === 'high' ? '#DC2626' :
                    pin.severity === 'medium' ? '#F97316' :
                    '#EAB308',
                  fillOpacity: 1,
                  strokeColor: '#FFFFFF',
                  strokeWeight: 2,
                  rotation: 180
                }}
                title={`${pin.severity} risk - ${pin.reason}`}
              />
            );
          })}

          {/* Info Window */}
          {selectedPin && (
            <InfoWindow
              position={{ lat: Number(selectedPin.lat), lng: Number(selectedPin.lng) }}
              onCloseClick={() => setSelectedPin(null)}
            >
              <div className="p-3 max-w-xs">
                <h3 className={`font-bold text-lg mb-2 ${
                  selectedPin.severity === 'high' ? 'text-red-600' :
                  selectedPin.severity === 'medium' ? 'text-orange-600' :
                  'text-yellow-600'
                }`}>
                  {selectedPin.severity?.toUpperCase()} Risk
                </h3>
                <p className="text-sm mb-1"><strong>Reason:</strong> {selectedPin.reason?.replace(/_/g, ' ')}</p>
                {selectedPin.note && <p className="text-sm mb-1"><strong>Note:</strong> {selectedPin.note}</p>}
                <p className="text-xs text-gray-500 mt-2">{new Date(selectedPin.timestamp).toLocaleString()}</p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
        {/* Center on my location - like Google Maps when navigating */}
        {directionsResult && blueDotPosition && (
          <button
            type="button"
            onClick={() => map?.panTo(blueDotPosition)}
            className="absolute bottom-4 right-4 w-11 h-11 rounded-full bg-white shadow-lg border-2 border-surface-200 flex items-center justify-center text-primary-600 hover:bg-primary-50 hover:border-primary-400 focus:outline-none focus:ring-2 focus:ring-primary-500 z-10"
            title="Center on my location"
            aria-label="Center on my location"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          </button>
        )}
      </div>

      {/* Legend */}
      <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-2">
        <div className="flex items-center gap-2 bg-blue-50 px-2 py-2 rounded border border-blue-200">
          <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
          <span className="text-xs font-medium">You</span>
        </div>
        <div className="flex items-center gap-2 bg-green-50 px-2 py-2 rounded border border-green-200">
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          <span className="text-xs font-medium">Selected</span>
        </div>
        <div className="flex items-center gap-2 bg-red-50 px-2 py-2 rounded border border-red-200">
          <div className="w-3 h-3 bg-red-600"></div>
          <span className="text-xs">High ({pins?.filter(p => p.severity === 'high').length || 0})</span>
        </div>
        <div className="flex items-center gap-2 bg-orange-50 px-2 py-2 rounded border border-orange-200">
          <div className="w-3 h-3 bg-orange-500"></div>
          <span className="text-xs">Med ({pins?.filter(p => p.severity === 'medium').length || 0})</span>
        </div>
        <div className="flex items-center gap-2 bg-yellow-50 px-2 py-2 rounded border border-yellow-200">
          <div className="w-3 h-3 bg-yellow-500"></div>
          <span className="text-xs">Low ({pins?.filter(p => p.severity === 'low').length || 0})</span>
        </div>
      </div>
    </div>
  );
};