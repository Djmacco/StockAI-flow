import { BookOpen, ExternalLink, Info, Mail, MessageCircle, Play, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, PageHeader } from '../components/ui';

type SocialName = 'Facebook' | 'TikTok' | 'X' | 'WhatsApp' | 'Instagram' | 'YouTube';
const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL?.trim() || 'mvcoinenterprise@gmail.com';
const socialLinks: { label: SocialName; href?: string; color: string }[] = [
  { label: 'Facebook', href: import.meta.env.VITE_SOCIAL_FACEBOOK_URL?.trim() || 'https://www.facebook.com/profile.php?id=61594075059202&mibextid=ZbWKwL', color: '#1877F2' },
  { label: 'TikTok', href: import.meta.env.VITE_SOCIAL_TIKTOK_URL?.trim() || 'https://www.tiktok.com/@techdreams1', color: '#111827' },
  { label: 'X', href: import.meta.env.VITE_SOCIAL_X_URL?.trim() || 'https://x.com/techdreams200', color: 'currentColor' },
  { label: 'WhatsApp', href: import.meta.env.VITE_SOCIAL_WHATSAPP_URL?.trim() || 'https://wa.me/237695586392', color: '#25D366' },
  { label: 'Instagram', href: import.meta.env.VITE_SOCIAL_INSTAGRAM_URL?.trim(), color: '#E4405F' },
  { label: 'YouTube', href: import.meta.env.VITE_SOCIAL_YOUTUBE_URL?.trim(), color: '#FF0000' },
].filter((item): item is { label: SocialName; href: string; color: string } => Boolean(item.href));

function SocialIcon({ name }: { name: SocialName }) {
  const paths: Record<SocialName, string> = {
    Facebook: 'M13.4 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2v2.2H7.5V13h2.7v8h3.2Z',
    TikTok: 'M19.6 7.2a6.8 6.8 0 0 1-4.2-1.5v8.1a5.6 5.6 0 1 1-4.8-5.5v3.2a2.4 2.4 0 1 0 1.6 2.3V2.8h3.2c.2 2 1.8 3.7 4.2 4v.4Z',
    X: 'M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.7 5.6 22H2.4l7.3-8.4L1.9 2h6.5l4.5 6.7L18.9 2Zm-1.1 17.8h1.7L7.4 4.1H5.6l12.2 15.7Z',
    WhatsApp: 'M12 2a9.7 9.7 0 0 0-8.3 14.8L2.4 22l5.4-1.3A9.8 9.8 0 1 0 12 2Zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3.2.8.9-3.1-.2-.3A8 8 0 1 1 12 19.7Zm4.4-6c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1-.2.2-.6.8-.8.9-.1.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.3.1-.5l.4-.4.2-.4c.1-.2 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4H8.8c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.2 1.6 2.5 3.9 3.4.5.2.9.4 1.2.4.5.2 1 .2 1.4.1.4-.1 1.4-.6 1.6-1.1.2-.5.2-1 .1-1.1-.1-.1-.2-.2-.4-.3Z',
    Instagram: 'M7.2 2h9.6A5.2 5.2 0 0 1 22 7.2v9.6a5.2 5.2 0 0 1-5.2 5.2H7.2A5.2 5.2 0 0 1 2 16.8V7.2A5.2 5.2 0 0 1 7.2 2Zm0 2A3.2 3.2 0 0 0 4 7.2v9.6A3.2 3.2 0 0 0 7.2 20h9.6a3.2 3.2 0 0 0 3.2-3.2V7.2A3.2 3.2 0 0 0 16.8 4H7.2Zm4.8 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.2-3.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z',
    YouTube: 'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z',
  };
  return <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d={paths[name]} /></svg>;
}

export function HelpResources() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-5xl pb-4">
      <PageHeader title={t('help.title')} subtitle={t('help.subtitle')} />

      <section className="mb-4 overflow-hidden rounded-xl border border-brand/20 bg-gradient-to-br from-brand-soft via-surface to-surface p-5 shadow-card sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand text-on-brand"><BookOpen className="h-5 w-5" /></div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand">{t('help.learnEyebrow')}</p>
            <h2 className="mt-1 font-display text-[19px] font-bold text-ink">{t('help.learnTitle')}</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-5 text-body">{t('help.learnText')}</p>
          </div>
        </div>
        <div className="mt-5 flex min-h-40 items-center justify-center rounded-lg border border-dashed border-line-strong bg-surface/70 p-6 text-center">
          <div className="max-w-md">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand"><Play className="h-5 w-5" /></div>
            <h3 className="text-[14px] font-semibold text-ink">{t('help.videoComingTitle')}</h3>
            <p className="mt-1 text-[12px] leading-5 text-faint">{t('help.videoComingText')}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title={<span className="flex items-center gap-2"><MessageCircle className="h-4 w-4 text-brand" />{t('help.contactTitle')}</span>}>
          <p className="text-[13px] leading-5 text-body">{t('help.contactText')}</p>
          <a href={`mailto:${supportEmail}`} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-brand bg-brand px-3.5 text-[13px] font-semibold text-on-brand transition-colors hover:bg-brand-hover"><Mail className="h-4 w-4" />{t('help.emailSupport')}</a>
        </Card>

        <Card title={<span className="flex items-center gap-2"><Share2 className="h-4 w-4 text-brand" />{t('help.socialTitle')}</span>}>
          <p className="text-[13px] leading-5 text-body">{t('help.socialText')}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {socialLinks.map((item) => <a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 text-[12px] font-semibold text-body transition-colors hover:border-brand/40 hover:bg-brand-soft hover:text-brand"><span style={{ color: item.color }}><SocialIcon name={item.label} /></span>{item.label}<ExternalLink className="h-3 w-3" /></a>)}
          </div>
        </Card>

        <Card title={<span className="flex items-center gap-2"><Info className="h-4 w-4 text-brand" />{t('help.aboutTitle')}</span>} className="md:col-span-2">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div><h2 className="font-display text-[16px] font-bold text-ink">StockFlow AI</h2><p className="mt-1 max-w-3xl text-[13px] leading-5 text-body">{t('help.aboutText')}</p></div>
            <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-line bg-muted px-3 py-1 text-[11px] font-semibold text-faint">{t('help.webEdition')}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
