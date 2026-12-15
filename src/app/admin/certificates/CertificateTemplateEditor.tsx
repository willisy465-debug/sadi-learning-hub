'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { certificateFields, type CertificateLayout } from '@/lib/certificate-layout';

const numericFields = [['x', 'Left %'], ['y', 'Top %'], ['width', 'Width %'], ['height', 'Height %']] as const;
const input = 'w-full rounded-lg border border-brand-line bg-white px-2 py-2 text-sm text-brand-ink';

export function CertificateTemplateEditor({ activeId, name, initialLayout }: {
  activeId: string; name: string; initialLayout: CertificateLayout;
}) {
  const router = useRouter();
  const [layout, setLayout] = useState(initialLayout);
  const [preview, setPreview] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const mode = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') || 'preview';
    const data = new FormData(form);
    data.set('mode', mode);
    data.set('layout', JSON.stringify(layout));
    data.set('activeId', activeId);
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/certificate-template', { method: 'POST', body: data });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.error || (response.status === 413 ? 'Files must total under 4 MB.' : 'Template request failed.'));
      }
      if (mode === 'preview') {
        setPreview(URL.createObjectURL(await response.blob()));
        setMessage('Preview generated. Check the positions, font and QR space before activating.');
      } else {
        setPreview('');
        setMessage('Template activated.');
        router.refresh();
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Template request failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2 items-start">
      <form onSubmit={submit} className="space-y-5 rounded-xl border border-brand-line bg-white p-5">
        <p className="text-sm text-slate-600">{activeId
          ? 'An active template is configured. Leave any file field blank to reuse the current file. Activating a revision does not change certificates already linked to a template.'
          : 'No template is active yet. Upload all three required files to begin.'}</p>
        <label className="block text-sm font-medium">Template name
          <input name="name" defaultValue={name} required maxLength={100} className={input} />
        </label>
        {([
          ['pdf', 'Blank certificate PDF', 'application/pdf,.pdf'],
          ['director', 'Director signature', 'image/png,image/jpeg'],
          ['administration', 'Head of Administration signature', 'image/png,image/jpeg'],
          ['font', 'Matching font (optional)', '.ttf,.otf'],
        ] as const).map(([field, label, accept]) => (
          <label key={field} className="block text-sm font-medium">{label}
            <input name={field} type="file" accept={accept} required={!activeId && field !== 'font'} className={input} />
          </label>
        ))}
        <p className="text-xs text-slate-600">Transparent PNG signatures work best. Keep uploads under 4 MB combined.</p>
        {activeId && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="defaultFont" /> Use the default font instead of the current uploaded font
        </label>}
        <p className="text-xs text-slate-600">Positions and box sizes are percentages measured from the top left. Text size is in points.</p>
        {certificateFields.map(([key, title]) => {
          const field = layout[key];
          const update = (patch: Partial<CertificateLayout['learnerName']>) =>
            setLayout((previous) => ({ ...previous, [key]: { ...previous[key], ...patch } }));
          return (
            <fieldset key={key} className="rounded-lg border border-brand-line p-3 space-y-3">
              <legend className="px-1 text-sm font-semibold text-brand-ink">{title}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {numericFields.map(([dimension, label]) => <label key={dimension} className="text-xs text-slate-600">{label}
                  <input type="number" step="0.1" min={dimension === 'x' || dimension === 'y' ? 0 : 1}
                    max={dimension === 'x' || dimension === 'y' ? 99 : 100} required
                    value={Number.isFinite(field[dimension]) ? field[dimension] : ''}
                    className={input} onChange={(event) => update({ [dimension]: event.currentTarget.valueAsNumber })} />
                </label>)}
              </div>
              {'size' in field && <div className="grid grid-cols-3 gap-2">
                <label className="text-xs text-slate-600">Text size
                  <input type="number" min={6} max={120} step="0.5" required aria-label={`${title} text size`}
                    value={Number.isFinite(field.size) ? field.size : ''} className={input}
                    onChange={(event) => update({ size: event.currentTarget.valueAsNumber })} />
                </label>
                <label className="text-xs text-slate-600">Color
                  <input type="color" value={field.color} className={`${input} h-9`}
                    onChange={(event) => update({ color: event.currentTarget.value })} />
                </label>
                <label className="text-xs text-slate-600">Alignment
                  <select value={field.align} className={input}
                    onChange={(event) => update({ align: event.currentTarget.value as 'left' | 'center' | 'right' })}>
                    <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
                  </select>
                </label>
              </div>}
            </fieldset>
          );
        })}
        <div className="flex flex-wrap gap-3">
          <button type="submit" value="preview" disabled={busy} className="btn-secondary">Preview PDF</button>
          <button type="submit" value="save" disabled={busy} className="btn-primary">Activate template</button>
        </div>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <p role="status" className="text-sm text-slate-600">{busy ? 'Rendering certificate…' : message}</p>
      </form>
      <aside className="rounded-xl border border-brand-line bg-white p-4 xl:sticky xl:top-24">
        <h2 className="mb-3 text-lg font-semibold">Sample certificate preview</h2>
        {preview ? <>
          <iframe src={preview} title="Sample certificate PDF" className="h-[520px] w-full rounded border border-brand-line" />
          <a href={preview} download="sadi-certificate-preview.pdf" className="mt-3 inline-block text-sm font-semibold underline">Download preview PDF</a>
        </> : <p className="text-sm text-slate-600">Select Preview PDF to check the layout with sample details. The sample QR does not verify as an issued certificate.</p>}
      </aside>
    </div>
  );
}
