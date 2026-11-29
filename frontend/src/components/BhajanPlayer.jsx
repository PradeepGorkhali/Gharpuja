import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Music2 } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

const AUDIO_TRACKS = Object.entries(
  import.meta.glob('../assets/audio/*', {
    eager: true,
    import: 'default',
    query: '?url',
  })
)
  .filter(([path]) => /\.(mp3|m4a|ogg|wav|aac)$/i.test(path))
  .map(([, url]) => url);

function chooseRandomTrack() {
  if (AUDIO_TRACKS.length === 0) return null;
  return AUDIO_TRACKS[Math.floor(Math.random() * AUDIO_TRACKS.length)];
}

export function BhajanPlayer({ controlTarget, compact = false }) {
  const { t } = useI18n();
  const audioRef = useRef(null);
  const [trackUrl] = useState(chooseRandomTrack);
  const [playing, setPlaying] = useState(false);
  const [audioUnavailable, setAudioUnavailable] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    let active = true;
    audio.volume = 0.12;
    audio.play().catch((error) => {
      if (error?.name !== 'NotAllowedError') {
        console.error('Could not autoplay the selected bhajan:', error);
        if (active) setAudioUnavailable(true);
      }
    });

    return () => {
      active = false;
      audio.pause();
      audio.currentTime = 0;
    };
  }, [trackUrl]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio || audioUnavailable) return;
    if (playing) {
      audio.pause();
      return;
    }

    audio.play().catch((error) => {
      if (error?.name !== 'NotAllowedError') {
        console.error('Could not play the selected bhajan:', error);
        setAudioUnavailable(true);
      }
    });
  };

  const buttonLabel = audioUnavailable
    ? t.bhajanUnavailable
    : !trackUrl
      ? t.bhajanNoTracks
      : playing
        ? t.pauseBhajan
        : t.playBhajan;
  const playPauseButton = controlTarget
    ? createPortal(
        <button
          type="button"
          onClick={togglePlayback}
          disabled={!trackUrl || audioUnavailable}
          aria-pressed={playing}
          aria-label={buttonLabel}
          title={buttonLabel}
          className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-500 bg-[#FFF8EB] px-3 py-2 text-xs font-semibold text-red-950 shadow-sm transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-70 ${
            compact ? 'min-w-[38px] justify-center px-2 sm:px-3' : ''
          }`}
        >
          <Music2 className="h-4 w-4 text-red-800" aria-hidden="true" />
          <span className={compact ? 'hidden sm:inline' : ''}>{buttonLabel}</span>
        </button>,
        controlTarget
      )
    : null;

  return (
    <>
      {trackUrl && (
        <audio
          ref={audioRef}
          src={trackUrl}
          autoPlay
          loop
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={(event) => {
            console.error(
              'Could not load the selected bhajan audio:',
              event.currentTarget.error?.code
            );
            setAudioUnavailable(true);
          }}
        />
      )}
      {playPauseButton}
    </>
  );
}
