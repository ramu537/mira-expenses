import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { readThemePreference, saveThemePreference } from "../lib/theme";

const choices = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
];

/** Compact segmented appearance switch (light / dark / follow system). */
export default function ThemeControl() {
  const [preference, setPreference] = useState(readThemePreference);
  useEffect(() => {
    const sync = () => setPreference(document.documentElement.dataset.themePreference || readThemePreference());
    window.addEventListener("mira-theme-change", sync);
    return () => window.removeEventListener("mira-theme-change", sync);
  }, []);
  return (
    <div className="segmented" role="radiogroup" aria-label="Appearance">
      {choices.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={preference === value}
          className="segmented__option"
          onClick={() => { saveThemePreference(value); setPreference(value); }}
        >
          <Icon size={15} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
