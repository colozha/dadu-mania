import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/**
 * Getar perangkat. Di aplikasi Android memakai plugin Haptics (efek haptic
 * sistem yang lebih halus); di browser jatuh ke Vibration API.
 */
const native = Capacitor.isNativePlatform();
const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;

let enabled = true;
export const setHaptics = (on: boolean) => (enabled = on);

function buzz(style: ImpactStyle, ms: number) {
  if (!enabled) return;
  if (native) void Haptics.impact({ style }).catch(() => {});
  else if (canVibrate) navigator.vibrate(ms);
}

let lastImpact = 0;

export function impactHaptic(speed: number) {
  if (speed < 4) return;
  const now = performance.now();
  if (now - lastImpact < 90) return;
  lastImpact = now;
  buzz(speed > 10 ? ImpactStyle.Medium : ImpactStyle.Light, speed > 10 ? 18 : 10);
}

export const throwHaptic = () => buzz(ImpactStyle.Medium, 15);
export const resultHaptic = () => buzz(ImpactStyle.Heavy, 30);
