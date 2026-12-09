import { THEMES } from '../docTypes.js';
import ThemeThumb from './ThemeThumb.jsx';

// Radio cards. Controlled: value is the theme key, onChange gets the new key.
export default function ThemePicker({ value, onChange, name = 'theme' }) {
  return (
    <div className="theme-picker" role="radiogroup" aria-label="Document style">
      {THEMES.map((t) => (
        <label key={t.key} className={`theme-card${value === t.key ? ' is-on' : ''}`}>
          <input type="radio" name={name} value={t.key} checked={value === t.key} onChange={() => onChange(t.key)} />
          <ThemeThumb theme={t.key} />
          <strong>{t.name}</strong>
          <span className="muted">{t.blurb}</span>
        </label>
      ))}
    </div>
  );
}
