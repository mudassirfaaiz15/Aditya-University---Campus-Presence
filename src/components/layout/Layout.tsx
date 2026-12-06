import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { scrollToTop } from '@/lib/smoothScroll';
import { DropdownMenu } from 'radix-ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell, BookMarked, Bot, CalendarDays, Check, ChevronDown, ChevronRight, Clock3, MessageSquareText, RotateCcw, ClipboardCheck, FileBarChart, HelpCircle, LayoutDashboard, LogOut, Menu, Search, Settings, Shield,
  UserCircle2, UserCog, X, Activity, Wifi, WifiOff, RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { STATUS_META, PICKER_STATUSES } from '@/lib/status';
import { StatusDot } from '@/components/ui';
import { Avatar } from '@/components/faculty/FacultyParts';
import { useFacultyMap, useLiveStatusChannel, usePublishStatus, type LiveState } from '@/features/faculty/api';
import { AskCampusWidget } from '@/components/ai/AskCampus';
import { BrandMark } from './BrandMark';
import { DurationDialog, StatusMessageDialog } from '@/components/presence/PresenceDialogs';
import { formatDateTime, formatTime } from '@/lib/time';
import { useScrolled } from '@/lib/useScrolled';

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link to="/" className="group flex items-center gap-3" aria-label="Campus Presence home">
      <BrandMark size={38} light={light} className="transition-transform duration-300 group-hover:-translate-y-0.5" />
      <span className={cn('border-l pl-3 leading-none', light ? 'border-white/25' : 'border-line', compact && 'hidden sm:block')}>
        <span className={cn('block whitespace-nowrap font-display text-[17px] font-semibold tracking-[-0.01em] sm:text-[18px]', light ? 'text-white' : 'text-navy')}>Campus Presence</span>
        <span className="mt-1 block whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.2em] text-gold sm:text-[9.5px]">Aditya University</span>
      </span>
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto bg-navy text-white/65">
      <div className="h-[3px] bg-gradient-to-r from-gold/0 via-gold to-gold/0" />
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 text-[13px] sm:px-6 md:grid-cols-[1.4fr_1fr] md:items-center">
        <div>
          <Logo light />
          <p className="mt-3 max-w-md leading-relaxed">An academic project at Aditya University. Not an official university service.</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 md:justify-end" aria-label="Footer">
          <Link to="/help" className="transition hover:text-white">Help Center</Link>
          <Link to="/login" className="transition hover:text-white">Sign in</Link>
          <a href="https://github.com/mudassirfaaiz15/Aditya-Campus-Presence" className="transition hover:text-white" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-4 text-center text-[13px] font-semibold tracking-wide text-gold sm:px-6">Made by Mudassir Faaiz &amp; Team</p>
      </div>
    </footer>
  );
}

/** Thin teal→copper reading-progress line plus scroll-to-top on every route change. */
function ScrollChrome() {
  const { pathname } = useLocation();
  useEffect(() => { scrollToTop(); }, [pathname]);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, mass: 0.25 });
  return <motion.div aria-hidden className="scroll-progress" style={{ scaleX }} />;
}

const pageMotion = {
  initial: { opacity: 0, y: 14, filter: 'blur(6px)' },
  // filter is cleared afterwards so it never becomes a backdrop root for the glass inside.
  animate: { opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

export function PublicLayout({ children }: { children?: ReactNode }) {
  const scrolled = useScrolled();
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollChrome />
      {/* At the top: a plain white bar. Once you scroll it lifts into a floating liquid-glass pill. */}
      <header className={cn('sticky top-0 z-40 transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]', scrolled ? 'px-3 pt-2.5 sm:px-6' : 'px-0 pt-0')}>
        <div className={cn('mx-auto flex items-center justify-between transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
          scrolled ? 'glass h-[60px] max-w-6xl rounded-full px-4 sm:px-5' : 'h-[72px] max-w-[1920px] border-b border-line/70 bg-white px-4 sm:px-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]')}>
          <Logo />
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Primary">
            <Link to="/help" className="hidden rounded-full px-4 py-2 text-[14px] font-medium text-ink-2 transition hover:text-brand sm:block">How it works</Link>
            <Link to="/login" className={cn('whitespace-nowrap rounded-full px-3 py-2 text-[14px] font-semibold text-navy transition sm:px-4', scrolled ? 'hover:bg-white/60' : 'hover:bg-subtle')}>Sign in</Link>
            <Link to="/register" className="glass-navy glass-sheen hidden whitespace-nowrap rounded-full px-5 py-2.5 text-[14px] font-semibold text-white transition hover:brightness-110 sm:inline-flex">Create account</Link>
          </nav>
        </div>
      </header>
      <main className="flex-1"><motion.div key={pathname} {...pageMotion}>{children ?? <Outlet />}</motion.div></main>
      <Footer />
    </div>
  );
}

interface NavItem { to: string; label: string; icon: typeof Bell; show: boolean }

function useNav(): NavItem[] {
  const { isOfficial, isOperator, isAdmin, ctx } = useAuth();
  return [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/directory', label: 'Cabin Directory', icon: Search, show: true },
    { to: '/availability', label: 'Update Availability', icon: Activity, show: isOfficial || isAdmin },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays, show: isOfficial },
    { to: '/operator', label: 'My Assigned Officials', icon: UserCog, show: isOperator },
    { to: '/programs', label: 'Placement Programs', icon: ClipboardCheck, show: !!ctx?.can_manage_placements },
    { to: '/reports', label: 'Reports', icon: FileBarChart, show: !!ctx?.can_manage_placements },
    { to: '/bookmarks', label: 'Bookmarks', icon: BookMarked, show: true },
    { to: '/ask-campus', label: 'Ask Campus', icon: Bot, show: true },
    { to: '/admin', label: 'Administration', icon: Shield, show: isAdmin },
    { to: '/help', label: 'Help Center', icon: HelpCircle, show: true },
  ].filter((n) => n.show);
}

function LiveIndicator({ state }: { state: LiveState }) {
  const cfg = {
    live: { icon: Wifi, text: 'Live', cls: 'text-st-available' },
    connecting: { icon: RefreshCw, text: 'Connecting', cls: 'text-muted animate-pulse' },
    reconnecting: { icon: RefreshCw, text: 'Reconnecting', cls: 'text-st-meeting' },
    offline: { icon: WifiOff, text: 'Offline', cls: 'text-st-unavailable' },
  }[state];
  const Icon = cfg.icon;
  return (
    <span className={cn('hidden items-center gap-1.5 rounded-full bg-subtle px-2.5 py-1 text-[12px] font-medium md:inline-flex', cfg.cls)} role="status" aria-live="polite" title="Realtime connection">
      {state === 'live' ? <span className="pulse-ring grid h-2 w-2 place-items-center rounded-full bg-st-available text-st-available" /> : <Icon className="h-3.5 w-3.5" />} {cfg.text}
    </span>
  );
}

function NotificationBell() {
  const { session } = useAuth();
  const qc = useQueryClient();
  const { data: unread = 0 } = useQuery({
    queryKey: ['notifications-unread', session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
      return count ?? 0;
    },
  });
  useEffect(() => {
    if (!session) return;
    const ch = supabase
      .channel('my-notifications')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${session.user.id}` }, (p) => {
        qc.invalidateQueries({ queryKey: ['notifications-unread'] });
        qc.invalidateQueries({ queryKey: ['notifications'] });
        const n = p.new as { title: string; body: string | null };
        import('sonner').then(({ toast }) => toast(n.title, { description: n.body ?? undefined, icon: <Bell className="h-4 w-4 text-brand" /> }));
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) new Notification(n.title, { body: n.body ?? undefined, icon: '/logo.svg' });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [session, qc]);
  return (
    <Link to="/notifications" className="relative rounded-lg p-2 text-ink-2 hover:bg-subtle hover:text-brand" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
      <Bell className="h-5 w-5" />
      <AnimatePresence>
        {unread > 0 && (
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-orange px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
}

const itemCls = 'flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-[14px] outline-none data-[highlighted]:bg-subtle';

function AvatarMenu() {
  const { ctx, isOfficial, isAdmin, isOperator, signOut } = useAuth();
  const navigate = useNavigate();
  const facultyMap = useFacultyMap();
  const publish = usePublishStatus();
  const [dialog, setDialog] = useState<'duration' | 'message' | null>(null);
  const linked = ctx?.linked_faculty_id ? facultyMap.get(ctx.linked_faculty_id) : undefined;
  const p = ctx?.profile;
  if (!p) return <span className="skeleton h-9 w-9 rounded-full" />;
  const roleLabel = isAdmin ? 'Administrator' : isOfficial ? 'Official' : isOperator ? 'Operator' : 'Student';
  const canPresence = isOfficial && !!linked;
  const cur = linked?.effective_status ?? 'unconfirmed';
  const until = linked?.expires_at && cur !== 'unconfirmed' ? linked.expires_at : null;
  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="flex items-center gap-2 rounded-full p-0.5 pr-2 hover:bg-subtle" aria-label="Open account menu">
          <Avatar name={p.full_name} src={linked?.photo_url ?? p.avatar_url} size={36} status={canPresence ? cur : null} />
          <ChevronDown className="hidden h-4 w-4 text-muted sm:block" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={8} className="glass-card z-50 w-[320px] overflow-hidden rounded-2xl data-[state=open]:animate-[rise_0.22s_cubic-bezier(0.22,1,0.36,1)]">
            <div className="flex items-center justify-between bg-canvas px-4 py-2.5">
              <span className="text-[12px] font-semibold text-ink-2">Campus Presence · {roleLabel}</span>
              <DropdownMenu.Item onSelect={async () => { await signOut(); navigate('/login'); }} className="cursor-pointer rounded px-1.5 py-0.5 text-[12.5px] font-medium text-brand outline-none data-[highlighted]:underline">Sign out</DropdownMenu.Item>
            </div>
            <div className="flex items-center gap-3 px-4 py-4">
              <Avatar name={p.full_name} src={linked?.photo_url ?? p.avatar_url} size={56} status={canPresence ? cur : null} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">{p.full_name}</p>
                <p className="truncate text-[12.5px] text-muted">{p.account_type === 'student' ? 'Roll No.' : 'Employee ID'} {p.identifier}</p>
                <DropdownMenu.Item onSelect={() => navigate('/profile')} className="mt-0.5 inline-block cursor-pointer text-[12.5px] font-medium text-brand outline-none data-[highlighted]:underline">View profile</DropdownMenu.Item>
              </div>
            </div>
            {canPresence && linked && (
              <div className="border-t border-line p-1.5">
                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger className={cn(itemCls, 'cursor-default')}>
                    <StatusDot status={cur} size={11} />
                    <span className="flex-1">
                      <span className="block font-medium">{STATUS_META[cur].label}</span>
                      {until && <span className="block text-[11.5px] text-muted">Until {new Date(until).getTime() - Date.now() > 86_400_000 ? formatDateTime(until) : formatTime(until)}</span>}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted" />
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.SubContent sideOffset={6} className="glass-card z-50 w-56 rounded-xl p-1.5 data-[state=open]:animate-[rise_0.18s_cubic-bezier(0.22,1,0.36,1)]">
                      {PICKER_STATUSES.map((s) => (
                        <DropdownMenu.Item key={s} onSelect={() => publish.mutate({ facultyId: linked.id, status: s, note: linked.status_note ?? undefined })}
                          className={cn(itemCls, cur === s && 'font-semibold')}>
                          <StatusDot status={s} size={11} /> <span className="flex-1">{STATUS_META[s].label}</span>
                          {cur === s && <Check className="h-4 w-4 text-brand" />}
                        </DropdownMenu.Item>
                      ))}
                      <DropdownMenu.Separator className="my-1 h-px bg-line" />
                      <DropdownMenu.Item onSelect={() => setDialog('duration')} className={itemCls}><Clock3 className="h-4 w-4 text-muted" /> Duration…</DropdownMenu.Item>
                      <DropdownMenu.Item disabled={cur === 'unconfirmed'} onSelect={() => publish.mutate({ facultyId: linked.id, status: null })} className={cn(itemCls, 'data-[disabled]:opacity-50')}><RotateCcw className="h-4 w-4 text-muted" /> Reset status</DropdownMenu.Item>
                    </DropdownMenu.SubContent>
                  </DropdownMenu.Portal>
                </DropdownMenu.Sub>
                <DropdownMenu.Item onSelect={() => setDialog('message')} className={itemCls}>
                  <MessageSquareText className="h-4 w-4 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block">Set status message</span>
                    {linked.status_note && <span className="block truncate text-[11.5px] text-muted">“{linked.status_note}”</span>}
                  </span>
                </DropdownMenu.Item>
                <DropdownMenu.Item onSelect={() => navigate('/calendar')} className={itemCls}><CalendarDays className="h-4 w-4 text-muted" /> My calendar</DropdownMenu.Item>
              </div>
            )}
            <div className="border-t border-line p-1.5">
              <DropdownMenu.Item onSelect={() => navigate('/profile')} className={itemCls}><UserCircle2 className="h-4 w-4 text-muted" /> My Profile</DropdownMenu.Item>
              <DropdownMenu.Item onSelect={() => navigate('/settings')} className={itemCls}><Settings className="h-4 w-4 text-muted" /> Settings</DropdownMenu.Item>
              <DropdownMenu.Item onSelect={async () => { await signOut(); navigate('/login'); }} className={cn(itemCls, 'text-st-unavailable data-[highlighted]:bg-red-50')}><LogOut className="h-4 w-4" /> Sign out</DropdownMenu.Item>
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {canPresence && linked && (
        <>
          <DurationDialog faculty={linked} open={dialog === 'duration'} onOpenChange={(o) => setDialog(o ? 'duration' : null)} />
          <StatusMessageDialog faculty={linked} open={dialog === 'message'} onOpenChange={(o) => setDialog(o ? 'message' : null)} />
        </>
      )}
    </>
  );
}

export function AppLayout() {
  const nav = useNav();
  const scrolled = useScrolled();
  const live = useLiveStatusChannel();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const links = (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {nav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/dashboard'}
          className={({ isActive }) => cn('group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors duration-300', isActive ? 'text-white' : 'text-ink-2 hover:bg-subtle hover:text-navy')}>
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span layoutId="nav-active" className="absolute inset-0 -z-0 rounded-lg bg-navy shadow-[0_8px_20px_-10px_rgb(11_35_67/0.7),inset_0_1px_0_rgb(255_255_255/0.12)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
                  <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-gold" />
                </motion.span>
              )}
              <n.icon className="relative h-[18px] w-[18px] opacity-90 transition-transform duration-300 group-hover:scale-110" />
              <span className="relative">{n.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollChrome />
      <div aria-hidden className="aurora" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Skip to content</a>
      <header className={cn('sticky top-0 z-40 border-b transition-all duration-500', scrolled ? 'glass !rounded-none !border-x-0 !border-t-0 border-white/60' : 'border-line bg-white')}>
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
          <button className="rounded-lg p-2 text-ink-2 hover:bg-subtle lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
          <Logo compact />
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <LiveIndicator state={live} />
            <Link to="/directory" className="rounded-lg p-2 text-ink-2 hover:bg-subtle hover:text-brand" aria-label="Search faculty"><Search className="h-5 w-5" /></Link>
            <NotificationBell />
            <AvatarMenu />
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <aside className="sticky top-16 hidden h-[calc(100dvh-64px)] w-60 shrink-0 overflow-y-auto border-r border-line bg-white px-3 py-5 lg:block">
          <p className="mb-2 px-3 text-[10.5px] font-bold uppercase tracking-[0.18em] text-muted">Menu</p>
          {links}
        </aside>
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div className="fixed inset-0 z-50 bg-navy/40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
              <motion.aside className="glass-card fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto !rounded-none p-4 lg:hidden" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
                <div className="mb-4 flex items-center justify-between"><Logo /><button onClick={() => setMobileOpen(false)} className="rounded-lg p-2 hover:bg-subtle" aria-label="Close navigation"><X className="h-5 w-5" /></button></div>
                {links}
              </motion.aside>
            </>
          )}
        </AnimatePresence>
        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <motion.div key={location.pathname} {...pageMotion}>
            <Outlet />
          </motion.div>
        </main>
      </div>
      <AskCampusWidget />
      <Footer />
    </div>
  );
}
