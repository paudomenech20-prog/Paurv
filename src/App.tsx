import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useStore } from './store/store';
import { requestPersistence } from './lib/storage';
import { syncReminders } from './lib/push';
import { getData } from './store/store';
import { Layout } from './components/Layout';
import { ConfirmProvider, ToastProvider } from './components/ui';
import { Home } from './pages/Home';
import { Subjects } from './pages/Subjects';
import { SubjectDetail } from './pages/SubjectDetail';
import { Calendar } from './pages/Calendar';
import { ActivityPage } from './pages/ActivityPage';
import { SettingsPage } from './pages/SettingsPage';

const useHydrated = () => {
  const [ok, setOk] = useState(useStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useStore.persist.onFinishHydration(() => setOk(true));
    if (useStore.persist.hasHydrated()) setOk(true);
    return unsub;
  }, []);
  return ok;
};

/** Aplica el mode clar/fosc i el color de la barra d'estat */
const useTheme = () => {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#18161B' : '#FBF6EE'));
      try {
        localStorage.setItem('paurv-theme', theme);
      } catch {
        /* res */
      }
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
};

/** Manté al dia els avisos programats al servidor de notificacions */
const usePushSync = (ready: boolean) => {
  useEffect(() => {
    if (!ready) return;
    let timer = 0;
    const run = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => syncReminders(getData()).catch(() => {}), 3000);
    };
    run();
    const unsub = useStore.subscribe((s, prev) => {
      if (s.subjects !== prev.subjects || s.tasks !== prev.tasks || s.events !== prev.events || s.settings !== prev.settings || s.logs !== prev.logs) run();
    });
    const onVis = () => document.visibilityState === 'visible' && run();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      unsub();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ready]);
};

const Splash = () => (
  <div className="flex min-h-dvh items-center justify-center">
    <div className="paurv-backdrop" />
    <img src="./favicon.svg" alt="PAURV" width={72} height={72} className="animate-pulse rounded-[20px] shadow-soft" />
  </div>
);

export default function App() {
  const hydrated = useHydrated();
  useTheme();
  usePushSync(hydrated);
  useEffect(() => {
    requestPersistence();
  }, []);
  if (!hydrated) return <Splash />;
  return (
    <HashRouter>
      <ToastProvider>
        <ConfirmProvider>
          <Layout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/assignatures" element={<Subjects />} />
              <Route path="/assignatures/:id" element={<SubjectDetail />} />
              <Route path="/calendari" element={<Calendar />} />
              <Route path="/activitat" element={<ActivityPage />} />
              <Route path="/configuracio" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </ConfirmProvider>
      </ToastProvider>
    </HashRouter>
  );
}
