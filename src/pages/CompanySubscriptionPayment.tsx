import { CheckCircle2, Crown, LoaderCircle, ShieldCheck, Smartphone, X, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getMonitorSubscriptionPayment, startMonitorSubscriptionPayment, type MonitorBillingPeriod, type MonitorPaymentProvider } from '../cloud/company-monitor';

type Language = 'en' | 'fr';
const text = (language: Language, en: string, fr: string) => language === 'fr' ? fr : en;
const PRICE_MONTH = 3900;
const PRICE_QUARTER = 10000;
const POLL_MS = 12_000;
const MAX_WAIT_MS = 3 * 60_000;
const PENDING_KEY = 'stockflow.company-monitor.pending-subscription-payment';

export function CompanySubscriptionPayment({ language, onClose }: { language: Language; onClose: () => void }) {
  const [provider, setProvider] = useState<MonitorPaymentProvider>('MTN_MOMO');
  const [period, setPeriod] = useState<MonitorBillingPeriod>('MONTHLY');
  const [phone, setPhone] = useState('');
  const [reference, setReference] = useState(() => sessionStorage.getItem(PENDING_KEY) || '');
  const [hint, setHint] = useState('');
  const [step, setStep] = useState<'form' | 'starting' | 'waiting' | 'success' | 'failed'>('form');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const checkInFlight = useRef(false);
  const amount = period === 'MONTHLY' ? PRICE_MONTH : PRICE_QUARTER;

  useEffect(() => {
    if (!reference || step !== 'form') return;
    setStep('waiting');
    setHint(text(language, 'A previous payment is still being checked. Approve it on your phone; do not start another payment.', 'Un paiement précédent est encore en cours de vérification. Validez-le sur votre téléphone ; ne démarrez pas un autre paiement.'));
  }, [reference, step, language]);

  const checkPayment = async () => {
    if (!reference || checkInFlight.current) return;
    checkInFlight.current = true;
    setChecking(true);
    try {
      const result = await getMonitorSubscriptionPayment(reference);
      setError('');
      if (result.status === 'ACTIVE') {
        setExpiresAt(result.expiresAt);
        sessionStorage.removeItem(PENDING_KEY);
        setStep('success');
      } else if (result.status === 'FAILED') {
        sessionStorage.removeItem(PENDING_KEY);
        setError(text(language, 'The payment was declined or expired. You can try again.', 'Le paiement a été refusé ou a expiré. Vous pouvez réessayer.'));
        setStep('failed');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : text(language, 'Could not check the payment right now.', 'Impossible de vérifier le paiement pour le moment.'));
    } finally {
      checkInFlight.current = false;
      setChecking(false);
    }
  };

  useEffect(() => {
    if (step !== 'waiting' || !reference) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - started >= MAX_WAIT_MS) {
        setTimedOut(true);
        window.clearInterval(timer);
        return;
      }
      void checkPayment();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [step, reference]);

  const start = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(''); setStep('starting');
    try {
      const result = await startMonitorSubscriptionPayment({ provider, phone, billingPeriod: period });
      setReference(result.reference);
      sessionStorage.setItem(PENDING_KEY, result.reference);
      setHint(result.message);
      setTimedOut(false);
      setStep('waiting');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : text(language, 'Could not start the payment. Please try again.', 'Impossible de démarrer le paiement. Veuillez réessayer.'));
      setStep('form');
    }
  };

  const returnToForm = () => { setReference(''); setHint(''); setTimedOut(false); setError(''); setStep('form'); };

  return <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && step !== 'waiting' && onClose()}>
    <section role="dialog" aria-modal="true" aria-labelledby="subscription-payment-title" className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-line bg-surface p-5 shadow-modal sm:rounded-2xl sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div><div className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand"><Crown size={14}/>{text(language, 'StockFlow Premium', 'StockFlow Premium')}</div><h2 id="subscription-payment-title" className="font-display text-xl font-bold text-ink">{text(language, 'Subscribe from your phone', 'Abonnez-vous depuis votre téléphone')}</h2></div>
        {step !== 'waiting' && <button type="button" aria-label={text(language, 'Close', 'Fermer')} onClick={onClose} className="rounded-lg p-2 text-faint hover:bg-muted"><X size={18}/></button>}
      </div>

      {(step === 'form' || step === 'starting') && <form onSubmit={start} className="space-y-5">
        <p className="text-sm leading-5 text-faint">{text(language, 'Choose a plan and approve the MTN MoMo or Orange Money request on your phone. After Fapshi confirms payment, Premium is assigned to this shop’s main computer.', 'Choisissez une formule et validez la demande MTN MoMo ou Orange Money sur votre téléphone. Après confirmation par Fapshi, Premium sera activé sur l’ordinateur principal de cette boutique.')}</p>
        <div className="grid grid-cols-2 gap-3">
          {([{ id: 'MONTHLY' as const, title: text(language, '1 month', '1 mois'), price: PRICE_MONTH }, { id: 'QUARTERLY' as const, title: text(language, '3 months', '3 mois'), price: PRICE_QUARTER }] as const).map((plan) => <button key={plan.id} type="button" onClick={() => setPeriod(plan.id)} aria-pressed={period === plan.id} className={`rounded-xl border p-4 text-left transition ${period === plan.id ? 'border-brand bg-brand-soft ring-2 ring-brand/20' : 'border-line hover:border-brand/50'}`}>
            <span className="block text-sm font-semibold text-ink">{plan.title}</span><span className="mt-1 block text-lg font-bold text-ink">{plan.price.toLocaleString()} FCFA</span>{plan.id === 'QUARTERLY' && <span className="mt-1 block text-xs font-semibold text-ok-text">{text(language, 'Save 15%', 'Économisez 15 %')}</span>}
          </button>)}
        </div>
        <div><label className="mb-2 block text-sm font-medium text-ink">{text(language, 'Payment method', 'Mode de paiement')}</label><div className="grid grid-cols-2 gap-3">
          {([{ id: 'MTN_MOMO' as const, label: 'MTN MoMo', color: 'border-yellow-400 bg-yellow-50' }, { id: 'ORANGE_MONEY' as const, label: 'Orange Money', color: 'border-orange-400 bg-orange-50' }] as const).map((item) => <button type="button" key={item.id} onClick={() => setProvider(item.id)} aria-pressed={provider === item.id} className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-bold text-gray-900 ${item.color} ${provider === item.id ? 'ring-2 ring-brand/40' : 'opacity-70'}`}><Smartphone size={17}/>{item.label}</button>)}
        </div></div>
        <div><label htmlFor="monitor-payment-phone" className="mb-2 block text-sm font-medium text-ink">{text(language, 'Cameroon mobile number', 'Numéro mobile camerounais')}</label><div className="flex"><span className="flex items-center rounded-l-lg border border-r-0 border-line bg-muted px-3 text-sm text-faint">+237</span><input id="monitor-payment-phone" required inputMode="tel" autoComplete="tel-national" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="6 XX XX XX XX" className="min-h-11 w-full rounded-r-lg border border-line px-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"/></div></div>
        {error && <p role="alert" className="rounded-lg border border-bad/30 bg-bad-soft p-3 text-sm text-bad-text">{error}</p>}
        <p className="flex items-start gap-2 text-xs leading-5 text-faint"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-ok"/>{text(language, 'Payment is verified with Fapshi before Premium is activated. The website does not store your mobile-money PIN.', 'Le paiement est vérifié auprès de Fapshi avant l’activation de Premium. Le site ne stocke pas votre code PIN Mobile Money.')}</p>
        <div className="flex gap-3"><button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-lg border border-line px-4 text-sm font-semibold text-ink">{text(language, 'Cancel', 'Annuler')}</button><button type="submit" disabled={step === 'starting' || !phone.trim()} className="inline-flex min-h-11 flex-[2] items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">{step === 'starting' && <LoaderCircle size={16} className="animate-spin"/>}{text(language, `Pay ${amount.toLocaleString()} FCFA`, `Payer ${amount.toLocaleString()} FCFA`)}</button></div>
      </form>}

      {step === 'waiting' && <div className="space-y-5 py-2 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-soft text-brand"><Smartphone size={30}/></div>
        <div><h3 className="font-display text-lg font-bold text-ink">{text(language, 'Approve the request on your phone', 'Validez la demande sur votre téléphone')}</h3><p className="mt-2 text-sm leading-5 text-faint">{hint || text(language, 'Enter your MoMo PIN in the prompt from your operator. Keep this page open while we confirm payment.', 'Saisissez votre code PIN MoMo dans la demande de votre opérateur. Gardez cette page ouverte pendant la confirmation.')}</p></div>
        <p className="break-all rounded-lg bg-muted p-2 font-mono text-xs text-faint">{text(language, 'Payment reference', 'Référence de paiement')}: {reference}</p>
        {error && <p role="alert" className="rounded-lg border border-warn/30 bg-warn-soft p-3 text-left text-sm text-warn-text">{error}</p>}
        {timedOut && <p className="text-sm text-faint">{text(language, 'Confirmation is taking longer than usual. You can keep waiting or check again. Do not start another payment while this one is pending.', 'La confirmation prend plus de temps que prévu. Vous pouvez patienter ou vérifier à nouveau. Ne démarrez pas un autre paiement tant que celui-ci est en attente.')}</p>}
        <div className="flex flex-col gap-2 sm:flex-row"><button type="button" disabled={checking} onClick={() => void checkPayment()} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60">{checking ? <LoaderCircle size={16} className="animate-spin" /> : <WifiOff size={16} />}{text(language, 'Check payment', 'Vérifier le paiement')}</button><button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-lg border border-line px-4 text-sm font-semibold text-ink">{text(language, 'Close and check later', 'Fermer et vérifier plus tard')}</button></div>
        <p className="text-[11px] text-faint">{text(language, 'Automatic checks run every 12 seconds.', 'Vérification automatique toutes les 12 secondes.')}</p>
      </div>}

      {step === 'success' && <div className="space-y-4 py-5 text-center"><div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-50 text-green-600"><CheckCircle2 size={42}/></div><h3 className="font-display text-xl font-bold text-ink">{text(language, 'Premium activated', 'Premium activé')}</h3><p className="text-sm text-faint">{text(language, 'The shop’s main computer is now covered. Other shop devices receive Premium through the existing sharing setup.', 'L’ordinateur principal de la boutique est maintenant couvert. Les autres appareils du magasin bénéficient de Premium via le partage existant.')}</p>{expiresAt && <p className="text-sm font-semibold text-ink">{text(language, 'Valid until', 'Valide jusqu’au')} {new Intl.DateTimeFormat(language === 'fr' ? 'fr-CM' : 'en-CM', { dateStyle: 'medium' }).format(new Date(expiresAt))}</p>}<button type="button" onClick={onClose} className="min-h-11 w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white">{text(language, 'Done', 'Terminer')}</button></div>}

      {step === 'failed' && <div className="space-y-4 py-4"><p role="alert" className="rounded-lg border border-bad/30 bg-bad-soft p-3 text-sm text-bad-text">{error}</p><div className="flex gap-3"><button type="button" onClick={onClose} className="min-h-11 flex-1 rounded-lg border border-line px-4 text-sm font-semibold text-ink">{text(language, 'Close', 'Fermer')}</button><button type="button" onClick={returnToForm} className="min-h-11 flex-1 rounded-lg bg-brand px-4 text-sm font-semibold text-white">{text(language, 'Try again', 'Réessayer')}</button></div></div>}
    </section>
  </div>;
}
