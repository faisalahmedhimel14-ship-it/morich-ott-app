import { useEffect } from 'react';
import { playIntroSound } from '../lib/sound';
/**
 * The Morich OTT window logo, alive: the green shutters swing open, the red sun rises,
 * and the play button pops in. Used on the splash screen and in onboarding.
 */
export function AnimatedLogo({ size = 160, play = true }: { size?: number; play?: boolean }) {
  return (
    <img src="/morich-chili.png" width={size} height={size} alt="Morich OTT" className="rounded-2xl object-contain bg-transparent" />
  );
}

export function Splash({ leaving }: { leaving?: boolean }) {
  useEffect(() => {
    playIntroSound(); // works in the Android/TV apps; browsers play it on the first tap instead
  }, []);
  return (
    <div className={`fixed inset-0 z-[100] grid place-items-center bg-ink-950 transition-opacity duration-500 ${leaving ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
      <div className="flex flex-col items-center gap-6">
        <AnimatedLogo size={176} />
        <div className="jl-word text-center">
          
          <div className="mt-2 text-xs font-semibold tracking-[.5em] text-amber-400">SPICE UP YOUR SCREEN</div>
        </div>
      </div>
    </div>
  );
}
