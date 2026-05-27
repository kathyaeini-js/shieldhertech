/**
 * SheShield Global Theme Loader
 * Runs on EVERY page to apply saved theme (dark/light) and accent color.
 * Include BEFORE other scripts to prevent flash of wrong theme.
 */
(function() {
    try {
        const userObj = JSON.parse(localStorage.getItem("sheshield_user") || "{}");
        const userId = userObj.id || userObj.email || "guest";
        const settingsKey = `sheshield_settings_${userId}`;
        const settings = JSON.parse(localStorage.getItem(settingsKey) || "{}");

        // 1. Dark / Light Mode
        if (settings.darkMode === false) {
            document.body.classList.add('light-mode');
        } else {
            document.body.classList.remove('light-mode');
        }

        // 2. Accent Color — override CSS custom properties
        if (settings.accentColor && settings.accentColor !== '#7B2FBE') {
            applyAccentColor(settings.accentColor);
        }
    } catch(e) {
        // Default: dark mode, purple accent — do nothing
    }
})();

/**
 * Apply an accent color hex to all relevant CSS variables.
 * Generates lighter and darker shades automatically.
 */
function applyAccentColor(hex) {
    if (!hex) return;
    const root = document.documentElement;

    // Parse hex to RGB
    const r = parseInt(hex.slice(1,3), 16);
    const g = parseInt(hex.slice(3,5), 16);
    const b = parseInt(hex.slice(5,7), 16);

    // Lighter shade (+40 each channel, capped at 255)
    const lr = Math.min(255, r + 40);
    const lg = Math.min(255, g + 40);
    const lb = Math.min(255, b + 40);
    const lightHex = '#' + [lr,lg,lb].map(c => c.toString(16).padStart(2,'0')).join('');

    // Darker shade (-40 each channel, floored at 0)
    const dr = Math.max(0, r - 40);
    const dg = Math.max(0, g - 40);
    const db = Math.max(0, b - 40);
    const darkHex = '#' + [dr,dg,db].map(c => c.toString(16).padStart(2,'0')).join('');

    // Set CSS variables
    root.style.setProperty('--color-primary', hex);
    root.style.setProperty('--color-primary-light', lightHex);
    root.style.setProperty('--color-primary-dark', darkHex);
    root.style.setProperty('--color-border', `rgba(${r}, ${g}, ${b}, 0.3)`);
    root.style.setProperty('--color-border-glow', `rgba(${r}, ${g}, ${b}, 0.6)`);
    root.style.setProperty('--shadow-glow-primary', `0 0 20px rgba(${r}, ${g}, ${b}, 0.4)`);
    root.style.setProperty('--color-surface', `rgba(${Math.floor(r*0.16)}, ${Math.floor(g*0.16)}, ${Math.floor(b*0.16)}, 0.6)`);
    root.style.setProperty('--color-surface-hover', `rgba(${Math.floor(r*0.23)}, ${Math.floor(g*0.23)}, ${Math.floor(b*0.23)}, 0.7)`);

    // Light mode overrides if active
    if (document.body.classList.contains('light-mode')) {
        root.style.setProperty('--color-border', `rgba(${r}, ${g}, ${b}, 0.2)`);
        root.style.setProperty('--color-border-glow', `rgba(${r}, ${g}, ${b}, 0.45)`);
        root.style.setProperty('--color-surface', `rgba(255, 255, 255, 0.85)`);
        root.style.setProperty('--color-surface-hover', `rgba(240, 235, 248, 0.9)`);
    }
}

// Make available globally for settings page
window.applyAccentColor = applyAccentColor;
