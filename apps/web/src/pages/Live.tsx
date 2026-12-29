import type { Channel } from '@janala/core';
import { Maximize2, Minimize2, Radio, VolumeX } from 'lucide-react';
import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Chip, Empty, F, Zone } from '../components/ui';
import { Video } from '../components/Video';
import { freshChannelUrl } from '../lib/engine';
import { t, useLang } from '../lib/i18n';
import { backGuard, immersive } from '../lib/native';
import { isAndroid, isTV } from '../lib/platform';
import { useStore } from '../lib/store';
import { getLists, toggleList } from '../lib/userLists';

function ChannelLogo({ c }: { c: Channel }) {
  const [bad, setBad] = useState(false);
  if (!c.logo || c.logo === 'none' || bad)
    return <span className="px-2 text-center text-sm font-black leading-tight text-black/70">{c.name.replace(/\b(HD|TV)\b/g, '').trim().slice(0, 14)}</span>;
  const src = /^https?:\/\//i.test(c.logo) && !c.logo.startsWith(location.origin) ? "/stream?u=" + encodeURIComponent(c.logo) : c.logo;
  return <img src={src} alt="" loading="lazy" onError={() => setBad(true)} className="max-h-[80%] max-w-[85%] object-contain" />;
}

/** "Jamuna TV HD", "JAMUNA TV" … → one key (Bangla letters kept, so Bangla-named channels don't all collapse into one) */
const keyOf = (c: Channel) => c.name.toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/\b(fhd|uhd|hd|sd|4k|1080p|720p|480p|bd|live|tv)\b/g, '').replace(/[^a-z0-9\u0980-\u09ff]/g, '') || `${c.serverId}|${c.id}`;

export function Live() {
  useLang();
  useEffect(() => { import('hls.js').catch(() => {}); }, []);
  const nav = useNavigate();
  const all = useStore((s) => s.channels);
  const servers = useStore((s) => s.servers);
  // opens where you left off: same category, same channel
  const [cat, setCatRaw] = useState(() => {
    try {
      return localStorage.getItem('janala:live-cat') || 'all';
    } catch {
      return 'all';
    }
  });
  const setCat = (c: string) => {
    setCatRaw(c);
    try {
      localStorage.setItem('janala:live-cat', c);
    } catch {
      /* no storage */
    }
  };
  const [cur, setCur] = useState<Channel | null>(null);
  // n changes on every attempt, so a retry with the same URL still restarts the player
  const [play, setPlay] = useState<{ src: string; n: number } | null>(null);
  const [down, setDown] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showCtrl, setShowCtrl] = useState(false);
  const [livePaused, setLivePaused] = useState(false);
  const [liveMenu, setLiveMenu] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => { fetch('/api/live-notice?t=' + Date.now()).then(r => r.json()).then(d => { if (d?.enabled && d?.text) setNotice(d.text); }).catch(() => {}); }, []);
  const ctrlT = useRef<number>();
  const pokeCtrl = () => { setShowCtrl(true); clearTimeout(ctrlT.current); ctrlT.current = window.setTimeout(() => setShowCtrl(false), 3000); };
  /** big channel name after a change, for a few seconds */
  const [banner, setBanner] = useState(false);
  const bannerTimer = useRef<number>();
  /** which copy of the channel is playing (alt = index among its servers) and whether we already asked for a fresh session */
  const attempt = useRef({ key: '', alt: 0, again: false, n: 0 });
  const box = useRef<HTMLDivElement>(null);

  // Full screen (phone): fills the screen and hides the status/navigation bars. Turning the phone
  // sideways enters it, upright leaves it (like YouTube); the icon on the video or Back also leaves.
  // Desktop browsers use the real Fullscreen API.
  const [full, setFull] = useState(false);
  const fullRef = useRef(false);
  const enterFull = (rotate: boolean) => {
    if (!isAndroid()) {
      box.current?.requestFullscreen?.().then(() => (screen.orientation as any)?.lock?.('landscape').catch(() => {})).catch(() => {});
      return;
    }
    if (fullRef.current) return;
    fullRef.current = true;
    setFull(true);
    immersive(true, rotate);
  };
  const exitFull = () => {
    if (!isAndroid()) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); try { (screen.orientation as any)?.unlock?.(); } catch {}
      return;
    }
    if (!fullRef.current) return;
    fullRef.current = false;
    setFull(false);
    immersive(false);
  };
  useEffect(() => {
    if (isTV() || !isAndroid()) return;
    const mq = matchMedia('(orientation: landscape)');
    const onTurn = () => (mq.matches ? enterFull(false) : exitFull());
    mq.addEventListener('change', onTurn);
    backGuard.fn = () => {
      if (!fullRef.current) return false;
      exitFull();
      return true;
    };
    return () => {
      mq.removeEventListener('change', onTurn);
      backGuard.fn = null;
      if (fullRef.current) immersive(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const video = useRef<HTMLVideoElement | null>(null);

  // Only servers that are switched on AND answer on this network. Channels saved from a server that
  // works somewhere else (office ISP, another area) are listed but can never play here.
  const rank = useMemo(() => {
    const m = new Map<string, number>();
    servers
      .filter((s) => s.enabled !== false && s.reachable !== false)
      .sort((a, b) => (a.latencyMs ?? 9e9) - (b.latencyMs ?? 9e9))
      .forEach((s, i) => m.set(s.id, i));
    return m;
  }, [servers]);

  // same channel on several servers → shown once; the fastest server plays, the others are fallbacks
  const groups = useMemo(() => {
    const g = new Map<string, Channel[]>();
    for (const c of all) {
      if (!rank.has(c.serverId)) continue;
      const k = keyOf(c);
      const list = g.get(k);
      if (list) list.push(c);
      else g.set(k, [c]);
    }
    for (const list of g.values()) list.sort((a, b) => rank.get(a.serverId)! - rank.get(b.serverId)!);
    return g;
  }, [all, rank]);
  const channels = useMemo(() => [...groups.values()].map((l) => l[0]).sort((a: any, b: any) => (a.order ?? 999999) - (b.order ?? 999999)), [groups]);
  const [favCh, setFavCh] = useState<string[]>(() => getLists().favChannels);
  const [chBk,setChBk]=useState<Record<string,string>>({});
  useEffect(()=>{fetch('/api/user/channel-backups').then(r=>r.json()).then(d=>setChBk(d.backups||{})).catch(()=>{});},[]);
  const [chQ, setChQ] = useState('');
  const [micOn, setMicOn] = useState(false);
  const startMic = () => { const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition; if (!SR) return; const r = new SR(); r.lang = 'bn-BD'; setMicOn(true); r.onresult = (e: any) => setChQ(e.results?.[0]?.[0]?.transcript || ''); r.onend = () => setMicOn(false); r.onerror = () => setMicOn(false); r.start(); };
  const cats = useMemo(() => ['all', 'fav', ...new Set(channels.map((c) => c.category).filter(Boolean) as string[])], [channels]);
  const catCnt = (k: string) => k === 'all' ? channels.length : k === 'fav' ? channels.filter((c) => favCh.includes(keyOf(c))).length : channels.filter((c) => c.category === k).length;
  const list = useMemo(() => { const q = chQ.trim().toLowerCase(); return channels.filter((c) => (cat === 'all' || (cat === 'fav' ? favCh.includes(keyOf(c)) : c.category === cat)) && (!q || c.name.toLowerCase().includes(q))); }, [channels, cat, favCh, chQ]);

  const tune = async (c: Channel, alt = 0, again = false) => {
    const key = keyOf(c);
    const pick = groups.get(key)?.[alt] ?? c;
    (window as any).__morichNowPlaying = pick?.name || '';
    const n = attempt.current.n + 1;
    attempt.current = { key, alt, again, n };
    setDown(false);
    setMuted(false);
    setCur(pick);
    setBanner(true);
    clearTimeout(bannerTimer.current);
    bannerTimer.current = window.setTimeout(() => setBanner(false), 4000);
    try {
      localStorage.setItem('janala:live-last', keyOf(pick));
    } catch {
      /* no storage */
    }
    // session tokens on LiveTV panels last minutes → always ask the panel right before playing
    const src = await freshChannelUrl(pick);
    if (attempt.current.n !== n) return;
    setPlay({ src, n });
  };

  // a stream that fails: once more with a fresh session, then the same channel on the next server, then "off air"
  const onStreamError = () => {
    const a = attempt.current;
    if (!cur || keyOf(cur) !== a.key) return;
    if (!a.again) { setTimeout(() => { if (attempt.current.n === a.n) tune(cur, a.alt, true); }, 1200); return; }
    if ((groups.get(a.key)?.length ?? 0) > a.alt + 1) return void tune(cur, a.alt + 1);
    const bk=chBk[(cur.name||'').toLowerCase()];
    if(bk&&(!play||!play.src.includes(bk))){setPlay({src:bk,n:++attempt.current.n});return;}
    setDown(true);
  };
  const stepCh=(d:number)=>{if(!cur||!list.length)return;const i=list.findIndex(c=>keyOf(c)===keyOf(cur));tune(list[(i+d+list.length)%list.length]);};

  useEffect(() => {
    if (cur || !list[0]) return;
    let last: string | null = null;
    try {
      last = localStorage.getItem('janala:live-last');
    } catch {
      /* no storage */
    }
    tune(list.find((c) => keyOf(c) === last) ?? list[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.length]);

  // remote CH+/CH- keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!cur || !list.length) return;
      const i = list.findIndex((c) => keyOf(c) === keyOf(cur));
      if (e.keyCode === 427 || e.key === 'ChannelUp' || e.key === 'PageUp') tune(list[(i + 1) % list.length]);
      else if (e.keyCode === 428 || e.key === 'ChannelDown' || e.key === 'PageDown') tune(list[(i - 1 + list.length) % list.length]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ── TV: full-screen picture, channels on top over a see-through bar ──────────────────────
  const tv = isTV();
  const [ui, setUi] = useState(true);
  const uiRef = useRef(true);
  uiRef.current = ui;
  const hideTimer = useRef<number>();
  const showUi = () => {
    setUi(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setUi(false), 6000);
  };
  useEffect(() => {
    if (!tv) return;
    showUi();
    // the remote: bar hidden → ← → change channel at once, ↑ ↓ OK show the bar; bar shown → move around it;
    // RETURN with the bar shown just hides it (a second RETURN leaves Live TV)
    const onKey = (e: KeyboardEvent) => {
      const back = e.keyCode === 10009 || e.keyCode === 461 || e.key === 'Escape' || e.key === 'Backspace';
      const left = e.key === 'ArrowLeft' || e.keyCode === 37;
      const right = e.key === 'ArrowRight' || e.keyCode === 39;
      if (!uiRef.current) {
        if (back) return; // let the app go back
        e.preventDefault();
        e.stopPropagation();
        if (left || right) {
          const l = listRef.current;
          const c = curRef.current;
          if (!l.length || !c) return;
          const i = l.findIndex((x) => keyOf(x) === keyOf(c));
          tuneRef.current(l[(i + (right ? 1 : -1) + l.length) % l.length]);
        }
        showUi();
        return;
      }
      if (back) {
        e.preventDefault();
        e.stopPropagation();
        clearTimeout(hideTimer.current);
        setUi(false);
        return;
      }
      showUi();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      clearTimeout(hideTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tv]);
  const tuneRef = useRef(tune);
  tuneRef.current = tune;
  const listRef = useRef(list);
  listRef.current = list;
  const curRef = useRef(cur);
  curRef.current = cur;
  // when the bar appears, the remote starts on the channel that is playing
  useEffect(() => {
    if (tv && ui && cur) setTimeout(() => setFocus('CH:' + keyOf(cur)), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui]);

  if (!channels.length) return <Empty icon={<Radio className="h-8 w-8" />} title={t('emptyTitle')} sub={t('emptySub')} action={<Button autoFocus onPress={() => nav('/servers')}>{t('addServer')}</Button>} />;

  if (tv)
    return (
      <div className="fixed inset-0 z-50 bg-black">
        {play && !down && (
          <Video key={play.n} ref={video} src={play.src} hls className="h-full w-full object-contain" onError={onStreamError} onMuted={() => {}} onPlaying={() => setMuted(false)} />
        )}
        {down && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-xl text-white/70">
            <div>
              <Radio className="mx-auto mb-3 h-12 w-12 opacity-60" />
              {t('offAir')}
            </div>
          </div>
        )}
        {!ui && banner && cur && (
          <div key={keyOf(cur)} className="absolute left-10 top-8 flex items-center gap-4 rounded-2xl bg-black/70 px-5 py-3">
            <div className="flex h-14 w-24 items-center justify-center overflow-hidden rounded-xl bg-white">
              <ChannelLogo c={cur} />
            </div>
            <span className="text-2xl font-bold">{cur.name}</span>
          </div>
        )}
        <Zone trap className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-10 pb-8 pt-20 ${ui ? '' : 'hidden'}`}>
          {cur && (
            <div className="mb-4 flex items-center gap-3 text-lg font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-brand" /> LIVE · {cur.name}
            </div>
          )}
          <Zone className="no-scrollbar flex gap-2 overflow-x-auto py-1">
            {cats.map((c) => (
              <Chip key={c} active={c === cat} big onPress={() => setCat(c)}>
                {c === 'all' ? t('allChannels') : c}
              </Chip>
            ))}
          </Zone>
          <Zone className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto py-2">
            {list.map((c) => (
              <F
                key={c.serverId + c.id}
                focusKey={'CH:' + keyOf(c)}
                onPress={() => (tune(c), showUi())}
                className={`flex w-32 shrink-0 flex-col items-center gap-1 rounded-xl p-1.5 ${cur && keyOf(cur) === keyOf(c) ? 'bg-brand/80' : 'bg-black/40'} [&.is-focused]:bg-white [&.is-focused]:text-black`}
              >
                <div className="flex h-11 w-full items-center justify-center overflow-hidden rounded-lg bg-white">
                  <ChannelLogo c={c} />
                </div>
                <span className="w-full truncate text-center text-sm font-bold">{c.name}</span>
              </F>
            ))}
          </Zone>
          <p className="mt-3 text-sm text-white/50">← → {t('liveHintTv')}</p>
        </Zone>
        {muted && !down && (
          <Button
            variant="glass"
            icon={<VolumeX className="h-5 w-5" />}
            onPress={() => {
              if (video.current) video.current.muted = false;
              setMuted(false);
            }}
            className="absolute right-10 top-8"
          >
            {t('tapSound')}
          </Button>
        )}
      </div>
    );

  return (
    <div className="w-full max-w-full overflow-x-clip px-3 pb-24 pt-3 md:px-12 md:pb-10 md:pt-4">
            {!full && (
        <div id="morichLiveHeaderLogo" className="mb-3 flex items-center justify-between">
          <img src="/morich-chili.png" alt="Morich OTT" className="h-11 w-auto object-contain md:h-14" />
        </div>
      )}
      {!full && notice && (
        <div className="mb-3 flex items-center gap-2 overflow-hidden rounded-xl border border-white/10 bg-white/10 px-3 py-2 backdrop-blur-md">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="morich-ticker text-sm font-semibold text-white">{notice}</div>
          </div>
        </div>
      )}
      <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_410px] lg:items-start">
        <div className="sticky top-0 z-30 -mx-3 bg-ink-950 px-3 pb-2 pt-1 md:-mx-12 md:px-12 lg:static lg:mx-0 lg:bg-transparent lg:p-0">
        <div
          ref={box}
          className={full ? 'fixed inset-0 z-[80] bg-black' : 'relative aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-2xl ring-1 ring-white/10'}
        >
          {play && !down && (
            <Video key={play.n} ref={video} src={play.src} hls className="h-full w-full object-contain" onError={onStreamError} onMuted={() => {}} onPlaying={() => setMuted(false)} />
          )}
          {down && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-white/70">
              <div>
                <Radio className="mx-auto mb-3 h-10 w-10 opacity-60" />
                {t('offAir')}
                {cur && <div className="mt-3"><button type="button" onClick={() => tune(cur, 0, true)} className="rounded-lg bg-rose-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-rose-700">Retry</button></div>}
              </div>
            </div>
          )}
          {muted && !down && (
            <Button
              variant="glass"
              icon={<VolumeX className="h-5 w-5" />}
              onPress={() => {
                if (video.current) video.current.muted = false;
                setMuted(false);
              }}
              className="absolute bottom-3 left-3"
            >
              {t('tapSound')}
            </Button>
          )}
          <div
            onClick={(e) => {
              const v = e.currentTarget.parentElement?.querySelector('video');
              if (!v) return;
              if (v.muted) { v.muted = false; v.volume = 1; } if (v.paused) v.play().catch(()=>{}); if (showCtrl) { setShowCtrl(false); clearTimeout(ctrlT.current); } else pokeCtrl();
            }}
            className="absolute inset-0 z-10 cursor-pointer"
            title="Click to Play / Pause"
          />
          {!full&&<button type="button" onClick={e=>{e.stopPropagation();stepCh(-1);}} className="absolute left-3 top-1/2 z-20 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/55 text-2xl text-white hover:bg-black/80">&#8249;</button>}
          {!full&&<button type="button" onClick={e=>{e.stopPropagation();stepCh(1);}} className="absolute right-3 top-1/2 z-20 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-black/55 text-2xl text-white hover:bg-black/80">&#8250;</button>}
          <div className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center transition-opacity duration-300 ${showCtrl || livePaused ? "opacity-100" : "opacity-0"}`}>
            <button type="button" onClick={(e) => {
              e.stopPropagation();
              const v = video.current || document.querySelector('video');
              if (!v) return;
              if (v.paused) { v.muted = false; v.play().catch(()=>{}); setLivePaused(false); }
              else { v.pause(); setLivePaused(true); }
              pokeCtrl();
            }} className="pointer-events-auto grid h-16 w-16 place-items-center rounded-full bg-black/55 text-white backdrop-blur-md transition hover:bg-black/75 active:scale-90">
              {livePaused
                ? <svg viewBox="0 0 24 24" className="h-8 w-8 fill-white translate-x-0.5"><path d="M8 5v14l11-7z"/></svg>
                : <svg viewBox="0 0 24 24" className="h-8 w-8 fill-white"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>}
            </button>
          </div>
          <div onClick={(e) => e.stopPropagation()} onPointerDown={pokeCtrl} className={`absolute inset-x-0 bottom-0 z-20 flex items-center justify-end gap-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-4 pb-3 pt-8 transition-opacity duration-300 ${showCtrl ? "opacity-100" : "opacity-0 pointer-events-none"}`}>
            <div className="flex items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 backdrop-blur-sm">
              <input type="range" min="0" max="1" step="0.05" defaultValue="1" aria-label="Volume" onChange={(e) => {
                const v = video.current || document.querySelector('video');
                if (!v) return;
                const val = parseFloat(e.target.value);
                v.volume = val; v.muted = val === 0;
              }} className="h-1 w-20 cursor-pointer accent-white" />
              <button type="button" title="Mute / Unmute" onClick={() => {
                const v = video.current || document.querySelector('video');
                if (v) v.muted = !v.muted;
              }} className="grid h-6 w-6 place-items-center text-white hover:opacity-80">
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
              </button>
            </div>
            <button type="button" aria-label={full ? 'Exit full screen' : 'Full screen'} onClick={() => { const d = document as any; const isF = !!(d.fullscreenElement || d.webkitFullscreenElement || full); if (isF) { try { (d.exitFullscreen?.() || d.webkitExitFullscreen?.())?.catch?.(() => {}); } catch {} try { (screen.orientation as any)?.unlock?.(); } catch {} setFull(false); } else { enterFull(true); setFull(true); } }} className="grid h-8 w-8 place-items-center text-white hover:opacity-80">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
            </button>
            <div className="relative">
              <button type="button" onClick={() => setLiveMenu((x) => !x)} className="grid h-8 w-8 place-items-center text-white hover:opacity-80">
                <svg viewBox="0 0 24 24" className="h-5 w-5 fill-white"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
              </button>
              {liveMenu && (
                <div className="absolute bottom-10 right-0 flex w-44 flex-col rounded-xl bg-neutral-900/95 p-1.5 text-xs text-white shadow-2xl ring-1 ring-white/15">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white/50">Quality ({video.current?.videoHeight ? video.current.videoHeight + 'p' : 'Auto'})</div>
                  {(() => {
                    const hl = (window as any).__morichHls;
                    const lvls = (hl?.levels || []).map((l: any, idx: number) => ({ idx, label: l.height ? l.height + 'p' : Math.round((l.bitrate || 0) / 1000) + 'k' }));
                    return (
                      <>
                        <button type="button" onClick={() => { if (hl) hl.currentLevel = -1; setLiveMenu(false); }} className={`rounded-lg px-3 py-1.5 text-left hover:bg-white/10 ${!hl || hl.currentLevel === -1 ? 'font-bold text-rose-400' : ''}`}>Auto</button>
                        {lvls.map((q: any) => (
                          <button key={q.idx} type="button" onClick={() => { if (hl) hl.currentLevel = q.idx; setLiveMenu(false); }} className={`rounded-lg px-3 py-1.5 text-left hover:bg-white/10 ${hl?.currentLevel === q.idx ? 'font-bold text-rose-400' : ''}`}>{q.label}</button>
                        ))}
                      </>
                    );
                  })()}
                  <div className="my-1 border-t border-white/10" />
                  <button type="button" onClick={() => { setLiveMenu(false); const v = video.current as any; v?.requestPictureInPicture?.().catch(()=>{}); }} className="rounded-lg px-3 py-1.5 text-left hover:bg-white/10">Picture-in-Picture</button>
                  <button type="button" onClick={() => { setLiveMenu(false); if (cur) tune(cur, 0, true); }} className="rounded-lg px-3 py-1.5 text-left hover:bg-white/10">Reload Stream</button>
                </div>
              )}
            </div>
          </div>
        </div>
        {!full&&cur&&<div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-[#141418] px-3.5 py-2.5"><div className="grid h-11 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1.5"><ChannelLogo c={cur}/></div><div className="min-w-0"><div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-400"><span className="h-2 w-2 rounded-full bg-emerald-400"/>LIVE</div><div className="truncate text-base font-extrabold text-white">{cur.name}</div></div></div>}
        </div>
        <div className="min-w-0 rounded-2xl border border-white/10 bg-[#141418] p-3.5"><div className="mb-2 flex items-center justify-between"><span className="font-bold text-white">Channels</span><span className="rounded-lg bg-rose-600/20 px-2.5 py-0.5 text-xs font-bold text-rose-400">{list.length}</span></div>
          <div className="flex items-center gap-1"><button type="button" onClick={()=>document.getElementById("mCat")?.scrollBy({left:-150,behavior:"smooth"})} className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/10 text-sm font-bold">&#8249;</button><div id="mCat" className="no-scrollbar flex flex-1 gap-1.5 overflow-x-auto py-1">
        {cats.map((c) => (
          <button key={c} type="button" onClick={()=>setCat(c)} className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold ${c===cat?"bg-rose-600 text-white":"bg-white/10 text-white/80"}`}>{c==="all"?"All":c==="fav"?"♥ Fav":c} <span className="text-[10px] opacity-75">{catCnt(c)}</span></button>
        ))}
      </div><button type="button" onClick={()=>document.getElementById("mCat")?.scrollBy({left:150,behavior:"smooth"})} className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white/10 text-sm font-bold">&#8250;</button></div>
      <div className="mt-2.5 flex items-center gap-2">
        <input value={chQ} onChange={(e) => setChQ(e.target.value)} placeholder="Search channels (English / Bangla)..." className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-white placeholder-white/40 outline-none focus:border-rose-500" />
        <button type="button" onClick={startMic} title="Voice Search" className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 ${micOn ? 'bg-red-600 text-white' : 'bg-white/5 text-white/80 hover:bg-white/15'}`}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg></button>
      </div>
      <Zone className="no-scrollbar mt-2.5 grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-5 lg:max-h-[70vh] lg:overflow-y-auto">
        {list.map((c) => (
          <F
            key={c.serverId + c.id}
            onPress={() => tune(c)}
            className={`group flex flex-col items-center gap-1 rounded-lg p-1 transition-transform duration-200 hover:-translate-y-1 ${cur && keyOf(cur) === keyOf(c) ? 'bg-white/15 ring-2 ring-rose-500' : 'bg-white/5 hover:bg-white/10'} [&.is-focused]:scale-105 [&.is-focused]:bg-white [&.is-focused]:text-black`}
          >
            <div className="relative grid aspect-square w-full place-items-center overflow-hidden rounded-md bg-white p-1">
              <ChannelLogo c={c} />
              <button type="button" onClick={(e) => { e.stopPropagation(); setFavCh(toggleList('favChannels', keyOf(c)).favChannels); }} className={`absolute right-0.5 top-0.5 grid h-4 w-4 place-items-center rounded-full text-[9px] shadow ${favCh.includes(keyOf(c)) ? 'bg-rose-600 text-white' : 'bg-black/45 text-white/80 hover:bg-black/70'}`}>{favCh.includes(keyOf(c)) ? '♥' : '♡'}</button>
            </div>
            <span className="line-clamp-1 text-[10px] font-medium text-white/85">{c.name}</span>
          </F>
        ))}
      </Zone>
        </div>
      </div>
    </div>
  );
}
