import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { MapPin, Navigation, Loader2, Map, AlertTriangle, Footprints, Crosshair, StopCircle, Shield } from 'lucide-react';
import { Autocomplete } from '@react-google-maps/api';
import { useMaps } from '../../context/MapsContext';
import { GoogleMapView } from './GoogleMapView';
import {
  decodePolyline,
  getPinsNearRoute,
  getAvoidanceWaypoints,
  distanceToSegment,
  getNearestPin,
} from '../../services/directionService';

function parseCoordinates(str) {
  if (!str || typeof str !== 'string') return null;
  const trimmed = str.trim();
  const parts = trimmed.split(/[\s,]+/).map((p) => parseFloat(p.trim()));
  if (parts.length >= 2 && !parts.some(Number.isNaN) && parts[0] >= -90 && parts[0] <= 90 && parts[1] >= -180 && parts[1] <= 180) {
    return { lat: parts[0], lng: parts[1] };
  }
  return null;
}

export const SafetyMap = ({ location, pins, onMapClick, selectedReportLocation }) => {
  const { isLoaded } = useMaps();
  const [startAddress, setStartAddress] = useState('');
  const [endAddress, setEndAddress] = useState('');
  const [startCoords, setStartCoords] = useState(null);
  const [endCoords, setEndCoords] = useState(null);
  const [directionsResult, setDirectionsResult] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [loadingDirections, setLoadingDirections] = useState(false);
  const [routeWarning, setRouteWarning] = useState(null);
  const [isGettingMyLocation, setIsGettingMyLocation] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [pinsOnRoute, setPinsOnRoute] = useState([]);
  const [usedSaferRoute, setUsedSaferRoute] = useState(false);
  const startAutocompleteRef = useRef(null);
  const endAutocompleteRef = useRef(null);
  const hasAutoFilledStart = useRef(false);

  const reverseGeocode = useCallback((coords) => {
    return new Promise((resolve, reject) => {
      if (!isLoaded || !window.google?.maps) {
        reject(new Error('Maps not loaded'));
        return;
      }
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ location: coords }, (results, status) => {
        if (status === 'OK' && results?.[0]) {
          resolve(results[0].formatted_address || 'Current location');
        } else {
          resolve(`${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
        }
      });
    });
  }, [isLoaded]);

  useEffect(() => {
    if (!location || !isLoaded || hasAutoFilledStart.current) return;
    hasAutoFilledStart.current = true;
    setStartCoords({ ...location });
    reverseGeocode(location).then(setStartAddress).catch(() => {
      setStartAddress(`📍 ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`);
    });
  }, [location, isLoaded, reverseGeocode]);

  const geocodeAddress = (address) => {
    return new Promise((resolve, reject) => {
      const geocoder = new window.google.maps.Geocoder();
      geocoder.geocode({ address }, (results, status) => {
        if (status === 'OK' && results?.[0]) {
          const loc = results[0].geometry.location;
          resolve({ lat: loc.lat(), lng: loc.lng() });
        } else {
          reject(new Error('Address not found'));
        }
      });
    });
  };

  const useMyLocationForStart = async () => {
    if (location) {
      setStartCoords({ ...location });
      setIsGettingMyLocation(true);
      try {
        const address = await reverseGeocode(location);
        setStartAddress(address);
      } catch {
        setStartAddress(`📍 ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`);
      }
      setIsGettingMyLocation(false);
      return;
    }
    if (!navigator.geolocation) {
      alert('Location is not supported by your browser.');
      return;
    }
    setIsGettingMyLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords = { lat: position.coords.latitude, lng: position.coords.longitude };
        setStartCoords(coords);
        try {
          if (isLoaded && window.google?.maps) {
            const address = await reverseGeocode(coords);
            setStartAddress(address);
          } else {
            setStartAddress(`📍 ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
          }
        } catch {
          setStartAddress(`📍 ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
        }
        setIsGettingMyLocation(false);
      },
      () => {
        alert('Could not get your location. Please enable location access.');
        setIsGettingMyLocation(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const getSafeDirections = async () => {
    if (!isLoaded || !window.google?.maps) return;
    let origin = startCoords;
    let destination = endCoords;
    if (startAddress.trim() && !origin) {
      try {
        origin = await geocodeAddress(startAddress);
        setStartCoords(origin);
      } catch {
        alert('Could not find start location. Please select from suggestions.');
        return;
      }
    }
    if (endAddress.trim() && !destination) {
      const coordsFromInput = parseCoordinates(endAddress);
      if (coordsFromInput) {
        destination = coordsFromInput;
        setEndCoords(destination);
      } else {
        try {
          destination = await geocodeAddress(endAddress);
          setEndCoords(destination);
        } catch {
          alert('Could not find end location. Please select from suggestions or enter coordinates (e.g. 12.34, 56.78).');
          return;
        }
      }
    }
    if (!origin || !destination) {
      alert('Please enter both start and end locations.');
      return;
    }
    setLoadingDirections(true);
    setRouteWarning(null);
    setRouteInfo(null);
    setDirectionsResult(null);
    try {
      const directionsService = new window.google.maps.DirectionsService();
      const requestDirections = (waypoints) => {
        const request = { origin, destination, travelMode: window.google.maps.TravelMode.WALKING };
        if (waypoints?.length) {
          request.waypoints = waypoints.map((wp) => ({
            location: new window.google.maps.LatLng(wp.lat, wp.lng),
            stopover: true,
          }));
        }
        return new Promise((resolve, reject) => {
          directionsService.route(request, (response, status) => {
            if (status === 'OK') resolve(response);
            else reject(new Error(status));
          });
        });
      };
      const result = await requestDirections(null);
      const route = result.routes[0];
      const leg = route.legs[0];
      const polyline = route.overview_polyline?.points;
      if (!polyline) {
        setDirectionsResult(result);
        setRouteInfo({ distance: leg.distance?.text, duration: leg.duration?.text, startAddress: leg.start_address, endAddress: leg.end_address });
        setPinsOnRoute([]);
        setUsedSaferRoute(false);
        setLoadingDirections(false);
        return;
      }
      const pathPoints = decodePolyline(polyline);
      const pinsNear = getPinsNearRoute(pathPoints, pins || [], 80);
      if (pinsNear.length === 0) {
        setDirectionsResult(result);
        setRouteInfo({ distance: leg.distance?.text, duration: leg.duration?.text, startAddress: leg.start_address, endAddress: leg.end_address });
        setRouteWarning(null);
        setPinsOnRoute([]);
        setUsedSaferRoute(false);
      } else {
        const waypoints = getAvoidanceWaypoints(origin, destination, pinsNear);
        try {
          const altResult = await requestDirections(waypoints);
          const altRoute = altResult.routes[0];
          const altPolyline = altRoute.overview_polyline?.points;
          const altPath = altPolyline ? decodePolyline(altPolyline) : [];
          const altPinsNear = getPinsNearRoute(altPath, pins || [], 80);
          if (altPinsNear.length < pinsNear.length) {
            setDirectionsResult(altResult);
            const legs = altRoute.legs;
            const totalDistance = legs.reduce((acc, l) => acc + (l.distance?.value || 0), 0);
            const totalDuration = legs.reduce((acc, l) => acc + (l.duration?.value || 0), 0);
            const distText = totalDistance >= 1000 ? `${(totalDistance / 1000).toFixed(1)} km` : `${totalDistance} m`;
            const durMins = Math.round(totalDuration / 60);
            const durText = durMins >= 60 ? `${Math.floor(durMins / 60)} hr ${durMins % 60} min` : `${durMins} min`;
            setRouteInfo({ distance: distText, duration: durText, startAddress: legs[0].start_address, endAddress: legs[legs.length - 1].end_address });
            setRouteWarning('Route adjusted to avoid reported unsafe areas where possible.');
            setPinsOnRoute(altPinsNear);
            setUsedSaferRoute(true);
          } else {
            setDirectionsResult(result);
            setRouteInfo({ distance: leg.distance?.text, duration: leg.duration?.text, startAddress: leg.start_address, endAddress: leg.end_address });
            setRouteWarning(`This route passes near ${pinsNear.length} reported area(s). Stay alert or try a different route.`);
            setPinsOnRoute(pinsNear);
            setUsedSaferRoute(false);
          }
        } catch {
          setDirectionsResult(result);
          setRouteInfo({ distance: leg.distance?.text, duration: leg.duration?.text, startAddress: leg.start_address, endAddress: leg.end_address });
          setRouteWarning(`This route passes near ${pinsNear.length} reported area(s). Stay alert.`);
          setPinsOnRoute(pinsNear);
          setUsedSaferRoute(false);
        }
      }
    } catch (err) {
      console.error(err);
      alert('Could not get directions. Please check the addresses and try again.');
    } finally {
      setLoadingDirections(false);
    }
  };

  const clearDirections = () => {
    setDirectionsResult(null);
    setRouteInfo(null);
    setRouteWarning(null);
    setPinsOnRoute([]);
    setUsedSaferRoute(false);
    setIsNavigating(false);
  };

  const startNavigation = () => setIsNavigating(true);
  const stopNavigation = () => setIsNavigating(false);

  const walkingSteps = useMemo(() => {
    if (!directionsResult?.routes?.[0]) return [];
    const steps = [];
    directionsResult.routes[0].legs.forEach((leg) => {
      leg.steps.forEach((step) => {
        const start = step.start_location;
        const end = step.end_location;
        steps.push({
          instruction: step.instructions,
          distance: step.distance?.text || '',
          duration: step.duration?.text || '',
          stepNumber: steps.length + 1,
          start: start ? { lat: start.lat(), lng: start.lng() } : null,
          end: end ? { lat: end.lat(), lng: end.lng() } : null,
        });
      });
    });
    return steps;
  }, [directionsResult]);

  const currentStepIndex = useMemo(() => {
    if (!location || !walkingSteps.length) return 0;
    let minDist = Infinity;
    let best = 0;
    walkingSteps.forEach((step, index) => {
      if (!step.start || !step.end) return;
      const d = distanceToSegment(location, step.start, step.end);
      if (d < minDist) {
        minDist = d;
        best = index;
      }
    });
    return best;
  }, [location, walkingSteps]);

  const approachingWarning = useMemo(() => {
    if (!isNavigating || !location || !pinsOnRoute.length) return null;
    const nearest = getNearestPin(location, pinsOnRoute);
    if (!nearest || nearest.distanceMeters > 200) return null;
    if (nearest.distanceMeters < 30) {
      return { text: 'You are near a reported unsafe area. Stay alert.', severity: 'high' };
    }
    const dist = Math.round(nearest.distanceMeters);
    return { text: `Approaching reported unsafe area in ~${dist} m`, severity: 'medium' };
  }, [isNavigating, location, pinsOnRoute]);

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <MapPin className="w-6 h-6 text-primary-600" />
          <h2 className="text-2xl font-bold text-surface-800">Community Safety Heatmap</h2>
        </div>
        <div className="bg-secondary-500 text-white px-4 py-2 rounded-full font-bold">
          {pins?.length || 0} Reports
        </div>
      </div>

      <div className="mb-6 p-4 bg-surface-50 rounded-xl border border-surface-200">
        <h3 className="font-semibold text-surface-800 mb-3 flex items-center gap-2">
          <Map className="w-5 h-5 text-primary-600" />
          Get safe directions (avoids reported areas)
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 mb-3">
          {isLoaded ? (
            <>
              <div>
                <label className="block text-sm font-medium text-surface-600 mb-1">Start</label>
                <div className="flex gap-2">
                  <Autocomplete
                    onLoad={(ac) => { startAutocompleteRef.current = ac; }}
                    onPlaceChanged={() => {
                      if (startAutocompleteRef.current) {
                        const place = startAutocompleteRef.current.getPlace();
                        if (place?.geometry?.location) {
                          setStartCoords({ lat: place.geometry.location.lat(), lng: place.geometry.location.lng() });
                          setStartAddress(place.formatted_address || place.name || '');
                        }
                      }
                    }}
                    options={{ types: ['establishment', 'geocode'], fields: ['formatted_address', 'name', 'geometry'] }}
                  >
                    <input
                      type="text"
                      className="input flex-1 min-w-0"
                      placeholder="Start location or use my location"
                      value={startAddress}
                      onChange={(e) => setStartAddress(e.target.value)}
                    />
                  </Autocomplete>
                  <button type="button" onClick={useMyLocationForStart} disabled={isGettingMyLocation} className="btn-outline flex-shrink-0 px-3 flex items-center gap-1.5" title="Use my current location">
                    {isGettingMyLocation ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4" />}
                    <span className="hidden sm:inline">My location</span>
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-600 mb-1">End</label>
                <Autocomplete
                  onLoad={(ac) => { endAutocompleteRef.current = ac; }}
                  onPlaceChanged={() => {
                    if (endAutocompleteRef.current) {
                      const place = endAutocompleteRef.current.getPlace();
                      if (place?.geometry?.location) {
                        setEndCoords({ lat: place.geometry.location.lat(), lng: place.geometry.location.lng() });
                        setEndAddress(place.formatted_address || place.name || '');
                      }
                    }
                  }}
                  options={{ types: ['establishment', 'geocode'], fields: ['formatted_address', 'name', 'geometry'] }}
                >
                  <input type="text" className="input w-full" placeholder="Destination (address or lat, lng)" value={endAddress} onChange={(e) => setEndAddress(e.target.value)} />
                </Autocomplete>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-surface-600 mb-1">Start</label>
                <input type="text" className="input w-full" placeholder="Start (map loading…)" disabled />
              </div>
              <div>
                <label className="block text-sm font-medium text-surface-600 mb-1">End</label>
                <input type="text" className="input w-full" placeholder="Destination (map loading…)" disabled />
              </div>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={getSafeDirections} disabled={loadingDirections || !startAddress.trim() || !endAddress.trim()} className="btn-primary inline-flex items-center gap-2">
            {loadingDirections ? <><Loader2 className="w-4 h-4 animate-spin" /> Calculating…</> : <><Navigation className="w-4 h-4" /> Get directions</>}
          </button>
          {directionsResult && !isNavigating && (
            <button type="button" onClick={startNavigation} className="btn-primary inline-flex items-center gap-2 bg-green-600 hover:bg-green-700">
              <Navigation className="w-4 h-4" /> Start Navigation
            </button>
          )}
          {directionsResult && (isNavigating ? (
            <button type="button" onClick={stopNavigation} className="btn-outline inline-flex items-center gap-2 border-red-300 text-red-700 hover:bg-red-50">
              <StopCircle className="w-4 h-4" /> Stop Navigation
            </button>
          ) : (
            <button type="button" onClick={clearDirections} className="btn-outline">Clear route</button>
          ))}
        </div>
        {routeInfo && (
          <div className="mt-3 p-3 bg-primary-50 border border-primary-200 rounded-lg flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-surface-700"><strong>{routeInfo.startAddress}</strong> → <strong>{routeInfo.endAddress}</strong></p>
              <p className="text-sm text-surface-600 mt-1">{routeInfo.distance} · ETA {routeInfo.duration}</p>
            </div>
            {usedSaferRoute && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-green-100 text-green-800 text-xs font-semibold"><Shield className="w-3.5 h-3.5" /> Safer route</span>
            )}
          </div>
        )}
        {routeWarning && (
          <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-amber-800">{routeWarning}</p>
          </div>
        )}
      </div>

      {approachingWarning && (
        <div className={`mb-4 p-4 rounded-xl border-2 flex items-center gap-3 ${approachingWarning.severity === 'high' ? 'bg-red-50 border-red-300 text-red-800' : 'bg-amber-50 border-amber-300 text-amber-800'}`}>
          <AlertTriangle className="w-6 h-6 flex-shrink-0" />
          <p className="font-semibold">{approachingWarning.text}</p>
        </div>
      )}

      {isNavigating && routeInfo && walkingSteps.length > 0 && (
        <div className="mb-4 p-4 bg-primary-600 text-white rounded-xl shadow-lg flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-0">
            <p className="text-primary-100 text-sm">Next</p>
            <p className="font-semibold truncate">{walkingSteps[currentStepIndex]?.instruction?.replace(/<[^>]+>/g, '') || 'Follow the route'}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold">{routeInfo.distance}</p>
            <p className="text-primary-100 text-sm">ETA {routeInfo.duration}</p>
          </div>
          <button type="button" onClick={stopNavigation} className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg font-medium flex items-center gap-2">
            <StopCircle className="w-4 h-4" /> Stop
          </button>
        </div>
      )}

      <div className={directionsResult ? 'lg:flex lg:gap-6 lg:items-stretch' : ''}>
        <div className={directionsResult ? 'lg:flex-1 lg:min-w-0' : ''}>
          <GoogleMapView
            location={location}
            pins={pins}
            onMapClick={onMapClick}
            selectedReportLocation={selectedReportLocation}
            directionsResult={directionsResult}
            showDirectionsOnly={!!directionsResult}
            mapHeight={directionsResult ? 420 : 500}
            isNavigating={isNavigating}
          />
        </div>
        {directionsResult && walkingSteps.length > 0 && (
          <div className="mt-4 lg:mt-0 lg:w-96 lg:flex-shrink-0">
            <div className="bg-surface-50 border border-surface-200 rounded-xl overflow-hidden shadow-sm">
              <div className="bg-primary-600 text-white px-4 py-3 flex items-center gap-2">
                <Footprints className="w-5 h-5" />
                <h3 className="font-semibold">Walking directions</h3>
              </div>
              <div className="max-h-[420px] overflow-y-auto p-3">
                {routeInfo && <div className="mb-3 pb-3 border-b border-surface-200 text-sm text-surface-600">{routeInfo.distance} · ETA {routeInfo.duration}</div>}
                {pinsOnRoute.length > 0 && (
                  <div className="mb-3 pb-3 border-b border-surface-200">
                    <p className="text-xs font-semibold text-surface-600 mb-2 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Reported areas on your route ({pinsOnRoute.length})</p>
                    <ul className="space-y-1.5">
                      {pinsOnRoute.map((pin, i) => (
                        <li key={i} className={`text-xs px-2 py-1 rounded ${pin.severity === 'high' ? 'bg-red-50 text-red-800' : pin.severity === 'medium' ? 'bg-orange-50 text-orange-800' : 'bg-yellow-50 text-yellow-800'}`}>
                          <span className="font-medium">{pin.severity}</span> – {pin.reason?.replace(/_/g, ' ')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <ol className="space-y-3">
                  {walkingSteps.map((step, index) => {
                    const isCurrentStep = index === currentStepIndex;
                    return (
                      <li key={index} className={`flex gap-3 p-2 rounded-lg -mx-1 transition-colors ${isCurrentStep ? 'bg-primary-100 border-l-4 border-primary-600' : ''}`}>
                        <span className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold ${isCurrentStep ? 'bg-primary-600 text-white' : 'bg-primary-100 text-primary-700'}`}>{step.stepNumber}</span>
                        <div className="flex-1 min-w-0">
                          <div className="text-surface-800 text-sm leading-snug" dangerouslySetInnerHTML={{ __html: step.instruction || 'Continue.' }} />
                          <p className="text-xs text-surface-500 mt-0.5">{step.distance}{step.duration ? ` · ${step.duration}` : ''}</p>
                          {isCurrentStep && <p className="text-xs text-primary-600 font-medium mt-1">You are here</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
