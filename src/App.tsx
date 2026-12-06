import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, Link } from 'react-router';
import { useAuth } from '@/contexts/AuthContext';
import { AppLayout, PublicLayout } from '@/components/layout/Layout';
import { Spinner, EmptyState, Button } from '@/components/ui';
import { ShieldAlert, Compass } from 'lucide-react';

const Landing = lazy(() => import('@/pages/public/Landing'));
const AuthPage = lazy(() => import('@/pages/public/Auth'));
const Help = lazy(() => import('@/pages/public/Help'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Directory = lazy(() => import('@/pages/Directory'));
const FacultyPage = lazy(() => import('@/pages/Directory').then((m) => ({ default: m.FacultyPage })));
const Personal = () => import('@/pages/Personal');
const Bookmarks = lazy(() => Personal().then((m) => ({ default: m.Bookmarks })));
const Notifications = lazy(() => Personal().then((m) => ({ default: m.Notifications })));
const AskCampusPage = lazy(() => Personal().then((m) => ({ default: m.AskCampusPage })));
const ProfilePage = lazy(() => Personal().then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => Personal().then((m) => ({ default: m.SettingsPage })));
const Avail = () => import('@/pages/Availability');
const UpdateAvailability = lazy(() => Avail().then((m) => ({ default: m.UpdateAvailability })));
const AvailabilityHistory = lazy(() => Avail().then((m) => ({ default: m.AvailabilityHistory })));
const OperatorPage = lazy(() => Avail().then((m) => ({ default: m.OperatorPage })));
const Plc = () => import('@/pages/placement/Placement');
const ProgramsList = lazy(() => Plc().then((m) => ({ default: m.ProgramsList })));
const ProgramForm = lazy(() => Plc().then((m) => ({ default: m.ProgramForm })));
const ProgramDetail = lazy(() => Plc().then((m) => ({ default: m.ProgramDetail })));
const SessionAttendance = lazy(() => import('@/pages/placement/Attendance'));
const Reports = lazy(() => Plc().then((m) => ({ default: m.Reports })));
const Admin = lazy(() => import('@/pages/admin/Admin'));
const CalendarPage = lazy(() => import('@/pages/Calendar'));
const ClaimProfilePage = lazy(() => import('@/pages/ClaimProfile'));

function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner label="Restoring your session" />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

function RequireRole({ check, children }: { check: (a: ReturnType<typeof useAuth>) => boolean; children: ReactNode }) {
  const auth = useAuth();
  if (auth.ctxLoading) return <Spinner />;
  if (!check(auth)) return <Unauthorized />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <Spinner />;
  if (session) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export function Unauthorized() {
  return <EmptyState icon={<ShieldAlert className="h-6 w-6" />} title="You don't have access to this page" description="This area is limited to authorised roles. If you believe this is a mistake, contact the Campus Presence administrator." action={<Link to="/dashboard"><Button variant="secondary">Back to dashboard</Button></Link>} />;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <EmptyState icon={<Compass className="h-6 w-6" />} title="Page not found" description="The page you're looking for doesn't exist or has moved." action={<Link to="/"><Button>Go home</Button></Link>} />
    </div>
  );
}

const placement = (a: ReturnType<typeof useAuth>) => !!a.ctx?.can_manage_placements;

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<GuestOnly><AuthPage mode="login" /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><AuthPage mode="register" /></GuestOnly>} />
            <Route path="/help" element={<Help />} />
          </Route>
          <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/directory" element={<Directory />} />
            <Route path="/directory/:facultyId" element={<FacultyPage />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/ask-campus" element={<AskCampusPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/availability" element={<RequireRole check={(a) => a.isOfficial || a.isAdmin}><UpdateAvailability /></RequireRole>} />
            <Route path="/availability/history" element={<RequireRole check={(a) => a.isOfficial || a.isAdmin}><AvailabilityHistory /></RequireRole>} />
            <Route path="/claim-profile" element={<ClaimProfilePage />} />
            <Route path="/calendar" element={<RequireRole check={(a) => a.isOfficial}><CalendarPage /></RequireRole>} />
            <Route path="/operator" element={<RequireRole check={(a) => a.isOperator}><OperatorPage /></RequireRole>} />
            <Route path="/operator/assignments" element={<Navigate to="/operator" replace />} />
            <Route path="/programs" element={<RequireRole check={placement}><ProgramsList /></RequireRole>} />
            <Route path="/programs/new" element={<RequireRole check={placement}><ProgramForm /></RequireRole>} />
            <Route path="/programs/:programId/edit" element={<RequireRole check={placement}><ProgramForm /></RequireRole>} />
            <Route path="/programs/:programId" element={<RequireRole check={placement}><ProgramDetail /></RequireRole>} />
            <Route path="/programs/:programId/:tab" element={<RequireRole check={placement}><ProgramDetail /></RequireRole>} />
            <Route path="/programs/:programId/sessions/:sessionId" element={<RequireRole check={placement}><SessionAttendance /></RequireRole>} />
            <Route path="/reports" element={<RequireRole check={placement}><Reports /></RequireRole>} />
            <Route path="/admin/*" element={<RequireRole check={(a) => a.isAdmin}><Admin /></RequireRole>} />
          </Route>
          <Route element={<PublicLayout />}>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
