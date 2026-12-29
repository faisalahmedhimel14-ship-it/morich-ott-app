import { useEffect, useState } from 'react';
export function AppDownloadCard() {
  const [apk, setApk] = useState<{ available?: boolean; size_mb?: number; url?: string } | null>(null);
  const inApp = typeof navigator !== 'undefined' && /MorichOTT-(Mobile|TV)/i.test(navigator.userAgent);
  useEffect(() => {
    if (!inApp) fetch('/api/app-apk').then((r) => r.json()).then((d) => { if (d?.available) setApk(d); }).catch(() => {});
  }, [inApp]);
  if (inApp || !apk?.url) return null;
  return (
    <div className="mx-3 md:mx-10 mt-8 mb-2 rounded-2xl bg-[#141414] border border-white/10 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <img src="/morich-chili.png" alt="Morich OTT" className="h-11 w-11 rounded-xl bg-black/60 p-1.5 object-contain border border-white/10 shrink-0" />
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm md:text-base font-bold text-white">Download Morich OTT App</h3>
            <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/80">Mobile &amp; Smart TV</span>
          </div>
          <p className="text-xs text-white/60 mt-0.5">Live TV, Movies, Series &amp; TV Remote ({apk.size_mb || '3.3'} MB Universal APK)</p>
        </div>
      </div>
      <a href={apk.url} download="Morich-OTT.apk" className="shrink-0 rounded-xl bg-[#e50914] hover:bg-[#f6121d] px-4 py-2.5 text-xs md:text-sm font-bold text-white">Download APK</a>
    </div>
  );
}
