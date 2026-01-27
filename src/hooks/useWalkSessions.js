// src/hooks/useWalkSessions.js
import { useState, useEffect } from 'react';
import { db } from '../config/firebase';
import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  serverTimestamp 
} from 'firebase/firestore';

export const useWalkSessions = (userId) => {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setSessions([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'walkSessions'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessionsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setSessions(sessionsData);
      setLoading(false);
    }, (error) => {
      console.error('Error fetching walk sessions:', error);
      setLoading(false);
    });

    return unsubscribe;
  }, [userId]);

  const addWalkSession = async (sessionData) => {
    try {
      const docRef = await addDoc(collection(db, 'walkSessions'), {
        ...sessionData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: 'active'
      });
      return docRef.id;
    } catch (error) {
      console.error('Error adding walk session:', error);
      throw error;
    }
  };

  const updateWalkSession = async (sessionId, updates) => {
    try {
      const docRef = doc(db, 'walkSessions', sessionId);
      await updateDoc(docRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error('Error updating walk session:', error);
      throw error;
    }
  };

  const endWalkSession = async (sessionId, finalData = {}) => {
    try {
      const docRef = doc(db, 'walkSessions', sessionId);
      await updateDoc(docRef, {
        isActive: false,
        status: 'completed',
        endTime: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        ...finalData
      });
    } catch (error) {
      console.error('Error ending walk session:', error);
      throw error;
    }
  };

  const getActiveSession = () => {
    return sessions.find(session => session.isActive === true);
  };

  return {
    sessions,
    loading,
    addWalkSession,
    updateWalkSession,
    endWalkSession,
    getActiveSession
  };
};