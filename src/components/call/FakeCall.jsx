import { useState, useRef } from 'react';
import { FaPhone, FaVolumeUp, FaPhoneSlash, FaMicrophone } from 'react-icons/fa';
import './FakeCall.css';

const FakeCall = () => {
  const [isCalling, setIsCalling] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isAnswered, setIsAnswered] = useState(false);

  const audioRef = useRef(null);
  const durationIntervalRef = useRef(null);


  /* =====================
     STOP RINGTONE
     ===================== */
  const stopRingtone = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  /* =====================
     START FAKE CALL
     ===================== */
  const startFakeCall = () => {
    setIsCalling(true);
    setIsAnswered(false);
    setCallDuration(0);

    // Play ringtone
    audioRef.current = new Audio('/sounds/iphone_marimba_sound.mp3');
    audioRef.current.loop = true;
    audioRef.current.volume = 0.8;
    audioRef.current.play().catch(err => console.log('Audio play failed:', err));

    // Start duration timer
    durationIntervalRef.current = setInterval(() => {
      setCallDuration(prev => prev + 1);
    }, 1000);

    // Auto-end after 60s if not answered/declined
    setTimeout(endCall, 60000);
  };

  /* =====================
     ANSWER CALL
     ===================== */
  const answerCall = () => {
    stopRingtone();
    setIsAnswered(true);
  };

  /* =====================
     END CALL
     ===================== */
  const endCall = () => {
    stopRingtone();

    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    setIsCalling(false);
    setIsAnswered(false);
    setCallDuration(0);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fake-call-container">
      {!isCalling ? (
        <>
          <div className="call-header">
            <div className="header-icon">
              <FaPhone />
            </div>
            <div className="header-text">
              <h3>Fake Call</h3>
              <p>Appear busy instantly</p>
            </div>
          </div>
          <button className="start-call-btn" onClick={startFakeCall}>
            <FaPhone /> Start Call
          </button>
          <p className="call-tip">💡 Use when someone is following you or you feel unsafe</p>
        </>
      ) : (
        <div className="call-screen">
          <div className="caller-info">
            <div className="caller-avatar">{isAnswered ? '📞' : '📳'}</div>
            <div className="caller-details">
              <h3>Mom</h3>
              <span className={`call-status ${isAnswered ? 'connected' : 'ringing'}`}>
                {isAnswered ? 'Connected' : 'Incoming call...'}
              </span>
              <span className="call-timer">{formatTime(callDuration)}</span>
            </div>
          </div>

          {!isAnswered ? (
            <div className="call-actions">
              <button className="decline-btn" onClick={endCall}>
                <FaPhoneSlash />
              </button>
              <button className="answer-btn" onClick={answerCall}>
                <FaPhone />
              </button>
            </div>
          ) : (
            <div className="call-controls">
              <button className="control-btn"><FaMicrophone /></button>
              <button className="control-btn end-btn" onClick={endCall}>
                <FaPhoneSlash />
              </button>
              <button className="control-btn"><FaVolumeUp /></button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FakeCall;
