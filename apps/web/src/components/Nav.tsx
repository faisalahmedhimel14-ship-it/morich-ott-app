import { Clapperboard, Home, Radio, Search, Server, Settings, Tv, User, Youtube } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { t, useLang, type TKey } from '../lib/i18n';
import { useStore } from '../lib/store';
import { F, Zone } from './ui';

const ITEMS: { to: string; icon: typeof Home; label: TKey }[] = [
  { to: '/search', icon: Search, label: 'search' },
  { to: '/home', icon: Home, label: 'home' },
  { to: '/movies', icon: Clapperboard, label: 'movies' },
  { to: '/series', icon: Tv, label: 'series' },
  { to: '/live', icon: Radio, label: 'live' },
  { to: '/youtube', icon: Youtube, label: 'YouTube' as any },
  { to: '/account', icon: User, label: 'Account' as any },
];

export function Logo({ small }: { small?: boolean }) {
  return <img src="/morich-chili.png" alt="Morich OTT" className={small ? 'h-9 w-9 object-contain bg-transparent' : 'h-11 w-11 rounded-xl object-contain bg-transparent'} />;
}

export function SideNav() {
  useLang();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const scan = useStore((s) => s.scan);
  return (
    <Zone as="nav" focusKey="NAV" trapVertical className="group/nav fixed inset-y-0 left-0 z-40 hidden w-[4.75rem] flex-col items-center gap-1 bg-gradient-to-r from-black via-black/80 to-transparent py-6 md:flex">
      <div className="mb-6">
        <Logo small />
      </div>
      {ITEMS.map(({ to, icon: Icon, label }) => {
        const active = to === '/' ? pathname === '/' : pathname.startsWith(to);
        return (
          <F
            key={to}
            onPress={() => nav(to)}
            title={t(label) || label}
            className={`relative grid h-12 w-12 place-items-center rounded-2xl ${active ? 'text-white' : 'text-white/50'} hover:bg-white/10 hover:text-white [&.is-focused]:bg-white [&.is-focused]:text-black`}
          >
            <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.8} />
            {active && <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full bg-brand" />}
            <span className="pointer-events-none absolute left-14 whitespace-nowrap rounded-lg bg-white px-2.5 py-1 text-sm font-semibold text-black opacity-0 shadow-lg transition group-[.is-focused]:opacity-100 [.is-focused>&]:opacity-100">
              {t(label) || label}
            </span>
          </F>
        );
      })}
      {scan.active && (
        <div className="mt-auto flex flex-col items-center gap-1 text-[0.625rem] text-white/50" title={t('scanning')}>
          <span className="h-2 w-2 animate-ping rounded-full bg-bd-green" />
          {scan.items || ''}
        </div>
      )}
    </Zone>
  );
}

export function BottomNav() {
  useLang();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const items = ITEMS.filter((i) => i.to !== '/search');
  return (
    <>
      {!pathname.startsWith('/youtube') && (<button type="button" onClick={() => nav('/search')} aria-label="Search" className={`fixed right-4 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-md ring-1 transition md:hidden ${pathname.startsWith('/search') ? 'bg-white text-black ring-white' : 'bg-black/55 text-white ring-white/15'}`}><Search className="h-5 w-5" /></button>)}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-white/5 bg-ink-950/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      {items.map(({ to, icon: Icon, label }) => {
        const active = to === '/' ? pathname === '/' : pathname.startsWith(to);
        return (
          <button key={to} onClick={() => nav(to)} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[0.625rem] ${active ? 'text-white' : 'text-white/45'}`}>
            <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
            <span className="w-full truncate text-center">{t(label) || label}</span>
          </button>
        );
      })}
      </nav>
    </>
  );
}
