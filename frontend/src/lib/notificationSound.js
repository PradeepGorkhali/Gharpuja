let audioContext = null;

function getAudioContext() {
  if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') {
    return null;
  }

  if (!audioContext) {
    audioContext = new window.AudioContext();
  }
  return audioContext;
}

export async function prepareNotificationSound() {
  try {
    const context = getAudioContext();
    if (!context) return false;
    if (context.state === 'suspended') await context.resume();
    return context.state === 'running';
  } catch (error) {
    console.warn('[Notification] Could not enable notification sound:', error);
    return false;
  }
}

export async function playNotificationSound() {
  try {
    const context = getAudioContext();
    if (!context) return false;
    if (context.state === 'suspended') await context.resume();
    if (context.state !== 'running') return false;

    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, now);
    oscillator.frequency.setValueAtTime(1174.66, now + 0.13);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
    gain.gain.setValueAtTime(0.12, now + 0.13);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(now);
    oscillator.stop(now + 0.29);
    return true;
  } catch (error) {
    console.warn('[Notification] Could not play notification sound:', error);
    return false;
  }
}
