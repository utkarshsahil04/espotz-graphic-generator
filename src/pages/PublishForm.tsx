import { PRICE_MAX, PRICE_MIN, type Check } from '../lib/checks';
import { groupChecks, type CheckItem } from '../lib/editorLists';
import { RULES, splitSale } from '../lib/market';
import type { Template } from '../lib/template';
import { Field, ec } from './ui';

const FIELD_IDS = { name: 'publish-name', price: 'publish-price', rights: 'publish-rights' } as const;
interface Props { template: Template; checks: Check[]; onChange: (patch: Partial<Template>, gesture?: string) => void; onGo: (item: CheckItem) => void; onTryLong: () => void }

/** Step 4: the last details, and everything still to fix before sending. */
export function PublishForm({ template, checks, onChange, onGo, onTryLong }: Props) {
  const split = splitSale(template.priceEc || 0);
  const go = (item: CheckItem) => {
    const field = item.target && FIELD_IDS[item.target as keyof typeof FIELD_IDS];
    if (field) document.getElementById(field)?.focus(); else onGo(item);
  };
  return (
    <>
      <h2>Publish</h2>
      <label className="field">Design name<input id={FIELD_IDS.name} maxLength={40} value={template.name} onChange={e => onChange({ name: e.target.value }, 'name')} /></label>
      <Field label="Description">{fid => <textarea id={fid} rows={3} maxLength={160} value={template.description} onChange={e => onChange({ description: e.target.value }, 'description')} />}</Field>
      <label className="field">Price in EC<input id={FIELD_IDS.price} type="number" min={PRICE_MIN} max={PRICE_MAX} value={template.priceEc || ''} onChange={e => onChange({ priceEc: e.target.valueAsNumber || 0 }, 'price')} /></label>
      <p className="hint">You earn {ec(split.designerEc)} per sale ({RULES.designerPercent}%). Espotz keeps {ec(split.espotzEc)}.</p>
      <label className="check top"><input id={FIELD_IDS.rights} type="checkbox" checked={template.rightsConfirmed} onChange={e => onChange({ rightsConfirmed: e.target.checked })} /> I made this artwork or have the right to sell it. It has no game characters or logos I don't own.</label>

      <h3>Checklist</h3>
      {checks.length === 0 && <p className="good">Everything looks good.</p>}
      {groupChecks(checks).map(g => (
        <section key={g.title} className="check-group">
          <h4>{g.title}</h4>
          <ul className="checks">{g.items.map((item, i) => <li key={i} className={item.check.level}><button type="button" disabled={!item.target} onClick={() => go(item)}><b>{item.check.level === 'error' ? 'Fix' : 'Check'}</b><span>{item.text}</span></button></li>)}</ul>
        </section>
      ))}
      <p className="hint">Before you send it, make sure long team names still fit.</p>
      <button type="button" className="secondary wide" onClick={onTryLong}>Preview with very long names</button>
    </>
  );
}
