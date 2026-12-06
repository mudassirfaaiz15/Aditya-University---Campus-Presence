import { Link } from 'react-router';
import { motion } from 'motion/react';
import { Activity, ArrowRight, Bot, ChevronDown, ClipboardCheck } from 'lucide-react';

const ease = [0.22, 1, 0.36, 1] as const;
const rise = (delay: number) => ({ initial: { opacity: 0, y: 22, filter: 'blur(8px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' }, transition: { duration: 0.8, delay, ease } });
const reveal = { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.6, ease } };

const FEATURES = [
  { icon: Activity, title: 'Live availability', text: 'See who is in their cabin right now.' },
  { icon: ClipboardCheck, title: 'Placement attendance', text: 'Excel rosters, sessions and reports.' },
  { icon: Bot, title: 'Ask Campus', text: 'Quick answers from live campus data.' },
];

export default function Landing() {
  return (
    <div>
      {/* Hero — the campus photo stays visible; a left-side wash keeps the text readable */}
      <section className="relative isolate flex min-h-[calc(100svh-72px)] items-center overflow-hidden bg-navy text-white md:min-h-[640px]">
        <img src="/campus.webp" alt="Aditya University campus" fetchPriority="high" decoding="async"
          className="ken-burns absolute inset-0 -z-20 h-full w-full object-cover object-[65%_center]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(12,42,46,0.88)_0%,rgba(12,42,46,0.62)_42%,rgba(12,42,46,0.12)_78%,rgba(12,42,46,0)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-navy/60 to-transparent" />
        <span aria-hidden className="orb -z-10 left-[-6%] top-[18%] h-72 w-72 bg-brand/50" />
        <span aria-hidden className="orb -z-10 left-[28%] bottom-[-8%] h-64 w-64 bg-gold/35 [animation-delay:-6s]" />

        <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 [text-shadow:0_2px_18px_rgb(11_35_67/0.45)]">
          <motion.p {...rise(0.05)} className="eyebrow">Aditya University</motion.p>
          <h1 className="mt-4 max-w-2xl font-display text-[42px] font-semibold leading-[1.05] tracking-[-0.02em] text-white sm:text-[60px]">
            <motion.span {...rise(0.15)} className="block">Know who’s available.</motion.span>
            <motion.span {...rise(0.32)} className="block italic text-gold">Connect smarter.</motion.span>
          </h1>
          <motion.p {...rise(0.5)} className="mt-5 max-w-md text-[17px] leading-relaxed text-white/90">Real-time faculty presence and placement attendance, in one place.</motion.p>
          <motion.div {...rise(0.65)} className="mt-9 flex flex-wrap gap-3 [text-shadow:none]">
            <Link to="/login" className="glass-sheen inline-flex items-center gap-2 rounded-full bg-gold px-7 py-3 text-[15px] font-semibold text-navy shadow-lg shadow-black/25 transition hover:bg-[#E0B456]">
              Sign in <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/register" className="glass-clear glass-sheen rounded-full px-7 py-3 text-[15px] font-semibold text-white transition hover:bg-white/20">
              Create account
            </Link>
          </motion.div>
        </div>
        <motion.a href="#features" aria-label="Scroll to features" initial={{ opacity: 0 }} animate={{ opacity: 1, y: [0, 8, 0] }}
          transition={{ opacity: { delay: 1.2, duration: 0.6 }, y: { delay: 1.2, duration: 2.2, repeat: Infinity, ease: 'easeInOut' } }}
          className="glass-clear absolute bottom-6 left-1/2 -ml-5 hidden h-10 w-10 place-items-center rounded-full text-white md:grid">
          <ChevronDown className="h-5 w-5" />
        </motion.a>
      </section>

      {/* Three features, one line each */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6 md:py-24">
        <div className="grid gap-10 sm:grid-cols-3 sm:gap-8">
          {FEATURES.map((f, i) => (
            <motion.div key={f.title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.12 }} className="group text-center sm:text-left">
              <span className="glass-navy mx-auto grid h-14 w-14 place-items-center rounded-2xl text-gold transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-hover:rotate-[-6deg] sm:mx-0"><f.icon className="h-6 w-6" /></span>
              <h2 className="mt-5 font-display text-[22px] font-semibold">{f.title}</h2>
              <p className="mt-1.5 text-[15px] text-muted">{f.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Closing call to action */}
      <section className="border-t border-line bg-white">
        <motion.div {...reveal} className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-4 py-14 text-center sm:flex-row sm:px-6 sm:text-left">
          <h2 className="font-display text-[28px] font-semibold leading-tight sm:text-[32px]">Stop walking to empty cabins.</h2>
          <Link to="/register" className="glass-navy glass-sheen inline-flex shrink-0 items-center gap-2 rounded-full px-7 py-3 text-[15px] font-semibold text-white transition hover:brightness-110">
            Get started <ArrowRight className="h-4 w-4" />
          </Link>
        </motion.div>
      </section>
    </div>
  );
}
