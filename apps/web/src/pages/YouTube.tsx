import { Crown, History, LogOut, MessageSquare, Play, Search, ThumbsUp, X, Youtube as YtIcon } from 'lucide-react';
import { useEffect, useState } from 'react';

type YtItem = {
  id: string;
  title: string;
  channel: string;
  thumb: string;
  published: string;
};

type YtStatus = {
  allowed: boolean;
  reason?: string;
  plan?: string;
  has_api_key?: boolean;
  upgrade_url?: string;
};

const CATS = [
  { id: 'trending', label: 'Trending BD' },
  { id: 'natok', label: 'Bangla Natok' },
  { id: 'music', label: 'Bangla Music' },
  { id: 'news', label: 'Live News' },
  { id: 'sports', label: 'Cricket & Sports' },
  { id: 'islamic', label: 'Islamic' },
  { id: 'kids', label: 'Kids' },
  { id: 'tech', label: 'Tech & Gaming' },
];

export function YouTube() {
  const [status, setStatus] = useState<YtStatus | null>(null);
  const [cat, setCat] = useState('trending');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<YtItem[]>([]);
  const [active, setActive] = useState<YtItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  const [err, setErr] = useState('');
  const [wh, setWh] = useState<YtItem[]>(() => { try { return JSON.parse(localStorage.getItem('morich_yt_wh') || '[]'); } catch { return []; } });
  const [sh, setSh] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('morich_yt_sh') || '[]'); } catch { return []; } });
  const [showSh, setShowSh] = useState(false);
  const [vinfo, setVinfo] = useState<any>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [subChs, setSubChs] = useState<Record<string, boolean>>({});
  const [showCmt, setShowCmt] = useState(false);
  const [oauth, setOauth] = useState<{configured?:boolean;signed_in?:boolean;user?:{name:string;email:string;picture:string}|null}|null>(null);

  useEffect(() => {
    fetch('/api/youtube/oauth/me').then((r)=>r.json()).then((d)=>{setOauth(d);if(d?.signed_in)fetch('/api/youtube/history').then((r)=>r.json()).then((h)=>{if(h?.ok){if(h.watch?.length)setWh(h.watch);if(h.search?.length)setSh(h.search);}}).catch(()=>{});}).catch(()=>{});
    fetch('/api/youtube/status')
      .then((r) => r.json())
      .then((d) => setStatus(d))
      .catch(() => setStatus({ allowed: false, reason: 'error' }));
  }, []);

  const loadFeed = async (nextCat: string, nextQ: string) => {
    setLoading(true);
    setErr('');
    try {
      const qs = new URLSearchParams({ cat: nextCat, q: nextQ }).toString();
      const url = (nextCat==='subs'||nextCat==='liked') && !nextQ ? '/api/youtube/personal?mode='+nextCat : '/api/youtube/feed?'+qs;
      const r = await fetch(url);
      const d = await r.json();
      if (!r.ok || d.ok === false) {
        setErr(d.error || 'Failed to load YouTube videos');
        setItems([]);
      } else {
        setNeedsKey(!!d.needs_key);
        setItems(d.items || []);
        if (d.items?.length === 1 && nextQ.includes('youtu')) {
          setActive(d.items[0]);
        }
      }
    } catch {
      setErr('Network error while loading YouTube feed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status?.allowed) { if (cat === 'history') { setItems(wh); setNeedsKey(false); } else loadFeed(cat, ''); }
  }, [status?.allowed, cat]);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSh(false); const q = query.trim(); if (q) { const n = [q, ...sh.filter((x) => x !== q)].slice(0, 8); setSh(n); localStorage.setItem('morich_yt_sh', JSON.stringify(n)); if(oauth?.signed_in) fetch('/api/youtube/history',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'search',q})}).catch(()=>{}); if(oauth?.signed_in) fetch('/api/youtube/history',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'search',q})}).catch(()=>{}); } if (status?.allowed) loadFeed(cat, q);
  };

  if (!status) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-white/60">
        Loading YouTube...
      </div>
    );
  }

  if (!status.allowed) {
    return (
      <div className="mx-auto flex min-h-[75vh] max-w-xl flex-col items-center justify-center px-6 text-center">
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-rose-600 to-orange-500 shadow-2xl shadow-rose-600/30">
          <Crown className="h-10 w-10 text-white" />
        </div>
        <span className="mb-2 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-rose-400 ring-1 ring-rose-500/30">
          Morich PLUS Exclusive
        </span>
        <h1 className="text-3xl font-black text-white md:text-4xl">
          Upgrade to Morich PLUS
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/70">
          YouTube is included with <strong className="text-white">Morich PLUS</strong>.
          {status.plan ? ` Your current plan is ${status.plan}.` : ''} Upgrade now to browse and watch YouTube right inside Morich OTT.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href={status.upgrade_url || '/subscribe'}
            className="rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
          >
            Upgrade to Morich PLUS
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] px-3.5 pb-24 pt-3 md:px-8 md:pb-12 md:pt-5"><style>{''}</style><style>{"@media(max-width:767px){a[href=\"/search\"]{display:none!important}}"}</style><div className="mx-auto max-w-7xl">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 pr-12 md:pr-0">
          <svg viewBox="0 0 28 20" className="h-6 w-8 shrink-0"><path fill="#FF0000" d="M27.4 3.1a3.5 3.5 0 0 0-2.5-2.5C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5C28 14.7 28 10 28 10s0-4.7-.6-6.9z"/><path fill="#FFF" d="M11.2 14.3 18.5 10l-7.3-4.3v8.6z"/></svg>
          <span className="text-[21px] font-extrabold tracking-tighter text-white">YouTube</span>
          <sup className="ml-0.5 text-[10px] font-semibold text-[#aaaaaa]">BD</sup>
        </div>
        <div className="flex items-center gap-2">
          {oauth?.signed_in && oauth.user ? (
            <div className="flex items-center gap-2 rounded-full bg-[#272727] py-1 pl-1 pr-2.5">
              <img src={oauth.user.picture} alt="" className="h-6 w-6 rounded-full" />
              <span className="max-w-[105px] truncate text-xs font-medium text-white">{oauth.user.name}</span>
              <button type="button" onClick={async()=>{await fetch('/api/youtube/oauth/logout',{method:'POST'});setOauth({...oauth,signed_in:false,user:null});if(cat==='subs'||cat==='liked')setCat('trending');}} className="text-[11px] font-semibold text-[#aaa] hover:text-white" title="Sign out"><LogOut className="h-3.5 w-3.5" /></button>
            </div>
          ) : (
            <button type="button" onClick={()=>{if(oauth?.configured)location.href='/api/youtube/oauth/login';else setErr('Admin setup needed: Add Google OAuth Client ID & Secret in Admin > Server Settings > YouTube Hub.');}} className="flex items-center gap-1.5 rounded-full border border-[#3ea6ff]/40 px-3 py-1.5 text-xs font-semibold text-[#3ea6ff] hover:bg-[#3ea6ff]/15">Sign in</button>
          )}
        </div>
        <form onSubmit={onSearch} className="flex w-full max-w-lg items-center overflow-hidden rounded-full border border-[#303030] bg-[#121212] focus-within:border-[#3ea6ff]">
          <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} onFocus={() => setShowSh(true)} placeholder="Search YouTube" className="w-full bg-transparent py-2 pl-4 pr-2 text-sm text-white placeholder-[#888] outline-none" />
          {query && <button type="button" onClick={() => { setQuery(''); loadFeed(cat, ''); }} className="px-2 text-[#aaa] hover:text-white"><X className="h-4 w-4" /></button>}
          <button type="submit" className="flex items-center justify-center border-l border-[#303030] bg-[#222222] px-4 py-2 text-white hover:bg-[#303030]"><Search className="h-4 w-4" /></button>
        </form>
        {showSh && sh.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] text-[#888]">Recent:</span>
            {sh.map((q) => (<button key={q} type="button" onClick={() => { setQuery(q); setShowSh(false); loadFeed(cat, q); }} className="rounded-full bg-[#272727] px-2.5 py-1 text-[11px] text-[#e5e5e5] hover:bg-[#3f3f3f]">{q}</button>))}
            <button type="button" onClick={() => { setSh([]); localStorage.removeItem("morich_yt_sh"); if(oauth?.signed_in) fetch("/api/youtube/history",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"clear_search"})}).catch(()=>{}); if(oauth?.signed_in) fetch("/api/youtube/history",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({type:"clear_search"})}).catch(()=>{}); setShowSh(false); }} className="ml-auto text-[11px] text-[#aaa] hover:text-white">Clear</button>
          </div>
        )}
      </div>

      {active && (
        <div className="mb-6 overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
          <div className="relative aspect-video w-full">
            <iframe
              src={`https://www.youtube.com/embed/${active.id}?autoplay=1&rel=0&modestbranding=1`}
              title={active.title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </div>
          <div className="bg-[#181818] px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-white" dangerouslySetInnerHTML={{ __html: active.title }} />
                {vinfo?.views && <div className="mt-0.5 text-[11px] text-[#aaa]">{Number(vinfo.views).toLocaleString()} views</div>}
              </div>
              <button type="button" onClick={() => setActive(null)} className="shrink-0 rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#272727] text-xs font-bold text-white">{(active.channel || 'Y').slice(0, 1)}</div>
                <span className="text-xs font-semibold text-white">{active.channel}</span>
                <button type="button" onClick={() => setSubChs((m) => ({ ...m, [active.channel]: !m[active.channel] }))} className={`rounded-full px-3 py-1 text-xs font-bold transition ${subChs[active.channel] ? 'bg-[#272727] text-[#ccc]' : 'bg-white text-black hover:bg-white/90'}`}>{subChs[active.channel] ? 'Subscribed' : 'Subscribe'}</button>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setLikedIds((m) => ({ ...m, [active.id]: !m[active.id] }))} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${likedIds[active.id] ? 'bg-[#3ea6ff]/20 text-[#3ea6ff]' : 'bg-[#272727] text-white hover:bg-[#3f3f3f]'}`}><ThumbsUp className="h-3.5 w-3.5" />{vinfo?.likes ? Number(vinfo.likes).toLocaleString() : 'Like'}</button>
                <button type="button" onClick={() => setShowCmt((v) => !v)} className="flex items-center gap-1.5 rounded-full bg-[#272727] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3f3f3f]"><MessageSquare className="h-3.5 w-3.5" />{vinfo?.comment_count ? Number(vinfo.comment_count).toLocaleString() : 'Comments'}</button>
              </div>
            </div>
            {showCmt && (
              <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto border-t border-white/10 pt-3">
                <div className="flex items-center justify-between text-xs font-semibold text-[#aaa]"><span>Top Comments</span><a href={`https://www.youtube.com/watch?v=${active.id}`} target="_blank" rel="noreferrer" className="text-[#3ea6ff] hover:underline">Comment on YouTube</a></div>
                {(vinfo?.comments || []).length === 0 ? <div className="text-xs text-[#888]">No comments loaded.</div> : (vinfo.comments || []).map((c: any, idx: number) => (
                  <div key={idx} className="flex gap-2.5 text-xs"><img src={c.avatar} alt="" className="h-6 w-6 shrink-0 rounded-full" /><div className="min-w-0"><div className="font-semibold text-white">{c.author} <span className="font-normal text-[#888]">{c.date}</span></div><div className="mt-0.5 text-[#ddd]" dangerouslySetInnerHTML={{ __html: c.text }} /></div></div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">
        {(oauth?.signed_in ? [{id:"subs",label:"Subscriptions"},{id:"liked",label:"Liked Videos"},{id:"history",label:"History"},...CATS] : [{id:"history",label:"History"},...CATS]).map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setQuery('');
              setCat(c.id);
            }}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              cat === c.id && !query
                ? 'bg-[#f1f1f1] text-[#0f0f0f]'
                : 'bg-[#272727] text-[#f1f1f1] hover:bg-[#3f3f3f]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {needsKey && (
        <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <strong>Admin Setup Needed:</strong> Add your free <strong>YouTube Data API v3 Key</strong> in Admin &rarr; <strong>Server Settings</strong> &rarr; <strong>YouTube Hub</strong> to load Trending &amp; Search results. (You can still paste any direct YouTube URL in the search box above to play immediately!)
        </div>
      )}

      {err && (
        <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {err}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded-2xl bg-white/5 p-2.5">
              <div className="aspect-video w-full rounded-xl bg-white/10" />
              <div className="mt-3 h-3.5 w-3/4 rounded bg-white/10" />
              <div className="mt-2 h-3 w-1/2 rounded bg-white/5" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((v) => (
            <button key={v.id} type="button" onClick={() => { setActive(v); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="group flex flex-col text-left">
              <div className={`relative aspect-video w-full overflow-hidden rounded-xl bg-[#181818] ${active?.id === v.id ? 'ring-2 ring-[#ff0000]' : ''}`}>
                <img src={v.thumb} alt={v.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                {active?.id === v.id && <span className="absolute bottom-2 right-2 rounded bg-[#ff0000] px-1.5 py-0.5 text-[10px] font-bold text-white">PLAYING</span>}
              </div>
              <div className="mt-2.5 flex items-start gap-2.5 px-0.5">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#272727] text-xs font-bold uppercase text-white">{(v.channel || 'Y').slice(0, 1)}</div>
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-[14px] font-semibold leading-snug text-[#f1f1f1]" dangerouslySetInnerHTML={{ __html: v.title }} />
                  <div className="mt-1 truncate text-xs text-[#aaaaaa]">{v.channel}{v.published ? ` · ${v.published}` : ''}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div></div>
  );
}
