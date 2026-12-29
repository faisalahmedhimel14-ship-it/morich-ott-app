import { CheckCircle2, Crown, LogOut, Receipt, ShieldCheck, User, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';

type Me = {
  logged_in?: boolean;
  isp_free?: boolean;
  username?: string;
  customer_name?: string;
  email?: string;
  plan_name?: string;
  active?: boolean;
  expires_str?: string;
  days_left?: number | null;
  invoices?: any[];
};

type Plan = {
  id: number;
  name: string;
  price: number;
  validity_days: number;
  features?: string;
};

export function Account() {
  const [me, setMe] = useState<Me | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busyPlan, setBusyPlan] = useState<number | null>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/public/me')
      .then((r) => r.json())
      .then((d) => {
        setMe(d);
        if (d.username) setPhone(d.username);
        if (d.customer_name) setName(d.customer_name);
        if (d.email) setEmail(d.email);
      })
      .catch(() => setMe({ logged_in: false, isp_free: true }));

    fetch('/api/public/plans')
      .then((r) => r.json())
      .then((d) => setPlans(Array.isArray(d) ? d : (d.plans || [])))
      .catch(() => {});
  }, []);

  const buyPlan = async (p: Plan) => {
    const ph = (phone || me?.username || '').trim();
    if (!ph) {
      setMsg('Please enter your phone / username below first.');
      return;
    }
    setBusyPlan(p.id);
    setMsg('');
    try {
      const r = await fetch('/api/public/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_id: p.id,
          phone: ph,
          customer_name: name || ph,
          email: email || '',
        }),
      });
      const d = await r.json();
      if (d.pay_url) {
        window.location.href = d.pay_url;
      } else if (d.invoice_no) {
        window.location.href = '/pay/' + encodeURIComponent(d.invoice_no);
      } else {
        setMsg(d.error || 'Could not create invoice. Please try again.');
      }
    } catch {
      setMsg('Network error while starting checkout.');
    } finally {
      setBusyPlan(null);
    }
  };

  if (!me) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-white/60">
        Loading account...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-5 md:px-10 md:pt-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 to-orange-500 text-white shadow-lg shadow-rose-600/25">
            <User className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">My Account</h1>
            <p className="text-xs text-white/55">Subscription, Plan Upgrade &amp; Billing History</p>
          </div>
        </div>
        {me.logged_in ? (
          <a
            href="/guest-logout"
            className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
          >
            <LogOut className="h-4 w-4" /> Logout
          </a>
        ) : (
          <a
            href="/guest-login"
            className="rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
          >
            Subscriber Login
          </a>
        )}
      </div>

      {/* Status Card */}
      <div className="mb-8 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-md">
        {me.logged_in ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/45">Subscriber</div>
              <div className="mt-1 text-base font-bold text-white">{me.customer_name || me.username}</div>
              <div className="text-xs text-white/55">{me.username}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/45">Current Plan</div>
              <div className="mt-1 flex items-center gap-1.5 text-base font-bold text-orange-300">
                <Crown className="h-4 w-4" /> {me.plan_name || 'Morich OTT'}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/45">Status</div>
              <div className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${me.active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                <ShieldCheck className="h-3.5 w-3.5" /> {me.active ? 'Active' : 'Expired'}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/45">Valid Until</div>
              <div className="mt-1 text-base font-bold text-white">{me.expires_str || 'Never'}</div>
              {typeof me.days_left === 'number' && (
                <div className="text-xs text-white/55">{me.days_left} days left</div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Wifi className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-bold text-white">InsaTEL Broadband Free Access</div>
                <div className="text-xs text-white/60">
                  You are watching free on InsaTEL local network. Want to watch on mobile data or outside home? Choose a plan below.
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Plans Section */}
      {plans.length > 0 && (
        <div className="mb-8">
          <h2 className="mb-3 text-lg font-extrabold text-white">
            {me.logged_in ? 'Renew or Upgrade Plan' : 'Buy External Access Plan'}
          </h2>

          {!me.logged_in && (
            <div className="mb-4 grid gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 sm:grid-cols-3">
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile Number (e.g. 017...)"
                className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-white/40 outline-none focus:border-rose-500"
              />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name"
                className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-white/40 outline-none focus:border-rose-500"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (optional)"
                className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-white/40 outline-none focus:border-rose-500"
              />
            </div>
          )}

          {msg && (
            <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
              {msg}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {plans.map((p) => {
              const isPlus = p.name.toLowerCase().includes('plus');
              const feats = (p.features || '').split(',').map((x) => x.trim()).filter(Boolean);
              return (
                <div
                  key={p.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 ${
                    isPlus
                      ? 'border-orange-500/40 bg-gradient-to-br from-rose-950/40 to-orange-950/20'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black text-white">{p.name}</h3>
                      {isPlus && (
                        <span className="rounded-full bg-orange-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-orange-300">
                          Recommended
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-3xl font-black text-white">BDT {Number(p.price).toFixed(0)}</span>
                      <span className="text-xs text-white/50">/ {p.validity_days} days</span>
                    </div>
                    <ul className="mt-4 space-y-2 text-xs text-white/75">
                      {feats.map((f, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    type="button"
                    disabled={busyPlan === p.id}
                    onClick={() => buyPlan(p)}
                    className={`mt-5 w-full rounded-xl py-2.5 text-sm font-bold text-white transition ${
                      isPlus
                        ? 'bg-gradient-to-r from-rose-600 to-orange-500 hover:brightness-110'
                        : 'bg-white/15 hover:bg-white/25'
                    }`}
                  >
                    {busyPlan === p.id ? 'Creating Invoice...' : `Choose ${p.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Invoices */}
      {me.logged_in && Array.isArray(me.invoices) && me.invoices.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <Receipt className="h-4 w-4 text-orange-400" /> Recent Invoices
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-white/50">
                <tr>
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3">Plan</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white/80">
                {me.invoices.map((inv: any) => (
                  <tr key={inv.invoice_no}>
                    <td className="py-2 pr-3 font-mono">{inv.invoice_no}</td>
                    <td className="py-2 pr-3">{inv.plan_name}</td>
                    <td className="py-2 pr-3">BDT {inv.amount}</td>
                    <td className="py-2 pr-3 uppercase">{inv.status}</td>
                    <td className="py-2 text-white/50">{(inv.paid_at || inv.created_at || '').slice(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
