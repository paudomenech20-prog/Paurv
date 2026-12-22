import { useState } from 'react';
import { BellRing, Send } from 'lucide-react';
import { getData, useStore } from '../store/store';
import { disablePush, enablePush, pushEnabled, pushSupport, sendTestPush, syncReminders, upcomingCount } from '../lib/push';
import type { NotificationPrefs } from '../types';
import { Button, inputBase, Toggle, useConfirm, useToast } from './ui';

export const NotificationSettings = () => {
  const prefs = useStore((s) => s.settings.notifications);
  const updateSettings = useStore((s) => s.updateSettings);
  const toast = useToast();
  const confirm = useConfirm();
  const [enabled, setEnabled] = useState(pushEnabled());
  const [busy, setBusy] = useState(false);
  const support = pushSupport();

  const setPref = <K extends keyof NotificationPrefs>(k: K, v: NotificationPrefs[K]) => updateSettings({ notifications: { ...prefs, [k]: v } });

  const enable = async () => {
    setBusy(true);
    try {
      const r = await enablePush(getData());
      setEnabled(true);
      toast(`Notificacions activades${'count' in r && r.count !== undefined ? ` · ${r.count} avisos programats` : ''}`);
    } catch (e) {
      const msg = (e as Error).message;
      await confirm({
        title: 'No s\u2019han pogut activar',
        message:
          msg === 'denied'
            ? 'Has denegat el permís. Per activar-les: Configuració de l\u2019iPhone › Notificacions › PAURV › Permet les notificacions.'
            : msg === 'dismissed'
              ? 'No s\u2019ha concedit el permís. Torna-ho a provar i tria «Permet».'
              : `${msg}. Comprova que tens connexió i torna-ho a provar.`,
        confirmLabel: 'Entesos',
        alert: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    await disablePush();
    setEnabled(false);
    setBusy(false);
    toast('Notificacions desactivades');
  };

  const test = async () => {
    setBusy(true);
    try {
      await syncReminders(getData(), true);
      await sendTestPush();
      toast('Notificació de prova enviada');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid="notification-settings">
      {support === 'install-first' && (
        <p className="rounded-2xl bg-card-2 p-3 text-[14px] leading-relaxed text-ink-2">
          A l'iPhone, les notificacions només funcionen amb PAURV <b className="text-ink">instal·lada a la pantalla d'inici</b> (iOS 16.4 o posterior). Obre-la des de la icona i activa-les aquí.
        </p>
      )}
      {support === 'unsupported' && <p className="rounded-2xl bg-card-2 p-3 text-[14px] text-ink-2">Aquest navegador no permet notificacions push.</p>}
      {support === 'ok' &&
        (enabled ? (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-[15px] font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-sage" /> Activades en aquest dispositiu · {upcomingCount(getData())} avisos programats
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button variant="soft" onClick={test} disabled={busy}>
                <Send size={17} /> Envia'n una de prova
              </Button>
              <Button variant="ghost" onClick={disable} disabled={busy}>
                Desactiva-les
              </Button>
            </div>
          </div>
        ) : (
          <Button className="w-full" onClick={enable} disabled={busy}>
            <BellRing size={18} /> Activa les notificacions
          </Button>
        ))}

      <div className="mt-3 divide-y divide-line">
        <Toggle checked={prefs.exams} onChange={(v) => setPref('exams', v)} label="Exàmens" hint="3 dies abans, el dia abans i el mateix matí" />
        <Toggle checked={prefs.deadlines} onChange={(v) => setPref('deadlines', v)} label="Entregues i dates límit" hint="El dia abans i el mateix dia" />
        <Toggle checked={prefs.sessions} onChange={(v) => setPref('sessions', v)} label="Sessions d'estudi" hint="10 minuts abans, amb els temes planificats" />
        <Toggle checked={prefs.daily} onChange={(v) => setPref('daily', v)} label="Recordatori diari amable" hint="Només si aquell dia encara no has registrat cap avenç" />
        {prefs.daily && (
          <label className="flex items-center justify-between gap-3 py-2">
            <span className="text-[15px] font-semibold">Hora del recordatori</span>
            <input type="time" className={`${inputBase} w-32 shrink-0`} value={prefs.dailyTime} onChange={(e) => e.target.value && setPref('dailyTime', e.target.value)} />
          </label>
        )}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-3">
        Per enviar-les, el servidor de PAURV només guarda els avisos programats (títol, text i hora). El progrés, les notes i la resta de dades es queden al mòbil.
      </p>
    </div>
  );
};
