import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Check, RotateCcw, Save, Trash2 } from 'lucide-react';
import { getAppearance, type Appearance } from '@/core/appearance';
import { COLOR_PALETTES, STYLE_PRESETS, type BoardStyle } from '@/core/style-presets';
import type { Project } from '@/core/schema';
import { subscribeToDataCleared } from '@/services/storage/data-sync';
import {
  deleteStylePreset,
  loadStylePresets,
  saveStylePreset,
  STYLE_PRESETS_STORAGE_KEY,
  type SavedStylePreset,
} from '@/services/storage/style-presets';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useTranslation } from '@/app/language';

function RangeControl({
  label,
  value,
  min,
  max,
  onPreview,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onPreview: (value: number) => void;
  onCommit: (value: number) => void;
}) {
  const t = useTranslation();
  const pending = useRef<number | null>(null);
  function finish() {
    if (pending.current === null) return;
    const next = pending.current;
    pending.current = null;
    onCommit(next);
  }
  return (
    <label className="style-range">
      <span>
        {label}
        <output>
          {value} {t('px')}
        </output>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          pending.current = next;
          onPreview(next);
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onKeyUp={finish}
        onBlur={finish}
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="style-toggle">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="style-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

export function CustomizationPanel({
  open,
  project,
  onClose,
  onPreview,
  onCommit,
  onStyle,
  onPalette,
}: {
  open: boolean;
  project: Project;
  onClose: () => void;
  onPreview: (appearance: Appearance) => void;
  onCommit: (appearance: Appearance) => void;
  onStyle: (style: BoardStyle) => void;
  onPalette: (colors: string[]) => void;
}) {
  const t = useTranslation();
  const appearance = getAppearance(project);
  const [initialPresets] = useState(() => {
    try {
      return { presets: loadStylePresets(), error: '' };
    } catch {
      return {
        presets: [] as SavedStylePreset[],
        error: 'Saved styles could not be loaded from this device.',
      };
    }
  });
  const [presets, setPresets] = useState(initialPresets.presets);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(initialPresets.error);
  useEffect(() => {
    function reloadPresets() {
      try {
        setPresets(loadStylePresets());
        setError('');
      } catch {
        setPresets([]);
        setError('Saved styles could not be loaded from this device.');
      }
    }
    if (open) reloadPresets();
    function storageChanged(event: StorageEvent) {
      if (event.key === STYLE_PRESETS_STORAGE_KEY || event.key === null) reloadPresets();
    }
    window.addEventListener('storage', storageChanged);
    const unsubscribeClear = subscribeToDataCleared(reloadPresets);
    return () => {
      window.removeEventListener('storage', storageChanged);
      unsubscribeClear();
    };
  }, [open]);
  function change<K extends keyof Appearance>(key: K, value: Appearance[K]) {
    onCommit({ ...appearance, [key]: value });
  }
  function range(key: keyof Appearance, label: string, min: number, max: number) {
    return (
      <RangeControl
        key={key}
        label={t(label)}
        value={appearance[key] as number}
        min={min}
        max={max}
        onPreview={(value) => onPreview({ ...appearance, [key]: value })}
        onCommit={(value) => change(key, value)}
      />
    );
  }
  return (
    <Dialog open={open} onClose={onClose} title={t('Customize list')} className="customize-dialog">
      <p className="style-intro">{t('Changes preview live and save with this project.')}</p>
      <Section title={t('Style presets')}>
        <div className="style-preset-grid">
          {STYLE_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              className="style-preset"
              onClick={() => onStyle(preset.style)}
            >
              <span
                className={`preset-preview preset-preview-${preset.name.toLowerCase()}`}
                aria-hidden="true"
              >
                <i />
                <i />
                <i />
              </span>
              <strong>{t(preset.name)}</strong>
              <small>{t(preset.description)}</small>
            </button>
          ))}
        </div>
      </Section>
      <Section title={t('Items and spacing')}>
        {range('itemSize', 'Item size', 48, 160)}
        {range('itemGap', 'Item spacing', 0, 24)}
        {range('tierPadding', 'Tier padding', 0, 32)}
      </Section>
      <Section title={t('Tier labels')}>
        {range('labelWidth', 'Label width', 48, 200)}
        {range('labelFontSize', 'Label font size', 12, 40)}
        <div className="style-choice-row">
          <span>{t('Alignment')}</span>
          <fieldset className="style-segments" aria-label={t('Label alignment')}>
            {(
              [
                { value: 'left', Icon: AlignLeft },
                { value: 'center', Icon: AlignCenter },
                { value: 'right', Icon: AlignRight },
              ] as const
            ).map(({ value, Icon }) => (
              <button
                key={value}
                type="button"
                aria-label={
                  value === 'left'
                    ? t('Align labels left')
                    : value === 'center'
                      ? t('Align labels center')
                      : t('Align labels right')
                }
                aria-pressed={appearance.labelAlign === value}
                onClick={() => change('labelAlign', value)}
              >
                <Icon size={17} />
              </button>
            ))}
          </fieldset>
        </div>
        <Toggle
          label={t('Bold labels')}
          checked={appearance.labelBold}
          onChange={(value) => change('labelBold', value)}
        />
      </Section>
      <Section title={t('Board')}>
        <div className="style-palettes">
          {COLOR_PALETTES.map((palette) => (
            <button
              key={palette.name}
              type="button"
              className="style-palette"
              aria-label={t('Use {palette} colors', { palette: t(palette.name) })}
              onClick={() => onPalette(palette.colors)}
            >
              <span aria-hidden="true">
                {palette.colors.map((color) => (
                  <i key={color} style={{ background: color }} />
                ))}
              </span>
              {t(palette.name)}
            </button>
          ))}
        </div>
        <Toggle
          label={t('Tint rows with tier colors')}
          checked={appearance.rowTint}
          onChange={(value) => change('rowTint', value)}
        />
        <label className="style-choice-row">
          <span>{t('Row borders')}</span>
          <select
            aria-label={t('Row borders')}
            value={appearance.borderStyle}
            onChange={(event) =>
              change('borderStyle', event.target.value as Appearance['borderStyle'])
            }
          >
            <option value="none">{t('None')}</option>
            <option value="solid">{t('Solid')}</option>
            <option value="dashed">{t('Dashed')}</option>
          </select>
        </label>
        {range('tierGap', 'Tier spacing', 0, 24)}
      </Section>
      <Section title={t('Image appearance')}>
        <label className="style-choice-row">
          <span>{t('Image fitting')}</span>
          <select
            aria-label={t('Image fitting')}
            value={appearance.imageFit}
            onChange={(event) => change('imageFit', event.target.value as Appearance['imageFit'])}
          >
            <option value="cover">{t('Crop to fill')}</option>
            <option value="contain">{t('Fit entire image')}</option>
          </select>
        </label>
        {range('itemRadius', 'Corner radius', 0, 32)}
        {project.itemShape === 'circle' ? (
          <p className="style-help">{t('Circle shapes keep circular corners.')}</p>
        ) : null}
        <Toggle
          label={t('Item borders')}
          checked={appearance.itemBorder}
          onChange={(value) => change('itemBorder', value)}
        />
        <Toggle
          label={t('Item shadows')}
          checked={appearance.itemShadow}
          onChange={(value) => change('itemShadow', value)}
        />
      </Section>
      <Section title={t('PNG export')}>
        <p className="style-help">{t('Choose what appears in the exported image.')}</p>
        <Toggle
          label={t('Include title')}
          checked={appearance.exportTitle}
          onChange={(value) => change('exportTitle', value)}
        />
        <Toggle
          label={t('Include Unranked')}
          checked={appearance.exportUnranked}
          onChange={(value) => change('exportUnranked', value)}
        />
        <Toggle
          label={t('Include footer')}
          checked={appearance.exportFooter}
          onChange={(value) => change('exportFooter', value)}
        />
        <Toggle
          label={t('Transparent background')}
          checked={appearance.exportTransparent}
          onChange={(value) => change('exportTransparent', value)}
        />
      </Section>
      <Section title={t('Your saved styles')}>
        <p className="style-help">
          {t(
            'Reuse colors, shape, layout, and export options across projects on this device. Saving the same name replaces that style.',
          )}
        </p>
        <form
          className="style-save-form"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              setPresets(
                saveStylePreset(name, {
                  appearance,
                  itemShape: project.itemShape ?? 'square',
                  colors: project.tiers.map((tier) => tier.color),
                }),
              );
              setName('');
              setError('');
              setMessage('Style saved on this device.');
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'Could not save this style.');
            }
          }}
        >
          <input
            className="text-input"
            aria-label={t('Style name')}
            placeholder={t('Style name')}
            maxLength={40}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <Button size="sm" type="submit" disabled={!name.trim()}>
            <Save size={14} /> {t('Save style')}
          </Button>
        </form>
        <div className="saved-style-list">
          {presets.map((preset) => (
            <div key={preset.id}>
              <button
                type="button"
                onClick={() => {
                  onStyle(preset.style);
                  setMessage(t('Applied {name}.', { name: preset.name }));
                }}
              >
                {preset.name}
              </button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t('Delete style {name}', { name: preset.name })}
                onClick={() => {
                  try {
                    setPresets(deleteStylePreset(preset.id));
                    setError('');
                    setMessage('Style deleted.');
                  } catch {
                    setError('Could not delete this style.');
                  }
                }}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
        </div>
        {message ? <output className="style-help">{t(message)}</output> : null}
        {error ? (
          <p role="alert" className="text-danger">
            {t(error)}
          </p>
        ) : null}
      </Section>
      <div className="style-panel-actions">
        <Button variant="ghost" onClick={() => onStyle(STYLE_PRESETS[1].style)}>
          <RotateCcw size={15} /> {t('Reset style')}
        </Button>
        <Button variant="primary" onClick={onClose}>
          <Check size={15} /> {t('Done')}
        </Button>
      </div>
    </Dialog>
  );
}
