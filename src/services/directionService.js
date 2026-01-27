// src/services/directionsService.js
export const getRouteDetails = async (origin, destination) => {
    try {
      const originStr = `${origin.lat},${origin.lng}`;
      const destinationStr = `${destination.lat},${destination.lng}`;
      const apiKey = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;
      
      if (!apiKey) {
        throw new Error('Google Maps API key is missing');
      }
      
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/directions/json?origin=${originStr}&destination=${destinationStr}&mode=walking&key=${apiKey}`
      );
      
      const data = await response.json();
      
      if (data.status === 'OK' && data.routes[0]) {
        const route = data.routes[0];
        const leg = route.legs[0];
        
        return {
          success: true,
          distance: leg.distance, // { text: "1.2 km", value: 1200 }
          duration: leg.duration, // { text: "15 mins", value: 900 }
          polyline: route.overview_polyline.points,
          startAddress: leg.start_address,
          endAddress: leg.end_address,
          steps: leg.steps
        };
      } else {
        return {
          success: false,
          error: data.error_message || 'Could not calculate route'
        };
      }
    } catch (error) {
      console.error('Directions API error:', error);
      return {
        success: false,
        error: error.message || 'Network error'
      };
    }
  };