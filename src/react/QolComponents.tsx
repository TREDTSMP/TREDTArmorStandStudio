/**
 * QolComponents.tsx - React + Tailwind versions of the three quality-of-life widgets.
 * They use the same pure functions (../qolTools) as the vanilla UI inside index.html.
 *
 *   <DisabledSlotsMatrix value={mask} onChange={setMask} />
 *   <CommandLengthBadge command={cmd} />
 *   <ShareButton getScene={() => scene} />
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  LOCK_ACTIONS, SLOTS, columnMask, disabledSlotsTag, encodeShare, isLocked, lengthStatus, commandLength,
  normalizeDisabledSlots, presetMask, rowMask, setLock, shareHash, toggleMask,
} from '../qolTools';
import type { LengthLevel, LockPreset, Scene } from '../qolTools';

/* ----------------------------- DisabledSlots matrix ----------------------------- */

const PRESETS: ReadonlyArray<{ id: LockPreset; label: string }> = [
  { id: 'lockAll', label: 'Lock All' }, { id: 'lockArmor', label: 'Lock Armor Only' }, { id: 'clear', label: 'Clear All' },
];
const headerBtn = 'rounded px-1.5 py-1 text-sm text-slate-200 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 aria-pressed:text-amber-300';

export interface DisabledSlotsMatrixProps {
  /** Current DisabledSlots integer. */
  value: number;
  onChange: (next: number) => void;
}
export function DisabledSlotsMatrix({ value, onChange }: DisabledSlotsMatrixProps) {
  const id = useId(), mask = normalizeDisabledSlots(value), tag = disabledSlotsTag(mask);
  const set = (m: number) => onChange(normalizeDisabledSlots(m));
  return (
    <section aria-labelledby={`${id}-h`} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <h2 id={`${id}-h`} className="pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Slot locks · DisabledSlots</h2>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Quick lock presets">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => set(presetMask(p.id))}
            className="rounded-md border border-slate-700 px-2 py-1.5 text-xs hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400">{p.label}</button>
        ))}
      </div>
      <table className="mt-3 w-full border-separate border-spacing-y-1 text-sm">
        <caption className="sr-only">Armor stand slot locks: one row per equipment slot, one column per kind of lock</caption>
        <thead>
          <tr>
            <th scope="col" className="pb-1 text-left text-[11px] font-medium uppercase tracking-wider text-slate-500">Slot</th>
            {LOCK_ACTIONS.map((a) => {
              const full = (mask & columnMask(a.id)) === columnMask(a.id);
              return (
                <th key={a.id} scope="col" className="pb-1 text-center">
                  <button type="button" aria-pressed={full} aria-label={`Toggle ${a.label} for every slot`} title={a.label}
                    onClick={() => set(toggleMask(mask, columnMask(a.id)))}
                    className={`${headerBtn} text-[11px] font-medium uppercase tracking-wider`}>{a.short}</button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {SLOTS.map((s) => {
            const full = (mask & rowMask(s.id)) === rowMask(s.id);
            return (
              <tr key={s.id}>
                <th scope="row" className="text-left">
                  <button type="button" aria-pressed={full} aria-label={`Toggle every lock for ${s.label}`} onClick={() => set(toggleMask(mask, rowMask(s.id)))} className={headerBtn}>{s.label}</button>
                </th>
                {LOCK_ACTIONS.map((a) => (
                  <td key={a.id} className="text-center">
                    <input type="checkbox" className="h-5 w-5 cursor-pointer accent-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
                      checked={isLocked(mask, s.id, a.id)} aria-label={`${s.label}: ${a.label}`}
                      title={`${a.label} ${s.label} = ${1 << (s.index + a.shift)} (1 << ${s.index + a.shift})`}
                      onChange={(e) => set(setLock(mask, s.id, a.id, e.target.checked))} />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
        <code role="status" aria-live="polite" className={`min-w-0 truncate text-[13px] ${tag ? 'text-amber-300' : 'text-slate-500'}`}>{tag || 'DisabledSlots omitted (nothing locked)'}</code>
        <label className="flex shrink-0 items-center gap-2 text-[11px] text-slate-400">Value
          <input type="number" min={0} max={presetMask('lockAll')} step={1} value={mask} onChange={(e) => set(Number(e.target.value))}
            className="w-24 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-right text-sm text-slate-100" />
        </label>
      </div>
    </section>
  );
}

/* ----------------------------- command length badge ----------------------------- */

const LEVEL_CLASS: Record<LengthLevel, string> = {
  ok: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  warn: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  error: 'border-rose-500/50 bg-rose-500/10 text-rose-300',
};
const LEVEL_ICON: Record<LengthLevel, string> = { ok: '●', warn: '▲', error: '■' };   // shapes as well as colours

export function CommandLengthBadge({ command }: { command: string }) {
  const { chars, bytes } = commandLength(command), st = lengthStatus(chars);
  const [announced, setAnnounced] = useState(st.label);
  useEffect(() => { setAnnounced(st.label); }, [st.label]);                      // the live region changes with the level, not with every keystroke
  return (
    <>
      <span title={`${chars} characters, ${bytes} bytes (UTF-8). ${st.hint}`} data-level={st.level}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${LEVEL_CLASS[st.level]}`}>
        <span aria-hidden="true">{LEVEL_ICON[st.level]}</span>
        <span>{chars.toLocaleString('en-US')} chars</span>
        <span className="opacity-75">· {st.label}</span>
      </span>
      <span className="sr-only" role="status" aria-live="polite">{announced}</span>
    </>
  );
}

/* ----------------------------- share button ----------------------------- */

export interface ShareButtonProps {
  /** Returns a validated Scene (run your state through sanitizeScene first). */
  getScene: () => Scene;
  /** Optional hook for your own toast system; the button also shows its own status text. */
  onToast?: (message: string) => void;
}
export function ShareButton({ getScene, onToast }: ShareButtonProps) {
  const [status, setStatus] = useState(''), timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = useCallback((m: string) => {
    setStatus(m); onToast?.(m); clearTimeout(timer.current); timer.current = setTimeout(() => setStatus(''), 3500);
  }, [onToast]);
  const copy = useCallback(async () => {
    try {
      const hash = shareHash(await encodeShare(getScene()));
      window.history.replaceState(null, '', hash);                                // write #s=... to location.hash without a history entry
      const url = window.location.href;
      await navigator.clipboard.writeText(url);
      say(`Link copied (${url.length.toLocaleString('en-US')} characters)`);
    } catch { say('Could not copy the link'); }
  }, [getScene, say]);
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={copy} title="Copy a link that restores this whole scene"
        className="rounded-md border border-emerald-500/50 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400">
        <span aria-hidden="true">🔗 </span>Copy shareable link
      </button>
      <span role="status" aria-live="polite" className="text-[11px] text-slate-400">{status}</span>
    </span>
  );
}
