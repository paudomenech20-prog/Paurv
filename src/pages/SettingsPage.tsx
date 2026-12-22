import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, Clock3, Download, HardDrive, Info, Monitor, Moon, ShieldCheck, Smartphone, SquarePlus, Sun, Trash2, Upload } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { getData, useStore } from '../store/store';
import { backupFileName, buildBackup, parseBackup, type ParsedBackup } from '../lib/backup';
import { isStandalone, requestPersistence, storageStatus } from '../lib/storage';
import type { ThemeMode } from '../types';
import { PageHeader } from '../components/Layout';
import { Button, Card, cx, inputBase, inputCls, Segmented, Sheet, Toggle, useConfirm, useToast } from '../components/ui';
import { NotificationSettings } from '../components/NotificationSettings';
import { PhaseManager } from '../components/Forms';

const Section = ({ title, icon, children, desc }: { title: string; icon: ReactNode; children: ReactNode; desc?: string }) => (
  <Card className="p-5">
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-card-2 text-ink-2">{icon}</span>
      <div>
        <h2 className="font-display text-lg font-bold leading-tight">{title}</h2>
        {desc && <p className="mt-0.5 text-sm text-ink-2">{desc}</p>}
      </div>
    </div>
    {children}
  </Card>
);

export const SettingsPage = () => {
  const settings = useStore((s) => s.settings);
  const setTheme = useStore((s) => s.setTheme);
  const setName = useStore((s) => s.setName);
  const updateSettings = useStore((s) => s.updateSettings);
  const replaceAll = useStore((s) => s.replaceAll);
  const resetAll = useStore((s) => s.resetAll);
  const counts = useStore(useShallow((s) => ({ subjects: s.subjects.length, tasks: s.tasks.length, events: s.events.length, logs: s.logs.length })));
  const confirm = useConfirm();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Extract<ParsedBackup, { ok: true }> | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<string>('');
  const [name, setLocalName] = useState(settings.name);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
    navigator.storage
      ?.estimate?.()
      .then((e) => e.usage !== undefined && setUsage(`${(e.usage / 1024).toFixed(0)} kB`))
      .catch(() => {});
  }, []);

  const exportBackup = async () => {
    const json = JSON.stringify(buildBackup(getData()), null, 2);
    const fileName = backupFileName();
    const file = new File([json], fileName, { type: 'application/json' });
    // A l'iPhone, el full de compartir permet «Desa a Fitxers»
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Còpia de PAURV' });
        toast('Còpia preparada');
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    downloadBackup(json, fileName);
  };

  const downloadBackup = (json = JSON.stringify(buildBackup(getData()), null, 2), fileName = backupFileName()) => {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Còpia descarregada');
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    const res = parseBackup(text);
    if (fileRef.current) fileRef.current.value = '';
    if (!res.ok) {
      await confirm({ title: 'No es pot importar', message: res.error, confirmLabel: 'Entesos', alert: true });
      return;
    }
    setPending(res);
  };

  const applyImport = async () => {
    if (!pending) return;
    replaceAll(pending.data);
    localStorage.setItem('paurv-theme', pending.data.settings.theme);
    setLocalName(pending.data.settings.name);
    setPending(null);
    toast('Còpia restaurada');
  };

  const wipe = async () => {
    const ok = await confirm({
      title: 'Vols esborrar totes les dades?',
      message: 'S\u2019eliminaran assignatures, tasques, esdeveniments i historial. Et recomanem exportar abans una còpia.',
      confirmLabel: 'Continua',
      danger: true,
    });
    if (!ok) return;
    const sure = await confirm({ title: 'N\u2019estàs segura?', message: 'Aquesta acció no es pot desfer.', confirmLabel: 'Esborra-ho tot', danger: true });
    if (!sure) return;
    resetAll();
    localStorage.setItem('paurv-theme', 'light');
    toast('Dades esborrades');
  };

  const standalone = isStandalone();

  return (
    <div>
      <PageHeader title="Configuració" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Section title="Aparença" icon={<Sun size={20} />}>
            <Segmented<ThemeMode>
              value={settings.theme}
              onChange={(t) => setTheme(t)}
              options={[
                { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun size={16} /> Clar</span> },
                { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon size={16} /> Fosc</span> },
                { value: 'system', label: <span className="inline-flex items-center gap-1.5"><Monitor size={16} /> Sistema</span> },
              ]}
            />
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">Com et dius? (per a la salutació, opcional)</span>
              <input
                className={inputCls}
                value={name}
                maxLength={30}
                placeholder="El teu nom"
                onChange={(e) => setLocalName(e.target.value)}
                onBlur={() => setName(name.trim())}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
            </label>
          </Section>

          <Section title="Notificacions" icon={<Bell size={20} />} desc="Avisos al mòbil, com els d'una app.">
            <NotificationSettings />
          </Section>

          <Section title="El teu dia d'estudi" icon={<Clock3 size={20} />}>
            <label className="flex items-center justify-between gap-3">
              <span>
                <span className="block text-[15px] font-semibold">El dia acaba a les</span>
                <span className="block text-[13px] text-ink-2">Si estudies després de mitjanit, compta per al dia anterior.</span>
              </span>
              <select
                aria-label="Hora en què acaba el dia"
                className={`${inputBase} w-28 shrink-0`}
                value={settings.dayEndsAt}
                onChange={(e) => updateSettings({ dayEndsAt: Number(e.target.value) })}
              >
                {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-2 border-t border-line pt-1">
              <Toggle
                checked={settings.showPace}
                onChange={(v) => updateSettings({ showPace: v })}
                label="Ritme orientatiu per als exàmens"
                hint="Quant cal avançar cada dia per arribar a temps. Només informatiu."
              />
            </div>
          </Section>

          <Section title="Fases d'estudi" icon={<Info size={20} />} desc="Caselles disponibles a cada tema. Són independents del percentatge.">
            <PhaseManager />
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Còpies de seguretat" icon={<HardDrive size={20} />} desc="Desa un fitxer JSON amb totes les dades i restaura'l quan vulguis.">
            <div className="grid gap-2 sm:grid-cols-2">
              <Button onClick={exportBackup}>
                <Download size={18} /> Exporta una còpia
              </Button>
              <Button variant="soft" onClick={() => fileRef.current?.click()}>
                <Upload size={18} /> Importa una còpia
              </Button>
            </div>
            <button type="button" className="mt-2 min-h-10 text-sm font-semibold text-ink-2 underline underline-offset-4" onClick={() => downloadBackup()}>
              O descarrega el fitxer directament
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} data-testid="import-input" />
            <p className="mt-2 text-xs text-ink-3">
              Ara mateix: {counts.subjects} assignatures · {counts.tasks} tasques · {counts.events} esdeveniments · {counts.logs} registres d'activitat.
            </p>
          </Section>

          <Section title="Emmagatzematge" icon={<ShieldCheck size={20} />}>
            <ul className="space-y-2 text-[14.5px]">
              <li className="flex items-start gap-2">
                <span className={cx('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', storageStatus.idb ? 'bg-sage' : 'bg-rose')} />
                Les dades es desen automàticament en aquest dispositiu (IndexedDB, amb còpia a localStorage){usage && ` · ${usage}`}.
              </li>
              <li className="flex items-start gap-2">
                <span className={cx('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', persisted ? 'bg-sage' : 'bg-butter')} />
                {persisted ? 'Emmagatzematge persistent concedit pel navegador.' : 'El navegador no ha confirmat l\u2019emmagatzematge persistent.'}
                {!persisted && (
                  <button type="button" className="ml-1 font-semibold underline underline-offset-4" onClick={async () => setPersisted(await requestPersistence())}>
                    Demana-ho
                  </button>
                )}
              </li>
              <li className="flex items-start gap-2">
                <span className={cx('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', standalone ? 'bg-sage' : 'bg-butter')} />
                {standalone ? 'PAURV s\u2019està executant com a aplicació instal·lada.' : 'Ara s\u2019està utilitzant des del navegador.'}
              </li>
            </ul>
            <p className="mt-3 rounded-2xl bg-card-2 p-3 text-[13px] leading-relaxed text-ink-2">
              A l'iPhone, l'app de la pantalla d'inici i Safari guarden les dades per separat. Fes servir sempre la icona de PAURV i exporta una còpia de tant en tant.
            </p>
          </Section>

          {!standalone && (
            <Section title="Instal·la PAURV a l'iPhone" icon={<Smartphone size={20} />}>
              <ol className="space-y-2.5 text-[14.5px]">
                <li className="flex gap-3"><b className="font-display text-lg leading-none">1</b> Obre aquest enllaç amb Safari.</li>
                <li className="flex gap-3"><b className="font-display text-lg leading-none">2</b> Toca el botó Compartir (el quadrat amb la fletxa).</li>
                <li className="flex gap-3"><b className="font-display text-lg leading-none">3</b> Tria <span className="inline-flex items-center gap-1 font-semibold"><SquarePlus size={16} /> Afegir a la pantalla d'inici</span>.</li>
                <li className="flex gap-3"><b className="font-display text-lg leading-none">4</b> Obre PAURV des de la nova icona.</li>
              </ol>
            </Section>
          )}

          <Section title="Zona de perill" icon={<Trash2 size={20} />}>
            <Button variant="soft" className="w-full text-[#C9576A] dark:text-[#F0A0AE]" onClick={wipe}>
              <Trash2 size={18} /> Esborra totes les dades
            </Button>
          </Section>

          <p className="px-1 pb-2 text-center text-xs text-ink-3">PAURV 1.0 · Cada petit progrés compta</p>
        </div>
      </div>

      <Sheet
        open={!!pending}
        onClose={() => setPending(null)}
        title="Restaurar la còpia?"
        footer={
          <div className="flex gap-3">
            <Button variant="soft" className="flex-1" onClick={() => setPending(null)}>
              Cancel·la
            </Button>
            <Button className="flex-1" onClick={applyImport}>
              Restaura
            </Button>
          </div>
        }
      >
        {pending && (
          <div className="space-y-3 pb-2">
            <p className="text-[15px] text-ink-2">
              La còpia és vàlida i es va crear el <b className="text-ink">{new Date(pending.exportedAt).toLocaleString('ca-ES')}</b>. Conté:
            </p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(pending.summary).map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-card-2 p-3">
                  <p className="font-display text-2xl font-extrabold">{v}</p>
                  <p className="text-sm capitalize text-ink-2">{k}</p>
                </div>
              ))}
            </div>
            <p className="rounded-2xl bg-[#F7E8C2] p-3 text-sm font-medium text-[#6B4F10] dark:bg-[#43391F] dark:text-[#F0D58C]">
              Les dades actuals se substituiran per les de la còpia.
            </p>
          </div>
        )}
      </Sheet>
    </div>
  );
};
