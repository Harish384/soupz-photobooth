// Little countdown beeps made with the Web Audio API (no sound files needed).
// Browsers only allow sound after the person taps something, so unlockAudio() runs on a tap.

let audio: AudioContext | null = null;

export function unlockAudio() {
  if (audio) return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audio = new AC();
  } catch {
    audio = null;
  }
}

export function beep(freq: number, secs = 0.09) {
  if (!audio) return;
  const osc = audio.createOscillator();            // makes a tone
  const vol = audio.createGain();                  // controls the volume
  osc.frequency.value = freq;                      // pitch in Hz
  vol.gain.setValueAtTime(0.08, audio.currentTime);
  vol.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + secs); // quick fade out
  osc.connect(vol).connect(audio.destination);     // tone → volume → speakers
  osc.start();
  osc.stop(audio.currentTime + secs);
}
