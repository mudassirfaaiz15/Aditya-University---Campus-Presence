import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Eye, EyeOff, GraduationCap, ShieldCheck, UserCog } from 'lucide-react';
import { Button, Field } from '@/components/ui';
import { errorMessage, supabase } from '@/lib/supabase';
import { loginEmail, type AccountType } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';

const CATEGORIES: { id: AccountType; label: string; desc: string; icon: typeof GraduationCap; idLabel: string; placeholder: string }[] = [
  { id: 'student', label: 'Student', desc: 'Find available faculty', icon: GraduationCap, idLabel: 'University Roll Number', placeholder: 'e.g. 22A91A1201' },
  { id: 'operator', label: 'Operator', desc: 'Faculty assistants & staff', icon: UserCog, idLabel: 'Employee ID', placeholder: 'e.g. 4521' },
  { id: 'official', label: 'Official', desc: 'Faculty & university officials', icon: ShieldCheck, idLabel: 'Employee ID', placeholder: 'e.g. 1067' },
];

const identifier = z.string().trim().min(2, 'Required').max(32).regex(/^[A-Za-z0-9_-]+$/, 'Use letters, numbers, - or _ only');
const loginSchema = z.object({ identifier, password: z.string().min(1, 'Enter your password') });
const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(120),
  identifier,
  password: z.string().min(8, 'At least 8 characters').max(72).regex(/[A-Za-z]/, 'Include a letter').regex(/[0-9]/, 'Include a number'),
  confirm: z.string(),
  department: z.string().max(80).optional(),
  academic_year: z.string().max(10).optional(),
  section: z.string().max(10).optional(),
}).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

type RegisterValues = z.infer<typeof registerSchema>;

export function passwordStrength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(4, s);
}

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className="input pr-11" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const [kind, setKind] = useState<AccountType>('student');
  const cat = CATEGORIES.find((c) => c.id === kind)!;
  const navigate = useNavigate();
  const loc = useLocation();
  const qc = useQueryClient();
  const from = (loc.state as { from?: string } | null)?.from ?? '/dashboard';
  const isRegister = mode === 'register';

  const form = useForm<RegisterValues>({
    resolver: zodResolver((isRegister ? registerSchema : loginSchema) as typeof registerSchema) as never,
    defaultValues: { full_name: '', identifier: '', password: '', confirm: '', department: '', academic_year: '', section: '' },
  });
  const { register, handleSubmit, formState, watch } = form;
  const pw = watch('password') ?? '';
  const strength = useMemo(() => passwordStrength(pw), [pw]);

  const signIn = async (k: AccountType, ident: string, password: string) => {
    // Operators and officials share the employee-ID namespace.
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(k, ident), password });
    if (error) throw error;
  };

  const onSubmit = handleSubmit(async (v) => {
    try {
      if (isRegister) {
        const { data, error } = await supabase.rpc('register_account', {
          p_account_type: kind, p_identifier: v.identifier, p_full_name: v.full_name, p_password: v.password,
          p_department: v.department || null, p_academic_year: v.academic_year || null, p_section: v.section || null,
        });
        if (error) throw error;
        await signIn(kind, v.identifier, v.password);
        const linked = (data as { linked_faculty_id?: string | null; assignments?: number }) ?? {};
        toast.success('Welcome to Campus Presence!', {
          description: linked.linked_faculty_id ? 'Your faculty profile was linked automatically — you can update your availability now.' : linked.assignments ? `You manage ${linked.assignments} official(s).` : 'Your account is ready.',
        });
      } else {
        await signIn(kind, v.identifier, v.password);
        toast.success('Signed in');
      }
      await qc.invalidateQueries();
      // Staff onboarding: officials link their directory profile, operators pick the officials they assist.
      let target = from;
      if (kind !== 'student' && from === '/dashboard') {
        const { data: c } = await supabase.rpc('get_my_context');
        const ctx = c as { linked_faculty_id: string | null; assigned_faculty_ids: string[]; roles: string[] } | null;
        if (kind === 'official' && ctx?.roles.includes('official') && !ctx.linked_faculty_id) target = '/claim-profile';
        if (kind === 'operator' && ctx?.roles.includes('operator') && !ctx.assigned_faculty_ids?.length) target = '/operator';
      }
      navigate(target, { replace: true });
    } catch (e) {
      toast.error(isRegister ? 'Registration failed' : 'Sign-in failed', { description: errorMessage(e) });
    }
  });

  return (
    <div className="grid min-h-[calc(100dvh-72px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <aside className="relative isolate hidden overflow-hidden bg-navy lg:sticky lg:top-0 lg:-mt-[72px] lg:block lg:h-dvh lg:self-start">
        <img src="/campus.webp" alt="" className="ken-burns absolute inset-0 -z-20 h-full w-full object-cover" />
        <span aria-hidden className="orb -z-10 bottom-[10%] left-[-10%] h-72 w-72 bg-brand/45" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-navy/90 via-navy/30 to-transparent" />
        <div className="flex h-full flex-col justify-end p-10 xl:p-12">
          <motion.div initial={{ opacity: 0, y: 24, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] }} className="glass-panel max-w-md rounded-[28px] p-8 text-white">
            <span className="gold-rule" />
            <p className="mt-5 font-display text-[32px] font-semibold leading-[1.15] [text-shadow:0_2px_16px_rgb(11_35_67/0.45)]">Know who’s in, <span className="italic text-gold">before you walk over.</span></p>
          </motion.div>
        </div>
      </aside>
      <div className="flex items-start justify-center bg-canvas px-4 py-10 sm:py-14 lg:items-center">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-[460px]">
        <div>
          <p className="eyebrow">{isRegister ? 'Get started' : 'Sign in'}</p>
          <h1 className="mt-2 font-display text-[32px] font-semibold leading-tight">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mt-2 text-[14.5px] text-muted">{isRegister ? 'No activation code needed.' : 'Use your roll number or employee ID.'}</p>

          <div className="mt-6 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Account category">
            {CATEGORIES.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={kind === c.id} onClick={() => setKind(c.id)}
                className={cn('group relative isolate rounded-xl border p-3 text-left transition-[border-color,transform] duration-300 hover:-translate-y-0.5', kind === c.id ? 'border-transparent' : 'border-line bg-white/60 hover:border-navy/30')}>
                {kind === c.id && <motion.span layoutId="category-active" className="glass absolute inset-0 -z-10 rounded-xl ring-1 ring-navy" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                <c.icon className={cn('h-5 w-5 transition-transform duration-300 group-hover:scale-110', kind === c.id ? 'text-gold' : 'text-muted')} />
                <p className="mt-1.5 text-[13.5px] font-semibold">{c.label}</p>
                <p className="hidden text-[11px] leading-tight text-muted sm:block">{c.desc}</p>
              </button>
            ))}
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            {isRegister && (
              <Field label="Full name" htmlFor="full_name" error={formState.errors.full_name?.message}>
                <input id="full_name" className="input" autoComplete="name" {...register('full_name')} />
              </Field>
            )}
            <Field label={cat.idLabel} htmlFor="identifier" error={formState.errors.identifier?.message}>
              <input id="identifier" className="input uppercase placeholder:normal-case" placeholder={cat.placeholder} autoComplete="username" autoCapitalize="characters" {...register('identifier')} />
            </Field>
            {isRegister && kind === 'student' && (
              <div className="grid grid-cols-3 gap-3">
                <Field label="Department" htmlFor="department"><input id="department" className="input" placeholder="IT" {...register('department')} /></Field>
                <Field label="Year" htmlFor="academic_year"><input id="academic_year" className="input" placeholder="4" {...register('academic_year')} /></Field>
                <Field label="Section" htmlFor="section"><input id="section" className="input" placeholder="A" {...register('section')} /></Field>
              </div>
            )}
            <Field label="Password" htmlFor="password" error={formState.errors.password?.message}>
              <PasswordInput id="password" autoComplete={isRegister ? 'new-password' : 'current-password'} {...register('password')} />
            </Field>
            {isRegister && (
              <>
                <div className="flex gap-1" aria-label={`Password strength ${strength} of 4`}>
                  {[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 flex-1 rounded-full transition-colors" style={{ background: i < strength ? ['#DC2626', '#EA580C', '#D97706', '#16A34A'][strength - 1] : '#E2E8F0' }} />)}
                </div>
                <Field label="Confirm password" htmlFor="confirm" error={formState.errors.confirm?.message}>
                  <PasswordInput id="confirm" autoComplete="new-password" {...register('confirm')} />
                </Field>
              </>
            )}
            <Button type="submit" size="lg" className="glass-navy glass-sheen w-full !rounded-full hover:brightness-110" loading={formState.isSubmitting}>{isRegister ? 'Create account & continue' : 'Sign in'}</Button>
          </form>

          {!isRegister && <p className="mt-5 border-t border-line pt-4 text-[12.5px] text-muted">Forgot your password? Ask the Campus Presence administrator to reset it.</p>}
          <p className="mt-6 text-center text-[14px] text-ink-2">
            {isRegister ? <>Already registered? <Link to="/login" className="font-semibold text-brand hover:underline">Sign in</Link></> : <>New to Campus Presence? <Link to="/register" className="font-semibold text-brand hover:underline">Create an account</Link></>}
          </p>
        </div>
        {kind !== 'student' && isRegister && (
          <p className="mt-4 rounded-xl border border-line bg-white p-4 text-[12.5px] text-ink-2">
            <strong>What happens next:</strong> {kind === 'official' ? 'you will search your name in the Cabin Directory and select your profile — its photo and details become yours and you can set your availability straight away.' : 'you will choose the officials you assist and can update their availability straight away.'} No administrator approval is needed.
          </p>
        )}
      </motion.div>
      </div>
    </div>
  );
}
