import { Activity, AlertTriangle, ArrowDownToLine, ArrowUpFromLine, BarChart3, Bell, Boxes, CalendarDays, CheckCircle2, Clock3, Cloud, Crown, LayoutDashboard, LogOut, Package, RefreshCw, Search, Settings2, ShieldCheck, ShoppingBag, TrendingUp, WalletCards } from 'lucide-react';
import { type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { PrintPortal } from '../components/PrintPortal';
import { Button, Card, Field, Input } from '../components/ui';
import { initI18n } from '../i18n';
import { clearMonitorSession, getMonitorAccount, getMonitorInventory, getMonitorOverview, getMonitorSales, hasMonitorSession, monitorLogin, monitorLogout, type MonitorAccount, type MonitorInventory, type MonitorOverview, type MonitorResponse, type MonitorSale } from '../cloud/company-monitor';
import { CompanySubscriptionPayment } from './CompanySubscriptionPayment';

const localDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dayOffset = (days: number) => { const d = new Date(); d.setDate(d.getDate() - days); return localDay(d); };
const dateAfter = (date: Date, days: number) => { const d = new Date(date); d.setDate(d.getDate() + days); return localDay(d); };
const monitorLocale = () => localStorage.getItem('stockflow.monitor.language') === 'en' ? 'en-CM' : 'fr-CM';
const money = (value: number) => new Intl.NumberFormat(monitorLocale(), { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(Number(value || 0));
const deltaPercent = (current: number, previous: number) => previous === 0 ? (current === 0 ? 0 : 100) : Math.round(((current - previous) / Math.abs(previous)) * 100);
const dateTime = (value: string | Date) => new Intl.DateTimeFormat(monitorLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const methodName = (value: string, language: 'en' | 'fr' = 'en') => {
  const names = language === 'fr'
    ? { CASH: 'Espèces', MOBILE_MONEY: 'Mobile Money', ORANGE_MONEY: 'Orange Money', CARD: 'Carte', OTHER: 'Autre' }
    : { CASH: 'Cash', MOBILE_MONEY: 'Mobile Money', ORANGE_MONEY: 'Orange Money', CARD: 'Card', OTHER: 'Other' };
  return names[value as keyof typeof names] || value.replaceAll('_', ' ');
};
const movementName = (value: string, language: 'en' | 'fr') => {
  const names: Record<string, [string, string]> = {
    INITIAL: ['Initial stock', 'Stock initial'], PURCHASE: ['Purchase', 'Achat'], SALE: ['Sale', 'Vente'],
    SALE_CANCEL: ['Sale cancelled', 'Vente annulée'], ADJUSTMENT_IN: ['Stock added', 'Ajout de stock'],
    ADJUSTMENT_OUT: ['Stock removed', 'Retrait de stock'], DAMAGED: ['Damaged', 'Endommagé'],
    LOST: ['Lost', 'Perdu'], RETURN: ['Return', 'Retour'], EXPIRED: ['Expired', 'Expiré'],
  };
  return names[value]?.[language === 'fr' ? 1 : 0] ?? value.replaceAll('_', ' ');
};
const monitorText = (language: 'en' | 'fr', en: string, fr: string) => language === 'fr' ? fr : en;
const monitorErrorText = (message: string, language: 'en' | 'fr') => {
  if (language === 'en') return message;
  const translations: Record<string, string> = {
    'This view is only available to the business administrator account.': 'Cette vue est réservée au compte administrateur de l’entreprise.',
    'Sign in with the cloud administrator account for this business.': 'Connectez-vous avec le compte cloud administrateur de cette entreprise.',
    'Your cloud session expired. Please sign in again.': 'Votre session cloud a expiré. Veuillez vous reconnecter.',
    'The cloud service is temporarily unavailable. Please try again shortly.': 'Le service cloud est momentanément indisponible. Veuillez réessayer dans quelques instants.',
    'Cannot reach StockFlow Cloud. Check your internet connection and try again.': 'Impossible de joindre StockFlow Cloud. Vérifiez votre connexion Internet puis réessayez.',
    'Cloud connection is not configured for this website yet. Please try again later.': 'La connexion cloud n’est pas encore configurée pour ce site. Veuillez réessayer plus tard.',
    'We could not complete that request.': 'La demande n’a pas pu aboutir.',
  };
  return translations[message] ?? message;
};

export function CompanyMonitor({ onBack }: { onBack?: () => void }) {
  const [language,setLanguage]=useState<'en'|'fr'>(()=>localStorage.getItem('stockflow.monitor.language')==='en'?'en':'fr');
  const [account, setAccount] = useState<MonitorAccount | null>(null);
  const [checking, setChecking] = useState(hasMonitorSession());
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [transactions, setTransactions] = useState<MonitorSale[]>([]);
  const [summary, setSummary] = useState<MonitorResponse['summary']>({ count: 0, completed: 0, profit: 0, cancelled: 0 });
  const [dailySnapshot, setDailySnapshot] = useState<{today:MonitorResponse;yesterday:MonitorResponse;lastWeek:MonitorResponse}|null>(null);
  const [snapshotBusy,setSnapshotBusy]=useState(false);
  const [paymentBreakdown, setPaymentBreakdown] = useState<MonitorResponse['paymentBreakdown']>([]);
  const [overview, setOverview] = useState<MonitorOverview | null>(null);
  const [inventory, setInventory] = useState<MonitorInventory | null>(null);
  const [inventoryFrom, setInventoryFrom] = useState(dayOffset(29)); const [inventoryTo, setInventoryTo] = useState(localDay(new Date()));
  const [inventoryCursor, setInventoryCursor] = useState<string | null>(null); const [inventoryBusy, setInventoryBusy] = useState(false);
  const [productNextOffset, setProductNextOffset] = useState<number | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [nextCursor, setNextCursor] = useState<string | null>(null); const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [from, setFrom] = useState(dayOffset(29)); const [to, setTo] = useState(localDay(new Date()));
  const [paymentMethod, setPaymentMethod] = useState(''); const [query, setQuery] = useState(''); const [search, setSearch] = useState('');
  const [print, setPrint] = useState<CompanyMonitorPrint | null>(null);
  const [mobileTab, setMobileTab] = useState<'dashboard' | 'products' | 'sales' | 'reports'>('dashboard');
  const [alertSettingsOpen, setAlertSettingsOpen] = useState(false);
  const [subscriptionOpen, setSubscriptionOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationSales, setNotificationSales] = useState<MonitorSale[]>([]);
  const [notificationMovements, setNotificationMovements] = useState<NonNullable<MonitorInventory>['movements']>([]);
  const [detailSale, setDetailSale] = useState<MonitorSale | null>(null);
  const [detailProduct, setDetailProduct] = useState<{name:string;sku:string;barcode?:string;sellingPrice?:number;quantity:number;minimumStock:number;unit:string;updatedAt?:string}|null>(null);
  const [alertPrefs, setAlertPrefs] = useState(() => {
    try { return JSON.parse(localStorage.getItem('stockflow.monitor.alert-preferences') || '{"stock":true,"voids":true,"cloud":true}') as { stock: boolean; voids: boolean; cloud: boolean }; }
    catch { return { stock: true, voids: true, cloud: true }; }
  });
  const changeLanguage=(next:'en'|'fr')=>{
    setLanguage(next);
    localStorage.setItem('stockflow.monitor.language',next);
    initI18n(next);
    document.documentElement.lang=next;
    document.documentElement.setAttribute('data-monitor-language', next);
  };
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const saveAlertPrefs = (key: keyof typeof alertPrefs) => setAlertPrefs((old) => {
    const next = { ...old, [key]: !old[key] };
    localStorage.setItem('stockflow.monitor.alert-preferences', JSON.stringify(next));
    return next;
  });
  const openNotifications = () => {
    setNotificationOpen(true);
    // Fetch recent updates independently of the current report/search filters.
    void fetchNotifications();
    void fetchOverview(true);
    void fetchInventory(true);
  };
  const activityFeed = useMemo(() => [
    ...transactions.map(sale=>({kind:'sale' as const,at:sale.soldAt,id:sale.id,sale})),
    ...(inventory?.movements??[]).map(movement=>({kind:'movement' as const,at:movement.createdAt,id:movement.id,movement})),
  ].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,12),[transactions,inventory?.movements]);
  const notificationCount = (alertPrefs.stock ? (overview?.stock.lowStockCount ?? 0) + (overview?.stock.outOfStockCount ?? 0) : 0)
    + (alertPrefs.voids ? transactions.filter((sale) => sale.status === 'CANCELLED').length : 0);

  useEffect(() => {
    if (!hasMonitorSession()) { setChecking(false); return; }
    let live = true;
    getMonitorAccount().then((value) => { if (live) setAccount(value); }).catch((e: Error) => { clearMonitorSession(); if (live) setError(e.message); }).finally(() => { if (live) setChecking(false); });
    return () => { live = false; };
  }, []);

  const fetchPage = useCallback(async (cursor: string | null = null, append = false, quiet = false) => {
    if (!account) return;
    if (!quiet) setBusy(true);
    setError('');
    try {
      const data = await getMonitorSales({ from, to, paymentMethod, search, cursor });
      if (quiet) setTransactions((old) => {
        const merged = new Map(old.map((sale) => [sale.id, sale]));
        data.transactions.forEach((sale) => merged.set(sale.id, sale));
        return [...merged.values()].sort((a, b) => b.soldAt.localeCompare(a.soldAt));
      });
      else setTransactions((old) => append ? [...old, ...data.transactions] : data.transactions);
      setSummary(data.summary); setPaymentBreakdown(data.paymentBreakdown); setNextCursor(data.nextCursor); setUpdatedAt(new Date());
    } catch (e) { setError((e as Error).message); }
    finally { if (!quiet) setBusy(false); }
  }, [account, from, to, paymentMethod, search]);
  const fetchOverview = useCallback(async (quiet = false) => {
    if (!account) return;
    try { setOverview(await getMonitorOverview()); }
    catch (e) { if (!quiet) setError((e as Error).message); }
  }, [account]);
  const fetchDailySnapshot = useCallback(async () => {
    if (!account) return;
    setSnapshotBusy(true);
    const now=new Date(); const today=localDay(now); const tomorrow=dateAfter(now,1); const yesterday=dayOffset(1); const yesterdayEnd=dateAfter(new Date(`${yesterday}T12:00:00`),1); const lastWeek=dayOffset(7); const lastWeekEnd=dateAfter(new Date(`${lastWeek}T12:00:00`),1);
    try { const [t,y,w]=await Promise.all([today,yesterday,lastWeek].map((start,i)=>getMonitorSales({from:start,to:i===0?tomorrow:i===1?yesterdayEnd:lastWeekEnd,paymentMethod:'',search:''}))); setDailySnapshot({today:t,yesterday:y,lastWeek:w}); }
    catch (e) { setError((e as Error).message); }
    finally { setSnapshotBusy(false); }
  },[account]);
  const fetchInventory = useCallback(async (quiet = false, cursor: string | null = null, appendMovements = false, productOffset = 0, appendProducts = false, keepMovements = false, keepProducts = false) => {
    if (!account) return;
    if (!quiet) setInventoryBusy(true);
    try {
      const data = await getMonitorInventory({ from: inventoryFrom, to: inventoryTo, cursor, limit: 50, productOffset, productLimit: 100, productSearch: debouncedProductSearch });
      setInventory((old) => {
        const rows = keepMovements && old ? old.movements : appendMovements && old ? [...old.movements, ...data.movements] : quiet && old
          ? [...data.movements, ...old.movements.slice(50)] : data.movements;
        const unique = [...new Map(rows.map((row) => [row.id, row])).values()].slice(0, 500);
        const products = keepProducts && old ? old.products : appendProducts && old ? [...old.products, ...data.products] : quiet && old && productOffset === 0
          ? [...data.products, ...old.products.slice(data.products.length)] : data.products;
        return { ...data, movements: unique, products };
      });
      if (!keepMovements) setInventoryCursor(data.nextCursor);
      if (!quiet && !keepProducts) setProductNextOffset(data.nextProductOffset);
    } catch (e) { if (!quiet) setError((e as Error).message); }
    finally { if (!quiet) setInventoryBusy(false); }
  }, [account, inventoryFrom, inventoryTo, debouncedProductSearch]);

  const fetchNotifications = useCallback(async () => {
    if (!account) return;
    setNotificationBusy(true);
    const from = dayOffset(29);
    const to = dateAfter(new Date(), 1);
    try {
      const [sales, stock] = await Promise.all([
        getMonitorSales({ from, to, paymentMethod: '', search: '', limit: 30 }),
        getMonitorInventory({ from, to, limit: 30, productOffset: 0, productLimit: 10 }),
      ]);
      setNotificationSales(sales.transactions);
      setNotificationMovements(stock.movements);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setNotificationBusy(false);
    }
  }, [account]);

  useEffect(() => { const timer = window.setTimeout(() => setSearch(query.trim()), 300); return () => window.clearTimeout(timer); }, [query]);
  useEffect(() => { const timer = window.setTimeout(() => setDebouncedProductSearch(productSearch.trim()), 250); return () => window.clearTimeout(timer); }, [productSearch]);
  useEffect(() => { if (account) { setTransactions([]); void fetchPage(); } }, [account, from, to, paymentMethod, search, fetchPage]);
  useEffect(() => { if (account) { void fetchOverview(); void fetchInventory(); void fetchDailySnapshot(); } }, [account, fetchOverview, fetchInventory, fetchDailySnapshot]);
  useEffect(() => { if (!account) return; const timer = window.setInterval(() => { void fetchPage(null, false, true); void fetchOverview(true); void fetchInventory(true); void fetchDailySnapshot(); }, 30_000); return () => window.clearInterval(timer); }, [account, fetchPage, fetchOverview, fetchInventory, fetchDailySnapshot]);
  useEffect(() => { if (!account || !notificationOpen) return; const timer = window.setInterval(() => void fetchNotifications(), 30_000); return () => window.clearInterval(timer); }, [account, notificationOpen, fetchNotifications]);

  const signIn = async (event: FormEvent) => {
    event.preventDefault(); setLoginBusy(true); setError('');
    try { setAccount(await monitorLogin(email.trim(), password)); setPassword(''); }
    catch (e) { setError((e as Error).message); }
    finally { setLoginBusy(false); }
  };
  const signOut = async () => { await monitorLogout().catch(() => clearMonitorSession()); setAccount(null); setTransactions([]); };
  const printReport = async () => {
    setBusy(true); setError('');
    try {
      const rows: MonitorSale[] = []; let cursor: string | null = null; let pages = 0; let firstPage: MonitorResponse | null = null;
      do {
        const response = await getMonitorSales({ from, to, paymentMethod, search, cursor, limit: 100 });
        firstPage ??= response;
        rows.push(...response.transactions); cursor = response.nextCursor; pages += 1;
        if (cursor && pages % 45 === 0) await new Promise((resolve) => window.setTimeout(resolve, 1100));
      } while (cursor);
      setPrint({ kind: 'report', rows, summary: firstPage?.summary ?? summary, paymentBreakdown: firstPage?.paymentBreakdown ?? paymentBreakdown }); window.setTimeout(() => window.print(), 120);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  if (checking) return <div className="flex min-h-full items-center justify-center gap-3 text-faint"><RefreshCw className="h-5 w-5 animate-spin" />{monitorText(language,'Checking secure cloud session…','Vérification de la session cloud sécurisée…')}</div>;
  if (!account) return <div className="mx-auto flex min-h-full max-w-5xl items-center justify-center py-8">
    <div className="grid w-full overflow-hidden rounded-xl border border-line bg-surface shadow-pop md:grid-cols-2">
      <div className="hidden bg-brand p-10 text-on-brand md:flex md:flex-col md:justify-center"><div className="mb-8 grid h-12 w-12 place-items-center rounded-xl bg-white/15"><Activity /></div><p className="text-xs font-bold tracking-[.18em] text-white/75">STOCKFLOW · {monitorText(language,'COMPANY VIEW','VUE ENTREPRISE')}</p><h1 className="mt-3 font-display text-4xl font-bold leading-tight">{language==='fr'?<>Votre boutique,<br/>en un coup d’œil.</>:<>Your shop,<br />in view.</>}</h1><p className="mt-4 max-w-sm text-sm leading-6 text-white/80">{monitorText(language,'Check company sales from anywhere. Sign in with the administrator cloud account.','Consultez les ventes de l’entreprise où que vous soyez. Connectez-vous avec le compte cloud administrateur.')}</p></div>
      <div className="p-6 sm:p-9"><div className="mb-5 flex items-center justify-between"><div className="flex items-center gap-2 font-display text-lg font-bold text-ink"><span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-white"><ShoppingBag size={18} /></span>{monitorText(language,'Company monitor','Suivi de l’entreprise')}</div>{onBack && <button className="text-xs text-faint hover:text-ink" onClick={onBack}>{monitorText(language,'Back','Retour')}</button>}</div>
        <p className="mb-6 text-sm leading-5 text-faint">{monitorText(language,'Sign in with the cloud administrator account. Company transactions are read-only here; you can also manage the shop subscription securely from this website.','Connectez-vous avec le compte administrateur cloud. Les transactions de l’entreprise sont consultables en lecture seule ; vous pouvez aussi gérer l’abonnement de la boutique depuis ce site sécurisé.')}</p>
        <form className="space-y-4" onSubmit={signIn}><Field label={monitorText(language,'Administrator email','E-mail de l’administrateur')}><Input autoFocus type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@example.com" /></Field><Field label={monitorText(language,'Password','Mot de passe')}><Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>{error && <div role="alert" className="rounded border border-bad/30 bg-bad-soft p-3 text-xs text-bad-text">{monitorErrorText(error,language)}</div>}<Button size="lg" className="w-full" loading={loginBusy} disabled={!email || !password} icon={<Cloud className="h-4 w-4" />}>{monitorText(language,'Sign in securely','Se connecter en toute sécurité')}</Button></form>
        <div className="mt-5 flex items-start gap-2 text-[11px] leading-5 text-faint"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" />{monitorText(language,'Only the business administrator can view company-wide transactions.','Seul l’administrateur de l’entreprise peut consulter toutes les transactions.')}</div>
      </div>
    </div>
  </div>;

  return <div className="company-monitor mx-auto max-w-7xl space-y-4 pb-8">
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-card sm:p-5"><div className="min-w-0 flex-1"><div className="mb-1 flex items-center gap-2 text-[10px] font-bold tracking-[.15em] text-brand"><ShieldCheck size={13} /> {monitorText(language,'PRIVATE BUSINESS VIEW','ESPACE PRIVÉ DE L’ENTREPRISE')}</div><h1 className="break-words font-display text-2xl font-bold text-ink sm:text-3xl">{account.name || monitorText(language,'Your company','Votre entreprise')}</h1><p className="mt-1 text-sm text-faint">{monitorText(language,'Company transactions from StockFlow Cloud','Transactions de l’entreprise sur StockFlow Cloud')} · {account.fullName}</p></div><div className="flex w-full flex-wrap items-center gap-2 sm:w-auto"><Button size="sm" className="flex-1 sm:flex-none" onClick={() => setSubscriptionOpen(true)} icon={<Crown size={14} />}>{monitorText(language,'Subscription','Abonnement')}</Button><Button variant="secondary" size="sm" className="flex-1 sm:flex-none" loading={busy || inventoryBusy || snapshotBusy} onClick={() => { void fetchPage(); void fetchOverview(); void fetchInventory(); void fetchDailySnapshot(); }} icon={<RefreshCw size={14} />}>{monitorText(language,'Refresh','Actualiser')}</Button><button type="button" onClick={openNotifications} aria-expanded={notificationOpen} aria-label={monitorText(language,'Open notifications','Ouvrir les notifications')} title={monitorText(language,'Notifications','Notifications')} className="relative grid h-9 w-10 shrink-0 place-items-center rounded-lg border border-line bg-surface text-brand hover:bg-brand-soft"><Bell size={17}/>{notificationCount>0&&<span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-bad px-1 text-center text-[9px] font-bold text-white">{Math.min(99,notificationCount)}</span>}</button><div role="group" aria-label={monitorText(language,'Language','Langue')} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-muted p-0.5 text-[11px] font-bold"><button type="button" onClick={()=>changeLanguage('en')} aria-pressed={language==='en'} className={`rounded-md px-2.5 py-1.5 ${language==='en'?'bg-surface text-brand shadow-card':'text-faint'}`}>EN</button><button type="button" onClick={()=>changeLanguage('fr')} aria-pressed={language==='fr'} className={`rounded-md px-2.5 py-1.5 ${language==='fr'?'bg-surface text-brand shadow-card':'text-faint'}`}>FR</button></div><Button variant="ghost" size="sm" className="flex-1 sm:flex-none" onClick={() => void signOut()} icon={<LogOut size={14} />}>{monitorText(language,'Sign out','Se déconnecter')}</Button></div></div>
    {subscriptionOpen && <CompanySubscriptionPayment language={language} onClose={() => setSubscriptionOpen(false)} />}
    {notificationOpen && <div className="fixed inset-0 z-[70] flex justify-end bg-black/30" onMouseDown={e=>e.target===e.currentTarget&&setNotificationOpen(false)}><section role="dialog" aria-modal="true" aria-label={monitorText(language,'Notifications','Notifications')} className="h-full w-full max-w-md overflow-y-auto border-l border-line bg-surface p-4 shadow-modal"><div className="mb-4 flex items-center justify-between"><h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink"><Bell size={18} className="text-brand"/>{monitorText(language,'Notifications','Notifications')}</h2><button onClick={()=>setNotificationOpen(false)} className="rounded-lg px-3 py-2 text-sm text-faint hover:bg-muted">{monitorText(language,'Close','Fermer')}</button></div><p className="mb-3 text-xs text-faint">{monitorText(language,'Recent company activity and alerts. Refreshed when opened and every 30 seconds.','Activité récente et alertes de l’entreprise. Actualisées à l’ouverture et toutes les 30 secondes.')}</p>{notificationBusy&&<p className="mb-2 text-xs text-faint">{monitorText(language,'Checking for updates…','Recherche des mises à jour…')}</p>}<div className="divide-y divide-line">
      {alertPrefs.stock && overview?.stock.outOfStock.map(product=><button key={`notice-out-${product.id}`} onClick={()=>{setMobileTab('products');setProductSearch(product.name);setNotificationOpen(false);}} className="flex w-full items-start gap-3 py-3 text-left"><AlertTriangle size={17} className="mt-0.5 shrink-0 text-bad-text"/><span className="min-w-0 flex-1"><b className="block text-sm text-ink">{monitorText(language,'Out of stock','Rupture de stock')} · {product.name}</b><small className="text-xs text-faint">{monitorText(language,'Available','Disponible')}: {product.quantity} {product.unit}</small></span></button>)}
      {alertPrefs.stock && overview?.stock.lowStock.map(product=><button key={`notice-low-${product.id}`} onClick={()=>{setMobileTab('products');setProductSearch(product.name);setNotificationOpen(false);}} className="flex w-full items-start gap-3 py-3 text-left"><AlertTriangle size={17} className="mt-0.5 shrink-0 text-warn-text"/><span className="min-w-0 flex-1"><b className="block text-sm text-ink">{monitorText(language,'Low stock','Stock faible')} · {product.name}</b><small className="text-xs text-faint">{product.quantity} / {product.minimumStock} {product.unit}</small></span></button>)}
      {alertPrefs.voids && notificationSales.filter(sale=>sale.status==='CANCELLED').slice(0,10).map(sale=><button key={`notice-void-${sale.id}`} onClick={()=>{setDetailSale(sale);setNotificationOpen(false);}} className="flex w-full items-start gap-3 py-3 text-left"><AlertTriangle size={17} className="mt-0.5 shrink-0 text-warn-text"/><span className="min-w-0 flex-1"><b className="block text-sm text-ink">{monitorText(language,'Sale cancelled','Vente annulée')} · {sale.receiptNumber}</b><small className="text-xs text-faint">{sale.cashier} · {money(sale.total)} · {dateTime(sale.soldAt)}</small></span></button>)}
      {notificationSales.filter(sale=>sale.status!=='CANCELLED').slice(0,10).map(sale=><button key={`notice-sale-${sale.id}`} onClick={()=>{setDetailSale(sale);setNotificationOpen(false);}} className="flex w-full items-start gap-3 py-3 text-left"><ShoppingBag size={17} className="mt-0.5 shrink-0 text-brand"/><span className="min-w-0 flex-1"><b className="block text-sm text-ink">{monitorText(language,'Sale recorded','Vente enregistrée')} · {sale.receiptNumber}</b><small className="text-xs text-faint">{sale.cashier} · {money(sale.total)} · {dateTime(sale.soldAt)}</small></span></button>)}
      {notificationMovements.slice(0,15).map(move=><button key={`movement-${move.id}`} onClick={()=>{const p=inventory?.products.find(x=>x.name===move.productName);if(p)setDetailProduct(p);else{setProductSearch(move.productName);setMobileTab('products');}setNotificationOpen(false);}} className="flex w-full items-start gap-3 py-3 text-left"><Boxes size={17} className="mt-0.5 shrink-0 text-ok-text"/><span className="min-w-0 flex-1"><b className="block text-sm text-ink">{monitorText(language,move.quantity>=0?'Stock received':'Stock removed',move.quantity>=0?'Stock reçu':'Stock retiré')} · {move.productName}</b><small className="text-xs text-faint">{move.userName||monitorText(language,'Staff','Personnel')} · {dateTime(move.createdAt)}</small></span></button>)}
      {(!notificationBusy && (!alertPrefs.stock || !overview || (overview.stock.lowStock.length===0 && overview.stock.outOfStock.length===0)) && (!alertPrefs.voids || !notificationSales.some(sale=>sale.status==='CANCELLED')) && notificationSales.length===0 && notificationMovements.length===0) && <p className="py-8 text-center text-sm text-faint">{monitorText(language,'No cloud updates or active alerts yet. The list will fill when new data synchronizes.','Aucune mise à jour ni alerte active pour le moment. La liste se remplira après la synchronisation de nouvelles données.')}</p>}
    </div></section></div>}
    <div className="flex items-start gap-2 rounded-lg border border-brand/20 bg-brand-soft p-3 text-xs leading-5 text-brand"><Cloud className="mt-0.5 h-4 w-4 shrink-0" />{monitorText(language,'This page shows sales that have reached StockFlow Cloud. The shop computer needs internet access and working cloud sync for new sales to appear.','Cette page affiche les ventes reçues par StockFlow Cloud. L’ordinateur du magasin doit avoir Internet et une synchronisation cloud active pour afficher les nouvelles ventes.')}</div>
    {error && <div role="alert" className="rounded border border-bad/30 bg-bad-soft p-3 text-xs text-bad-text">{monitorErrorText(error,language)}</div>}
    <div className={mobileTab === 'dashboard' ? 'space-y-4' : 'hidden'}>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3"><Metric label={monitorText(language,'Sales recorded','Ventes enregistrées')} value={summary.count.toLocaleString()} note={`${summary.cancelled} ${monitorText(language,'cancelled','annulées')}`} icon={<ShoppingBag />} /><Metric label={monitorText(language,'Completed sales','Ventes réalisées')} value={money(summary.completed)} note={monitorText(language,'Paid and credit sales','Ventes payées et à crédit')} icon={<WalletCards />} /><Metric label={monitorText(language,'Estimated profit','Bénéfice estimé')} value={money(summary.profit)} note={monitorText(language,'Completed sales less recorded cost','Ventes réalisées moins le coût enregistré')} icon={<TrendingUp />} /></div>
    <Card title={monitorText(language,'Today at a glance','Résumé du jour')} bodyClass="p-3"><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[monitorText(language,'Sales','Ventes'),dailySnapshot?.today.summary.count??0],[monitorText(language,'Revenue','Chiffre d’affaires'),money(dailySnapshot?.today.summary.completed??0)],[monitorText(language,'Profit','Bénéfice'),money(dailySnapshot?.today.summary.profit??0)],[monitorText(language,'Vs yesterday','Vs hier'),dailySnapshot?`${deltaPercent(dailySnapshot.today.summary.completed,dailySnapshot.yesterday.summary.completed)}%`:'—']].map(([label,value])=><div key={String(label)} className="rounded-lg bg-muted/50 p-3"><small className="block text-[11px] text-faint">{label}</small><b className="mt-1 block truncate text-base text-ink">{snapshotBusy&&!dailySnapshot?'…':value}</b></div>)}</div><div className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg border border-line p-3"><span className="text-faint">{monitorText(language,'Same day last week','Même jour la semaine dernière')}</span><b className="mt-1 block">{dailySnapshot?`${money(dailySnapshot.lastWeek.summary.completed)} · ${dailySnapshot.lastWeek.summary.count} ${monitorText(language,'sales','ventes')}`:monitorText(language,'Loading…','Chargement…')}</b></div><div className="rounded-lg border border-line p-3"><span className="text-faint">{monitorText(language,'Yesterday','Hier')}</span><b className="mt-1 block">{dailySnapshot?`${money(dailySnapshot.yesterday.summary.completed)} · ${dailySnapshot.yesterday.summary.count} ${monitorText(language,'sales','ventes')}`:monitorText(language,'Loading…','Chargement…')}</b></div></div><div className="mt-3 flex flex-wrap gap-2">{dailySnapshot?.today.paymentBreakdown.map(method=><div key={method.paymentMethod} className="flex-1 rounded-lg border border-line p-3"><small className="text-faint">{methodName(method.paymentMethod,language)}</small><b className="mt-1 block text-sm">{money(method.total)}</b></div>)}</div></Card>
    <Card title={monitorText(language,'Recent activity','Activité récente')} bodyClass="p-3"><div className="divide-y divide-line">{activityFeed.map(item=>item.kind==='sale'?<button key={`sale-${item.id}`} onClick={()=>setDetailSale(item.sale)} className="flex w-full items-start gap-3 py-3 text-left"><ShoppingBag size={17} className="mt-0.5 shrink-0 text-brand"/><span className="min-w-0 flex-1"><b className="block truncate text-sm text-ink">{item.sale.status==='CANCELLED'?monitorText(language,'Sale cancelled','Vente annulée'):`${monitorText(language,'Sale','Vente')} · ${item.sale.receiptNumber}`}</b><small className="text-xs text-faint">{item.sale.cashier} · {money(item.sale.total)} · {dateTime(item.at)}</small></span></button>:<button key={`movement-${item.id}`} onClick={()=>{const product=inventory?.products.find(p=>p.name===item.movement.productName);if(product)setDetailProduct(product);else{setMobileTab('products');setProductSearch(item.movement.productName);}}} className="flex w-full items-start gap-3 py-3 text-left"><Boxes size={17} className="mt-0.5 shrink-0 text-ok-text"/><span className="min-w-0 flex-1"><b className="block truncate text-sm text-ink">{movementName(item.movement.type,language)} · {item.movement.productName}</b><small className="text-xs text-faint">{item.movement.userName||monitorText(language,'Staff','Personnel')} · {dateTime(item.at)}</small></span><b className="text-xs">{item.movement.quantity>0?'+':''}{item.movement.quantity}</b></button>)}{!activityFeed.length&&<p className="py-4 text-sm text-faint">{monitorText(language,'No recent cloud activity available.','Aucune activité cloud récente.')}</p>}</div></Card>
    <Card title={<div className="flex items-center gap-2"><Bell size={16} className="text-brand"/><span>{monitorText(language,'Important alerts','Alertes importantes')}</span></div>} actions={<button type="button" aria-label={monitorText(language,'Alert preferences','Préférences des alertes')} onClick={()=>setAlertSettingsOpen((v)=>!v)} className="rounded-lg p-2 text-faint hover:bg-muted"><Settings2 size={17}/></button>} bodyClass="p-3">
      {alertSettingsOpen && <div className="mb-3 grid gap-2 rounded-lg bg-muted/50 p-3 text-xs sm:grid-cols-3">
        {([{key:'stock',label:monitorText(language,'Low and out of stock','Stock faible et rupture')},{key:'voids',label:monitorText(language,'Cancelled sales','Ventes annulées')},{key:'cloud',label:monitorText(language,'Cloud connection errors','Erreurs de connexion cloud')}] as const).map(({key,label})=><label key={key} className="flex items-center gap-2"><input type="checkbox" checked={alertPrefs[key]} onChange={()=>saveAlertPrefs(key)}/>{label}</label>)}
        <p className="text-[10px] text-faint sm:col-span-3">{monitorText(language,'Preferences are saved on this phone. Expiry and discount alerts will appear when the cloud monitor provides those details.','Les préférences sont enregistrées sur ce téléphone. Les alertes d’expiration et de remise seront disponibles lorsque ces informations seront synchronisées.')}</p>
      </div>}
      <div className="divide-y divide-line">
        {alertPrefs.stock && overview?.stock.outOfStock.map((p)=><button key={`out-${p.id}`} onClick={()=>setDetailProduct(p)} className="flex w-full items-center gap-3 py-3 text-left"><AlertTriangle size={17} className="shrink-0 text-bad-text"/><span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name} · {monitorText(language,'out of stock','en rupture de stock')}</span><span className="text-xs font-semibold text-brand">{monitorText(language,'View','Voir')}</span></button>)}
        {alertPrefs.stock && overview?.stock.lowStock.map((p)=><button key={`low-${p.id}`} onClick={()=>setDetailProduct(p)} className="flex w-full items-center gap-3 py-3 text-left"><AlertTriangle size={17} className="shrink-0 text-warn-text"/><span className="min-w-0 flex-1 truncate text-sm font-medium">{p.name}: {monitorText(language,'low stock','stock faible')} ({p.quantity} {p.unit})</span><span className="text-xs font-semibold text-brand">{monitorText(language,'View','Voir')}</span></button>)}
        {alertPrefs.voids && transactions.filter((sale)=>sale.status==='CANCELLED').slice(0,5).map((sale)=><button key={`void-${sale.id}`} onClick={()=>{setQuery(sale.receiptNumber);setSearch(sale.receiptNumber);setMobileTab('sales');}} className="flex w-full items-center gap-3 py-3 text-left"><AlertTriangle size={17} className="shrink-0 text-warn-text"/><span className="min-w-0 flex-1 truncate text-sm font-medium">{monitorText(language,'Cancelled sale','Vente annulée')} · {sale.receiptNumber}</span><span className="text-xs font-semibold text-brand">{monitorText(language,'Review','Examiner')}</span></button>)}
        {alertPrefs.cloud && error && <div role="alert" className="flex items-center gap-3 py-3 text-sm"><Cloud size={17} className="shrink-0 text-bad-text"/><span>{monitorErrorText(error,language)}</span></div>}
        {(!alertPrefs.stock || !overview || (overview.stock.lowStockCount===0 && overview.stock.outOfStockCount===0)) && (!alertPrefs.voids || !transactions.some((sale)=>sale.status==='CANCELLED')) && !(alertPrefs.cloud && error) && <p className="py-3 text-sm text-faint">{monitorText(language,'No active alerts for the monitored data.','Aucune alerte active pour les données surveillées.')}</p>}
      </div>
    </Card>
    {overview && <div className="grid gap-3 lg:grid-cols-2"><StockOverview stock={overview.stock} language={language} /><CashOverview cash={overview.cash} language={language} /></div>}
    </div>
    <section className={mobileTab === 'products' ? 'space-y-3' : 'hidden'} aria-label={monitorText(language,'Live inventory','Inventaire en direct')}>
      <div><h2 className="font-display text-xl font-bold text-ink">{monitorText(language,'Live inventory','Inventaire en direct')}</h2><p className="mt-1 text-xs text-faint">{monitorText(language,'Current product quantities and stock changes synchronized to the cloud.','Quantités actuelles des produits et mouvements de stock synchronisés avec le cloud.')}</p></div>
      {inventory && <div className="grid gap-3 sm:grid-cols-3"><Metric label={monitorText(language,'Products tracked','Produits suivis')} value={inventory.productCount.toLocaleString()} note={monitorText(language,'Active products in the shop','Produits actifs du magasin')} icon={<Boxes />} /><Metric label={monitorText(language,'Stock received','Stock reçu')} value={inventory.movementTotals.received.toLocaleString()} note={`${inventory.movementTotals.count} ${monitorText(language,'movements in selected period','mouvements sur la période sélectionnée')}`} icon={<ArrowDownToLine />} /><Metric label={monitorText(language,'Stock issued / removed','Stock sorti / retiré')} value={inventory.movementTotals.removed.toLocaleString()} note={monitorText(language,'Sales, write-offs and other outflows','Ventes, pertes et autres sorties')} icon={<ArrowUpFromLine />} /></div>}
      <div className="grid gap-3 xl:grid-cols-2">
        <Card title={<div><span className="text-sm">{monitorText(language,'All products','Tous les produits')}</span><span className="mt-1 block text-[11px] font-normal text-faint">{monitorText(language,'Latest synchronized stock','Stock synchronisé le plus récent')} · {inventory?.products.length ?? 0} {monitorText(language,'of','sur')} {inventory?.productCount ?? '—'} {monitorText(language,'loaded','chargés')}</span></div>} actions={<label className="flex h-9 items-center gap-2 rounded border border-line px-2"><Search size={14} className="text-faint" /><input aria-label={monitorText(language,'Search products or scan barcode','Rechercher un produit ou scanner un code-barres')} className="w-36 bg-transparent text-xs outline-none sm:w-48" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){setDebouncedProductSearch(productSearch.trim());const q=productSearch.trim().toLowerCase();const p=inventory?.products.find(x=>x.barcode?.toLowerCase()===q||x.sku.toLowerCase()===q);if(p)setDetailProduct(p);}}} placeholder={monitorText(language,'Search name or scan barcode','Rechercher un nom ou scanner un code-barres')} /></label>} bodyClass="p-0">
          {!inventory ? <div className="p-5 text-sm text-faint">{monitorText(language,'Loading synchronized inventory…','Chargement de l’inventaire synchronisé…')}</div> : <div className="max-h-[420px] overflow-auto">
            <div className="divide-y divide-line md:hidden">{inventory.products.filter((p) => `${p.name} ${p.sku} ${p.barcode||''}`.toLowerCase().includes(productSearch.trim().toLowerCase())).map((product) => <button type="button" key={product.id} onClick={()=>setDetailProduct(product)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/50"><div className="min-w-0"><div className="truncate text-sm font-semibold text-ink">{product.name}</div><div className="truncate text-[11px] text-faint">{product.barcode || product.sku || monitorText(language,'No barcode','Aucun code-barres')} · min {product.minimumStock} {product.unit}</div><div className="mt-0.5 text-[11px] font-semibold text-brand">{money(product.sellingPrice)}</div></div><div className={`shrink-0 text-right font-semibold ${product.quantity <= product.minimumStock ? 'text-warn-text' : 'text-ink'}`}>{product.quantity.toLocaleString()} <span className="text-xs font-normal text-faint">{product.unit}</span></div></button>)}</div>
            <table className="tbl hidden md:table"><thead><tr><th>{monitorText(language,'Product','Produit')}</th><th>SKU</th><th>{monitorText(language,'Barcode','Code-barres')}</th><th className="r">{monitorText(language,'Price','Prix')}</th><th className="r">{monitorText(language,'Available','Disponible')}</th><th className="r">{monitorText(language,'Minimum','Minimum')}</th><th>{monitorText(language,'Last updated','Mis à jour')}</th></tr></thead><tbody>{inventory.products.filter((p) => `${p.name} ${p.sku} ${p.barcode}`.toLowerCase().includes(productSearch.trim().toLowerCase())).map((product) => <tr key={product.id}><td className="font-medium text-ink">{product.name}</td><td className="font-mono text-xs text-faint">{product.sku || '—'}</td><td className="font-mono text-xs text-faint">{product.barcode || '—'}</td><td className="r">{money(product.sellingPrice)}</td><td className={`r font-semibold ${product.quantity <= product.minimumStock ? 'text-warn-text' : ''}`}>{product.quantity.toLocaleString()} {product.unit}</td><td className="r text-faint">{product.minimumStock.toLocaleString()} {product.unit}</td><td className="text-xs text-faint">{product.updatedAt ? dateTime(product.updatedAt) : '—'}</td></tr>)}</tbody></table>
            {inventory.products.length === 0 && <div className="p-5 text-sm text-faint">{productSearch.trim() ? monitorText(language,'No products match this search.','Aucun produit ne correspond à cette recherche.') : monitorText(language,'No synchronized products yet.','Aucun produit synchronisé pour le moment.')}</div>}
            {productNextOffset !== null && <div className="border-t border-line p-3 text-center"><Button size="sm" variant="secondary" loading={inventoryBusy} onClick={() => void fetchInventory(false, null, false, productNextOffset, true, true)}>{monitorText(language,'Load more products','Charger plus de produits')}</Button></div>}
          </div>}
        </Card>
        <Card title={<div><span className="text-sm">{monitorText(language,'Stock in and out','Entrées et sorties de stock')}</span><span className="mt-1 block text-[11px] font-normal text-faint">{monitorText(language,'Movement history for the selected dates','Historique des mouvements pour les dates sélectionnées')}</span></div>} bodyClass="p-0">
          <div className="flex flex-wrap gap-2 border-b border-line p-3"><label className="flex h-9 items-center gap-2 rounded border border-line px-2 text-[11px] text-faint"><CalendarDays size={13} />{monitorText(language,'From','Du')}<Input aria-label={monitorText(language,'From date','Date de début')} className="h-7 w-32 border-0 px-1" type="date" value={inventoryFrom} max={inventoryTo} onChange={(e) => { setInventoryCursor(null); setInventoryFrom(e.target.value); }} /></label><label className="flex h-9 items-center gap-2 rounded border border-line px-2 text-[11px] text-faint"><CalendarDays size={13} />{monitorText(language,'To','Au')}<Input aria-label={monitorText(language,'To date','Date de fin')} className="h-7 w-32 border-0 px-1" type="date" value={inventoryTo} min={inventoryFrom} max={localDay(new Date())} onChange={(e) => { setInventoryCursor(null); setInventoryTo(e.target.value); }} /></label></div>
          {!inventory ? <div className="p-5 text-sm text-faint">{monitorText(language,'Loading movements…','Chargement des mouvements…')}</div> : <><div className="max-h-[360px] divide-y divide-line overflow-auto">{inventory.movements.map((movement) => <div key={movement.id} className="flex items-start justify-between gap-3 px-4 py-3"><div className="min-w-0"><div className="truncate text-sm font-medium text-ink">{movement.productName}</div><div className="mt-0.5 text-[11px] text-faint">{dateTime(movement.createdAt)}{movement.userName ? ` · ${movement.userName}` : ''}{movement.reason ? ` · ${movement.reason}` : ''}</div></div><div className={`shrink-0 text-right text-sm font-semibold ${movement.quantity >= 0 ? 'text-ok-text' : 'text-bad-text'}`}>{movement.quantity > 0 ? '+' : ''}{movement.quantity.toLocaleString()}<div className="text-[10px] font-normal text-faint">{movementName(movement.type,language)}</div></div></div>)}{inventory.movements.length === 0 && <div className="p-5 text-sm text-faint">{monitorText(language,'No stock changes in this period.','Aucun mouvement de stock sur cette période.')}</div>}</div>{inventoryCursor && <div className="border-t border-line p-3 text-center"><Button size="sm" variant="secondary" loading={inventoryBusy} onClick={() => void fetchInventory(false, inventoryCursor, true, 0, false, false, true)}>{monitorText(language,'Load more movements','Charger plus de mouvements')}</Button></div>}</>}
        </Card>
      </div>
    </section>
    <div className={mobileTab === 'sales' ? '' : 'hidden'}><Card title={<div><span className="text-sm">{monitorText(language,'Sales transactions','Transactions de vente')}</span><span className="mt-1 block text-[11px] font-normal text-faint">{monitorText(language,'Receipts, items, payment methods, cashiers and profit','Reçus, articles, modes de paiement, caissiers et bénéfices')}</span></div>} actions={<div className="flex flex-wrap items-center justify-end gap-2"><span className="hidden text-[10px] text-faint sm:inline-flex sm:items-center sm:gap-1"><Clock3 size={12} />{updatedAt ? `${monitorText(language,'Updated','Mis à jour')} ${dateTime(updatedAt)}` : monitorText(language,'Waiting for data','En attente des données')}</span><Button size="sm" variant="secondary" disabled={busy} onClick={() => void printReport()} icon={<ArrowDownToLine size={14} />}>{monitorText(language,'Print / Save report','Imprimer / Enregistrer le rapport')}</Button></div>} bodyClass="p-0">
      <div className="flex flex-wrap gap-2 border-b border-line p-3"><label className="flex h-9 items-center gap-2 rounded border border-line-strong px-2 text-[11px] text-faint"><CalendarDays size={14} />{monitorText(language,'From','Du')}<Input aria-label={monitorText(language,'From date','Date de début')} className="h-7 w-32 border-0 px-1" type="date" value={from} max={to || localDay(new Date())} onChange={(e) => setFrom(e.target.value)} /></label><label className="flex h-9 items-center gap-2 rounded border border-line-strong px-2 text-[11px] text-faint"><CalendarDays size={14} />{monitorText(language,'To','Au')}<Input aria-label={monitorText(language,'To date','Date de fin')} className="h-7 w-32 border-0 px-1" type="date" value={to} min={from} max={localDay(new Date())} onChange={(e) => setTo(e.target.value)} /></label><select aria-label={monitorText(language,'Payment method filter','Filtre par mode de paiement')} className="h-9 rounded border border-line-strong bg-surface px-2 text-xs text-body" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}><option value="">{monitorText(language,'All payment methods','Tous les modes de paiement')}</option><option value="CASH">{monitorText(language,'Cash','Espèces')}</option><option value="MOBILE_MONEY">Mobile Money</option><option value="ORANGE_MONEY">Orange Money</option><option value="CARD">{monitorText(language,'Card','Carte')}</option><option value="OTHER">{monitorText(language,'Other','Autre')}</option></select><label className="flex h-9 min-w-[190px] flex-1 items-center gap-2 rounded border border-line-strong px-2 text-faint"><Search size={14} /><input aria-label={monitorText(language,'Search sales','Rechercher des ventes')} className="w-full bg-transparent text-xs text-ink outline-none" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={monitorText(language,'Search receipts, cashiers or items','Rechercher un reçu, un caissier ou un article')} /></label><button className="px-2 text-[11px] font-semibold text-brand" onClick={() => { setFrom(''); setTo(''); }}>{monitorText(language,'All dates','Toutes les dates')}</button></div>
      <div className="hidden overflow-x-auto md:block"><table className="tbl min-w-[850px]"><thead><tr><th>{monitorText(language,'Receipt / date','Reçu / date')}</th><th>{monitorText(language,'Cashier / customer','Caissier / client')}</th><th>{monitorText(language,'Items','Articles')}</th><th>{monitorText(language,'Payment','Paiement')}</th><th>{monitorText(language,'Status','Statut')}</th><th className="r">{monitorText(language,'Total','Total')}</th><th className="r">{monitorText(language,'Profit','Bénéfice')}</th></tr></thead><tbody>{transactions.map((sale) => <DesktopSale key={sale.id} sale={sale} language={language} onPrint={() => { setPrint({ kind: 'receipt', sale }); window.setTimeout(() => window.print(), 120); }} />)}{!busy && !transactions.length && <tr><td colSpan={7} className="p-8 text-center text-sm text-faint">{monitorText(language,'No synced sales found for these filters.','Aucune vente synchronisée pour ces filtres.')}</td></tr>}</tbody></table></div>
      <div className="divide-y divide-line md:hidden">{transactions.map((sale) => <PhoneSale key={sale.id} sale={sale} language={language} onPrint={() => { setPrint({ kind: 'receipt', sale }); window.setTimeout(() => window.print(), 120); }} />)}{!busy && !transactions.length && <div className="p-8 text-center text-sm text-faint">{monitorText(language,'No synced sales found for these filters.','Aucune vente synchronisée pour ces filtres.')}</div>}</div>
      <div className="flex items-center justify-between gap-2 p-3 text-[10px] text-faint"><span>{transactions.length} {monitorText(language,'loaded','chargées')} · {updatedAt ? `${monitorText(language,'Updated','Mis à jour')} ${dateTime(updatedAt)}` : monitorText(language,'Not refreshed yet','Pas encore actualisé')}</span>{nextCursor && <Button size="sm" variant="secondary" disabled={busy} loading={busy} onClick={() => void fetchPage(nextCursor, true)}>{monitorText(language,'Load more','Charger plus')}</Button>}</div>
    </Card></div>
    <div className={mobileTab === 'reports' ? 'space-y-4' : 'hidden'}>
    <Card title={monitorText(language,'Totals by payment method','Totaux par mode de paiement')} bodyClass="p-3"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{paymentBreakdown.map((item) => <div key={item.paymentMethod} className="rounded border border-line p-3"><div className="text-[11px] text-faint">{methodName(item.paymentMethod,language)} · {item.count} {monitorText(language,'sale(s)','vente(s)')}</div><b className="mt-1 block text-base text-ink">{money(item.total)}</b></div>)}{!paymentBreakdown.length && <span className="text-xs text-faint">{monitorText(language,'No completed sales for these filters.','Aucune vente réalisée pour ces filtres.')}</span>}</div></Card>
    {overview && <div className="grid gap-3 lg:grid-cols-2"><StockOverview stock={overview.stock} language={language} /><CashOverview cash={overview.cash} language={language} /></div>}
    </div>
    <nav className="company-monitor-tabs" aria-label={monitorText(language,'Company sections','Rubriques de l’entreprise')}>{([{id:'dashboard',label:monitorText(language,'Dashboard','Tableau de bord'),Icon:LayoutDashboard},{id:'products',label:monitorText(language,'Products','Produits'),Icon:Package},{id:'sales',label:monitorText(language,'Sales','Ventes'),Icon:ShoppingBag},{id:'reports',label:monitorText(language,'Reports','Rapports'),Icon:BarChart3}] as const).map(({id,label,Icon})=><button key={id} type="button" aria-current={mobileTab===id?'page':undefined} className={mobileTab===id?'active':''} onClick={()=>setMobileTab(id)}><Icon size={20}/><span>{label}</span></button>)}</nav>
    {(detailSale || detailProduct) && <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-3 sm:items-center" onMouseDown={e=>e.target===e.currentTarget&&(setDetailSale(null),setDetailProduct(null))}><section role="dialog" aria-modal="true" className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-modal"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 className="font-display text-lg font-bold text-ink">{detailSale ? `${monitorText(language,'Receipt','Reçu')} ${detailSale.receiptNumber}` : detailProduct?.name}</h2><p className="text-xs text-faint">{detailSale ? `${detailSale.cashier} · ${dateTime(detailSale.soldAt)}` : monitorText(language,'Current synchronized product details','Détails actuels du produit synchronisé')}</p></div><button onClick={()=>{setDetailSale(null);setDetailProduct(null);}} className="rounded-lg px-3 py-2 text-sm text-faint hover:bg-muted">{monitorText(language,'Close','Fermer')}</button></div>{detailSale ? <><div className="mb-3 flex justify-between rounded-lg bg-muted/50 p-3 text-sm"><span>{methodName(detailSale.paymentMethod,language)} · {detailSale.status}</span><b>{money(detailSale.total)}</b></div><div className="divide-y divide-line">{detailSale.items.map((item,i)=><div key={i} className="flex justify-between gap-3 py-3 text-sm"><span>{item.productName}<small className="block text-xs text-faint">{item.quantity} × {money(item.unitPrice)}</small></span><b>{money(item.lineTotal)}</b></div>)}</div><Button variant="secondary" className="mt-4 w-full" onClick={()=>{setPrint({kind:'receipt',sale:detailSale});setDetailSale(null);window.setTimeout(()=>window.print(),120);}} icon={<ArrowDownToLine size={15}/>}>{monitorText(language,'Print / Save receipt','Imprimer / Enregistrer le reçu')}</Button></> : detailProduct && <div className="grid grid-cols-2 gap-3 text-sm">{detailProduct.sellingPrice != null && <div className="rounded-lg bg-muted/50 p-3"><small className="block text-faint">{monitorText(language,'Selling price','Prix de vente')}</small><b>{money(detailProduct.sellingPrice)}</b></div>}<div className="rounded-lg bg-muted/50 p-3"><small className="block text-faint">{monitorText(language,'Available','Disponible')}</small><b>{detailProduct.quantity} {detailProduct.unit}</b></div><div className="rounded-lg bg-muted/50 p-3"><small className="block text-faint">{monitorText(language,'Reorder threshold','Seuil de réapprovisionnement')}</small><b>{detailProduct.minimumStock} {detailProduct.unit}</b></div><div className="col-span-2 text-xs text-faint">SKU: {detailProduct.sku || '—'}{detailProduct.barcode ? ` · ${monitorText(language,'Barcode','Code-barres')}: ${detailProduct.barcode}` : ''}{detailProduct.updatedAt ? ` · ${monitorText(language,'Updated','Mis à jour')} ${dateTime(detailProduct.updatedAt)}` : ''}</div></div>}</section></div>}
    {print && <PrintPortal><PrintableMonitor print={print} language={language} accountName={account.name} summary={summary} paymentBreakdown={paymentBreakdown} from={from} to={to} onClose={() => setPrint(null)} /></PrintPortal>}
  </div>;
}

function StockOverview({ stock, language }: { stock: MonitorOverview['stock']; language: 'en' | 'fr' }) {
  const warnings = [
    ...stock.outOfStock.map((product) => ({ ...product, kind: 'out' as const })),
    ...stock.lowStock.map((product) => ({ ...product, kind: 'low' as const })),
  ].slice(0, 8);
  return <Card title={<div className="flex items-center gap-2"><Boxes size={16} className="text-brand" /><span>{monitorText(language,'Inventory watch','Surveillance du stock')}</span></div>} bodyClass="p-3">
    <div className="mb-3 grid grid-cols-3 gap-2">
      <div className="rounded border border-line bg-muted/30 p-2.5"><small className="block text-[10px] text-faint">{monitorText(language,'Products','Produits')}</small><b className="text-lg text-ink">{stock.productCount}</b></div>
      <div className="rounded border border-warn/30 bg-warn-soft p-2.5"><small className="block text-[10px] text-warn-text">{monitorText(language,'Low stock','Stock faible')}</small><b className="text-lg text-warn-text">{stock.lowStockCount}</b></div>
      <div className="rounded border border-bad/30 bg-bad-soft p-2.5"><small className="block text-[10px] text-bad-text">{monitorText(language,'Out of stock','Rupture de stock')}</small><b className="text-lg text-bad-text">{stock.outOfStockCount}</b></div>
    </div>
    {warnings.length ? <div className="divide-y divide-line">{warnings.map((product) => <div key={product.id} className="flex items-center justify-between gap-3 py-2 text-xs">
      <span className="min-w-0 truncate font-medium text-ink">{product.name}{product.sku && <small className="ml-1.5 text-faint">{product.sku}</small>}</span>
      <span className={`shrink-0 font-semibold ${product.kind === 'out' ? 'text-bad-text' : 'text-warn-text'}`}>{product.kind === 'out' ? monitorText(language,'Out of stock','Rupture de stock') : `${monitorText(language,'Low','Faible')} · ${product.quantity} / ${product.minimumStock}`} {product.unit}</span>
    </div>)}</div> : stock.productCount === 0
      ? <div className="py-3 text-xs text-faint">{monitorText(language,'No inventory has synchronized to the cloud yet.','Aucun stock n’a encore été synchronisé avec le cloud.')}</div>
      : <div className="flex items-center gap-2 py-3 text-xs text-ok-text"><CheckCircle2 size={15} />{monitorText(language,'All synced products are above their stock thresholds.','Tous les produits synchronisés dépassent leur seuil de stock.')}</div>}
    <p className="mt-2 text-[10px] text-faint">{monitorText(language,'Only products synchronized to StockFlow Cloud are included.','Seuls les produits synchronisés avec StockFlow Cloud sont inclus.')}</p>
  </Card>;
}

function CashOverview({ cash, language }: { cash: MonitorOverview['cash']; language: 'en' | 'fr' }) {
  const sessions = cash.recentSessions.slice(0, 8);
  return <Card title={<div className="flex items-center gap-2"><WalletCards size={16} className="text-brand" /><span>{monitorText(language,'Cashier registers','Caisses')}</span><span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand">{cash.openRegisterCount} {monitorText(language,'open','ouvertes')}</span></div>} bodyClass="p-3">
    {sessions.length ? <div className="divide-y divide-line">{sessions.map((session) => {
      const hasDifference = session.status === 'CLOSED' && session.difference !== null && session.difference !== 0;
      return <div key={session.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 text-xs">
        <div className="min-w-[140px] flex-1"><div className="font-semibold text-ink">{session.cashier}</div><div className="mt-0.5 text-[10px] text-faint">{session.status === 'OPEN' ? monitorText(language,'Opened','Ouverte') : monitorText(language,'Closed','Fermée')} · {dateTime(session.status === 'OPEN' ? session.openedAt : session.closedAt || session.openedAt)}</div></div>
        {session.status === 'OPEN' ? <div className="text-right"><div className="font-semibold text-brand">{monitorText(language,'Open','Ouverte')} · {session.salesCount ?? 0} {monitorText(language,'sales','ventes')}</div><div className="mt-0.5 text-[10px] text-faint">{monitorText(language,'Expected cash','Espèces attendues')} {money(session.expectedCash)}</div></div>
          : <div className="text-right"><div className="text-[10px] text-faint">{monitorText(language,'Counted','Compté')} {session.countedCash === null ? '—' : money(session.countedCash)} · {monitorText(language,'Expected','Attendu')} {money(session.expectedCash)}</div><div className={`mt-0.5 font-semibold ${hasDifference ? 'text-warn-text' : session.difference === null ? 'text-faint' : 'text-ok-text'}`}>{hasDifference ? <><AlertTriangle className="mr-1 inline h-3 w-3" />{monitorText(language,'Variance','Écart')} {money(session.difference ?? 0)}</> : session.difference === null ? monitorText(language,'Close-out not available','Clôture indisponible') : monitorText(language,'Balanced','Équilibrée')}</div></div>}
      </div>;
    })}</div> : <div className="flex items-center gap-2 py-4 text-xs text-faint"><CheckCircle2 size={15} />{monitorText(language,'No register sessions have synchronized yet.','Aucune session de caisse n’a encore été synchronisée.')}</div>}
    <p className="mt-2 text-[10px] text-faint">{monitorText(language,'Register activity appears after the shop device synchronizes with the cloud.','L’activité de caisse apparaît après la synchronisation de l’appareil du magasin avec le cloud.')}</p>
  </Card>;
}

function Metric({ label, value, note, icon }: { label: string; value: string; note: string; icon: ReactNode }) {
  return <div className="rounded-lg border border-line bg-surface p-4 shadow-card"><div className="flex items-center gap-2 text-xs text-faint"><span className="grid h-8 w-8 place-items-center rounded bg-brand-soft text-brand">{icon}</span>{label}</div><b className="mt-3 block truncate font-display text-2xl font-bold text-ink">{value}</b><small className="text-[10px] text-faint">{note}</small></div>;
}

function DesktopSale({ sale, language, onPrint }: { sale: MonitorSale; language: 'en' | 'fr'; onPrint: () => void }) {
  const [open, setOpen] = useState(false); const cancelled = sale.status === 'CANCELLED';
  return <><tr onClick={() => setOpen(!open)} className="cursor-pointer"><td><b className="text-brand">{sale.receiptNumber}</b><span className="block text-[10px] text-faint">{dateTime(sale.soldAt)}</span></td><td>{sale.cashier}<span className="block text-[10px] text-faint">{sale.customer || monitorText(language,'Walk-in customer','Client de passage')}</span></td><td>{sale.items.length} {monitorText(language,'line(s)','ligne(s)')}</td><td>{methodName(sale.paymentMethod,language)}</td><td><Status cancelled={cancelled} language={language} /></td><td className="r font-semibold">{money(sale.total)}</td><td className="r font-semibold text-ok-text">{cancelled ? '—' : money(sale.profit)}</td></tr>{open && <tr><td colSpan={7}><SaleItems sale={sale} language={language} onPrint={onPrint} /></td></tr>}</>;
}

function PhoneSale({ sale, language, onPrint }: { sale: MonitorSale; language: 'en' | 'fr'; onPrint: () => void }) {
  const [open, setOpen] = useState(false); const cancelled = sale.status === 'CANCELLED';
  return <div><button className="block w-full p-3 text-left" onClick={() => setOpen(!open)}><span className="flex justify-between gap-2"><b className="text-sm text-brand">{sale.receiptNumber}</b><Status cancelled={cancelled} language={language} /></span><span className="mt-1 block text-[10px] text-faint">{dateTime(sale.soldAt)} · {sale.cashier}</span><span className="mt-2 flex justify-between gap-2 text-xs"><span>{methodName(sale.paymentMethod,language)} · {sale.items.length} {monitorText(language,'line(s)','ligne(s)')}</span><b className="text-ink">{money(sale.total)}</b></span></button>{open && <div className="bg-muted/40 px-3 pb-3"><div className="pb-2 text-[10px] text-faint">{monitorText(language,'Customer','Client')}: {sale.customer || monitorText(language,'Walk-in customer','Client de passage')}</div><SaleItems sale={sale} language={language} onPrint={onPrint} /></div>}</div>;
}

function SaleItems({ sale, language, onPrint }: { sale: MonitorSale; language: 'en' | 'fr'; onPrint: () => void }) {
  return <div className="max-w-2xl rounded border border-line bg-surface p-3"><div className="mb-1 text-xs font-semibold text-ink">{monitorText(language,'Receipt items','Articles du reçu')}</div>{sale.items.map((item, index) => <div key={`${sale.id}-${index}`} className="flex justify-between gap-3 border-t border-line py-2 text-xs"><span>{item.productName}<small className="block text-[10px] text-faint">{item.quantity} × {money(item.unitPrice)}</small></span><b className="text-ink">{money(item.lineTotal)}</b></div>)}<Button size="sm" variant="secondary" className="mt-2" onClick={onPrint}>{monitorText(language,'Print / Save receipt','Imprimer / Enregistrer le reçu')}</Button></div>;
}

function Status({ cancelled, language }: { cancelled: boolean; language: 'en' | 'fr' }) { return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${cancelled ? 'bg-bad-soft text-bad-text' : 'bg-ok-soft text-ok-text'}`}>{cancelled ? monitorText(language,'Cancelled','Annulée') : monitorText(language,'Completed','Terminée')}</span>; }

function PrintableMonitor({ print, language, accountName, summary, paymentBreakdown, from, to, onClose }: { print: NonNullable<CompanyMonitorPrint>; language: 'en' | 'fr'; accountName: string; summary: MonitorResponse['summary']; paymentBreakdown: MonitorResponse['paymentBreakdown']; from: string; to: string; onClose: () => void }) {
  const range = from || to ? `${from || monitorText(language,'Beginning','Début')} ${monitorText(language,'to','au')} ${to || monitorText(language,'Today','Aujourd’hui')}` : monitorText(language,'All dates','Toutes les dates');
  const reportSummary = print.kind === 'report' ? print.summary : summary;
  const reportPayment = print.kind === 'report' ? print.paymentBreakdown : paymentBreakdown;
  const label = (en: string, fr: string) => monitorText(language,en,fr);
  return <div className="sales-report-print"><div className="print-actions"><button onClick={() => window.print()}>{label('Print / Save PDF','Imprimer / Enregistrer en PDF')}</button><button onClick={onClose}>{label('Close','Fermer')}</button></div><h1>{accountName}</h1>{print.kind === 'receipt' ? <><p>{label('Sales receipt','Reçu de vente')}</p><section><span>{label('Receipt','Reçu')}: <b>{print.sale.receiptNumber}</b></span><span>{label('Date','Date')}: <b>{dateTime(print.sale.soldAt)}</b></span><span>{label('Cashier','Caissier')}: <b>{print.sale.cashier}</b></span><span>{label('Customer','Client')}: <b>{print.sale.customer || label('Walk-in customer','Client de passage')}</b></span></section><table><thead><tr><th>{label('Item','Article')}</th><th>{label('Qty','Qté')}</th><th>{label('Unit price','Prix unitaire')}</th><th>{label('Total','Total')}</th></tr></thead><tbody>{print.sale.items.map((item, index) => <tr key={index}><td>{item.productName}</td><td>{item.quantity}</td><td>{money(item.unitPrice)}</td><td>{money(item.lineTotal)}</td></tr>)}</tbody></table><section><b>{methodName(print.sale.paymentMethod,language)} · {label(print.sale.status,print.sale.status==='CANCELLED'?'ANNULÉE':'TERMINÉE')}</b><b>{label('Total','Total')}: {money(print.sale.total)}</b></section></> : <><p>{label('Sales report','Rapport des ventes')} · {range} · {label('Generated','Généré')} {dateTime(new Date())}</p><section><span>{label('Sales','Ventes')}: <b>{reportSummary.count}</b></span><span>{label('Completed total','Total des ventes réalisées')}: <b>{money(reportSummary.completed)}</b></span><span>{label('Estimated profit','Bénéfice estimé')}: <b>{money(reportSummary.profit)}</b></span><span>{label('Cancelled','Annulées')}: <b>{reportSummary.cancelled}</b></span></section><h2>{label('Payment totals','Totaux par mode de paiement')}</h2><table><thead><tr><th>{label('Method','Mode')}</th><th>{label('Sales','Ventes')}</th><th>{label('Total','Total')}</th></tr></thead><tbody>{reportPayment.map((item) => <tr key={item.paymentMethod}><td>{methodName(item.paymentMethod,language)}</td><td>{item.count}</td><td>{money(item.total)}</td></tr>)}</tbody></table><h2>{label('Transactions','Transactions')} ({print.rows.length})</h2><table><thead><tr><th>{label('Receipt / date','Reçu / date')}</th><th>{label('Cashier','Caissier')}</th><th>{label('Payment','Paiement')}</th><th>{label('Status','Statut')}</th><th>{label('Total','Total')}</th><th>{label('Profit','Bénéfice')}</th></tr></thead><tbody>{print.rows.map((sale) => <tr key={sale.id}><td>{sale.receiptNumber}<small>{dateTime(sale.soldAt)}</small></td><td>{sale.cashier}</td><td>{methodName(sale.paymentMethod,language)}</td><td>{label(sale.status,sale.status==='CANCELLED'?'ANNULÉE':'TERMINÉE')}</td><td>{money(sale.total)}</td><td>{sale.status === 'CANCELLED' ? '—' : money(sale.profit)}</td></tr>)}</tbody></table></>}</div>;
}

type CompanyMonitorPrint = { kind: 'receipt'; sale: MonitorSale } | { kind: 'report'; rows: MonitorSale[]; summary: MonitorResponse['summary']; paymentBreakdown: MonitorResponse['paymentBreakdown'] };
