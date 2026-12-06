import { useRef } from 'react';
import { Link } from 'react-router';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, Bot, CalendarClock, ChevronRight, ClipboardCheck, MapPin, Radio, Smartphone } from 'lucide-react';
import { CampusImage } from '@/components/media/CampusImage';

const ease = [0.28, 0.11, 0.32, 1] as const;
const rise = (delay: number) => ({ initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 1, delay, ease } });
const reveal = (delay = 0) => ({ initial: { opacity: 0, y: 28 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-80px' }, transition: { duration: 0.9, delay, ease } });

const STATS = [
  { value: '455', label: 'Faculty profiles' },
  { value: '15', label: 'Departments' },
  { value: 'Live', label: 'Updates the moment they change' },
  { value: '5 PM', label: 'Daily reset, Monday to Saturday' },
];

export default function Landing() {
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start end', 'end start'] });
  const scale = useTransform(scrollYProgress, [0, 0.45], [0.9, 1]);
  const radius = useTransform(scrollYProgress, [0, 0.45], [40, 28]);
  const imgY = useTransform(scrollYProgress, [0, 1], ['-4%', '6%']);

  return (
    <div className="overflow-x-clip">
      {/* Hero */}
      <section className="mx-auto max-w-[1280px] px-4 pb-10 pt-16 text-center sm:px-6 sm:pt-24">
        <motion.p {...rise(0.05)} className="eyebrow">Aditya University</motion.p>
        <h1 className="mx-auto mt-4 max-w-4xl text-[44px] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[72px] lg:text-[88px]">
          <motion.span {...rise(0.12)} className="block">Know who’s in.</motion.span>
          <motion.span {...rise(0.24)} className="block font-serif italic text-brand">Before you walk over.</motion.span>
        </h1>
        <motion.p {...rise(0.38)} className="mx-auto mt-6 max-w-xl text-[18px] leading-relaxed text-muted sm:text-[21px]">
          Real-time faculty presence and placement attendance for the whole campus. Beautifully simple.
        </motion.p>
        <motion.div {...rise(0.5)} className="mt-9 flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
          <Link to="/login" className="glass-navy glass-sheen inline-flex items-center gap-2 rounded-full px-7 py-3 text-[16px] font-medium text-white transition-transform duration-300 hover:scale-[1.03] active:scale-[0.98]">
            Sign in
          </Link>
          <Link to="/register" className="group inline-flex items-center gap-1 text-[16px] font-medium text-brand">
            Create an account <ChevronRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
      </section>

      {/* Hero photograph: grows into place as you scroll, with a live presence card floating on glass */}
      <section ref={heroRef} className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <motion.div style={{ scale, borderRadius: radius }} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.2, delay: 0.55, ease }}
          className="relative mx-auto aspect-[4/5] max-w-[1216px] overflow-hidden shadow-[0_40px_120px_-40px_rgb(0_0_0/0.35)] will-change-transform sm:aspect-[16/9]">
          <motion.div style={{ y: imgY }} className="absolute inset-[-6%_0]">
            <CampusImage photo="aerial" priority sizes="(min-width: 1280px) 1216px, 100vw" className="h-full w-full" />
          </motion.div>
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/35 to-transparent" />
          <motion.div initial={{ opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.9, delay: 1.2, ease }}
            className="glass-card absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-[22px] p-3.5 text-left sm:bottom-8 sm:left-8 sm:right-auto sm:w-[340px]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-[15px] font-semibold text-white">AR</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">Dr. Ananya Rao</span>
              <span className="flex items-center gap-1.5 text-[13px] text-muted"><MapPin className="h-3.5 w-3.5" /> Cabin D-204 · Demo Block</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-[12px] font-semibold text-st-available">
              <span className="pulse-ring h-2 w-2 rounded-full bg-st-available text-st-available" /> Available
            </span>
          </motion.div>
        </motion.div>
      </section>

      {/* Numbers */}
      <section className="mx-auto grid max-w-[1100px] grid-cols-2 gap-y-10 px-4 py-20 sm:px-6 md:grid-cols-4 md:py-28">
        {STATS.map((s, i) => (
          <motion.div key={s.label} {...reveal(i * 0.08)} className="text-center">
            <p className="text-[40px] font-semibold tracking-[-0.04em] sm:text-[52px]">{s.value}</p>
            <p className="mx-auto mt-1 max-w-[180px] text-[14px] text-muted">{s.label}</p>
          </motion.div>
        ))}
      </section>

      {/* Bento of features */}
      <section id="features" className="scroll-mt-24 bg-subtle py-20 md:py-28">
        <div className="mx-auto max-w-[1100px] px-4 sm:px-6">
          <motion.h2 {...reveal()} className="max-w-2xl text-[36px] font-semibold leading-[1.05] tracking-[-0.04em] sm:text-[52px]">
            Everything the campus needs. <span className="font-serif italic text-muted">Nothing it doesn’t.</span>
          </motion.h2>
          <div className="mt-12 grid gap-4 md:grid-cols-6">
            <Tile className="md:col-span-4" delay={0} icon={Radio} title="Live availability"
              text="Officials set their status once. Every student sees the same answer, instantly — with a message, a return time and a cabin." accent />
            <Tile className="md:col-span-2" delay={0.08} icon={CalendarClock} title="Calendar that talks"
              text="A meeting on the calendar switches the status automatically, then puts it back." />
            <Tile className="md:col-span-2" delay={0.12} icon={ClipboardCheck} title="Placement attendance"
              text="Excel rosters in, sessions and reports out." />
            <Tile className="md:col-span-2" delay={0.16} icon={Bot} title="Ask Campus"
              text="Ask in plain words. Answers come from live data." />
            <Tile className="md:col-span-2" delay={0.2} icon={Smartphone} title="Made for your phone"
              text="Install it like an app. Works beautifully on any screen." />
          </div>
        </div>
      </section>

      {/* The campus */}
      <section className="mx-auto grid max-w-[1100px] items-center gap-10 px-4 py-20 sm:px-6 md:grid-cols-[1fr_1.15fr] md:gap-16 md:py-28">
        <motion.div {...reveal()}>
          <p className="eyebrow">Built for Aditya University</p>
          <h2 className="mt-3 text-[36px] font-semibold leading-[1.05] tracking-[-0.04em] sm:text-[48px]">
            One campus. <span className="font-serif italic text-brand">Always in sync.</span>
          </h2>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
            From the main gate to the last cabin, students, officials and placement teams see the same live picture — on any device.
          </p>
          <Link to="/help" className="group mt-6 inline-flex items-center gap-1 text-[16px] font-medium text-brand">
            See how it works <ChevronRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
        <motion.div {...reveal(0.1)} className="lift overflow-hidden rounded-[28px] shadow-[0_30px_80px_-40px_rgb(0_0_0/0.4)]">
          <CampusImage photo="gate" sizes="(min-width: 1100px) 560px, (min-width: 768px) 52vw, 100vw" className="aspect-[725/520] w-full" imgClassName="transition-transform duration-[1.4s] ease-[var(--ease-apple)] hover:scale-[1.04]" />
        </motion.div>
      </section>

      {/* Closing call to action */}
      <section className="px-4 pb-24 sm:px-6">
        <motion.div {...reveal()} className="mx-auto max-w-[1100px] rounded-[32px] bg-ink px-6 py-16 text-center text-white sm:py-20">
          <h2 className="text-[34px] font-semibold leading-tight tracking-[-0.04em] text-white sm:text-[48px]">
            Stop walking to <span className="font-serif italic text-[#5EEAD4]">empty cabins.</span>
          </h2>
          <Link to="/register" className="glass-navy glass-sheen mt-8 inline-flex items-center gap-2 rounded-full px-7 py-3 text-[16px] font-medium text-white transition-transform duration-300 hover:scale-[1.03]">
            Get started <ArrowRight className="h-4 w-4" />
          </Link>
        </motion.div>
      </section>
    </div>
  );
}

function Tile({ icon: Icon, title, text, className, delay, accent = false }: {
  icon: typeof Radio; title: string; text: string; className?: string; delay: number; accent?: boolean;
}) {
  return (
    <motion.div {...reveal(delay)} className={`lift group relative overflow-hidden rounded-[28px] bg-white p-7 shadow-[var(--shadow-card)] sm:p-8 ${className ?? ''}`}>
      {accent && <span aria-hidden className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand/10 blur-2xl transition-transform duration-700 group-hover:scale-125" />}
      <span className="glass-navy grid h-11 w-11 place-items-center rounded-2xl text-white"><Icon className="h-5 w-5" /></span>
      <h3 className={`mt-6 font-semibold tracking-[-0.03em] ${accent ? 'text-[28px]' : 'text-[21px]'}`}>{title}</h3>
      <p className={`mt-2 text-muted ${accent ? 'max-w-md text-[17px]' : 'text-[15px]'}`}>{text}</p>
    </motion.div>
  );
}
