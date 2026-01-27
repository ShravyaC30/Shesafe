import React, { createContext, useContext } from 'react';
import { useLoadScript } from '@react-google-maps/api';

const API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;

const MapsContext = createContext();

export const MapsProvider = ({ children }) => {
  // Check if API key is configured
  if (!API_KEY || API_KEY.trim() === '') {
    console.error('REACT_APP_GOOGLE_MAPS_API_KEY is not set in .env file');
  }

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: API_KEY || '',
    libraries: ['places']
  });

  return (
    <MapsContext.Provider value={{ isLoaded, loadError }}>
      {children}
    </MapsContext.Provider>
  );
};

export const useMaps = () => {
  const context = useContext(MapsContext);
  if (!context) {
    throw new Error('useMaps must be used within MapsProvider');
  }
  return context;
};