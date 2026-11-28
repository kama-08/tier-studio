import { Monitor, Moon, Sun } from 'lucide-react';
import { useThemeStore, type ThemePreference } from '@/app/theme';
import { Button } from './button';
import { useTranslation } from '@/app/language';

export function ThemeToggle() {
  const t = useTranslation();
  const theme = useThemeStore((state) => state.theme);
  const setPreference = useThemeStore((state) => state.setPreference);
  const next = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'light' ? t('Switch to light theme') : t('Switch to dark theme');
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={() => setPreference(next)}
    >
      {theme === 'dark' ? (
        <Sun size={17} aria-hidden="true" />
      ) : (
        <Moon size={17} aria-hidden="true" />
      )}
    </Button>
  );
}

const options = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
] satisfies { value: ThemePreference; label: string; Icon: typeof Sun }[];

export function ThemeOptions() {
  const t = useTranslation();
  const preference = useThemeStore((state) => state.preference);
  const setPreference = useThemeStore((state) => state.setPreference);
  return (
    <fieldset className="theme-options">
      <legend className="field-label">{t('Color theme')}</legend>
      <div className="theme-option-grid">
        {options.map(({ value, label, Icon }) => (
          <label className="theme-option" key={value}>
            <input
              type="radio"
              name="color-theme"
              value={value}
              checked={preference === value}
              onChange={() => setPreference(value)}
            />
            <span className="theme-preview" data-preview={value} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="theme-option-label">
              <Icon size={15} aria-hidden="true" />
              <span>{t(label)}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
