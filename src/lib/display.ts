// Display preferences: theme (system/light/dark) and text size. Saved per device in
// localStorage and applied to <html data-theme data-text> by an inline script before paint.

export type ThemePref = 'system' | 'light' | 'dark';
export type TextSize = 'sm' | 'md' | 'lg' | 'xl';

export const THEME_KEY = 'upasona-theme';
export const TEXT_KEY = 'upasona-text-size';
export const THEME_PREFS: readonly ThemePref[] = ['system', 'light', 'dark'];
export const TEXT_SIZES: readonly TextSize[] = ['sm', 'md', 'lg', 'xl'];

export const parseTheme = (v: unknown): ThemePref => (v === 'light' || v === 'dark' ? v : 'system');
export const parseTextSize = (v: unknown): TextSize => (v === 'sm' || v === 'lg' || v === 'xl' ? v : 'md');

export const resolveTheme = (pref: ThemePref, systemDark: boolean): 'light' | 'dark' => (pref === 'system' ? (systemDark ? 'dark' : 'light') : pref);

/** Browser chrome colour per resolved theme (matches --color-bg in globals.css). */
export const THEME_COLOR = { light: '#fbf8f3', dark: '#14110d' } as const;

/** Runs in <head> before paint: keep it dependency-free ES5. */
export const DISPLAY_SCRIPT = `(function(){try{var e=document.documentElement;var p=localStorage.getItem(${JSON.stringify(THEME_KEY)});var d=p==="dark"||(p!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);e.setAttribute("data-theme",d?"dark":"light");var s=localStorage.getItem(${JSON.stringify(TEXT_KEY)});if(s==="sm"||s==="lg"||s==="xl")e.setAttribute("data-text",s)}catch(x){}})()`;
