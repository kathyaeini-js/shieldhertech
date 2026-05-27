requireAuth();

const DEFAULT_ACCENT = "#7B2FBE";

const DEFAULTS = {
    username: "",
    dob: "",
    age: "",
    favApp: "",
    dailyUsage: "",
    darkMode: true,
    accentColor: DEFAULT_ACCENT,
    monitoringAlerts: true,
    autoScan: true,
    emailAlerts: false
};

/**
 * Apply the dark/light theme to the current page
 */
function applyTheme(isDarkMode) {
    if (isDarkMode === false) {
        document.body.classList.add('light-mode');
    } else {
        document.body.classList.remove('light-mode');
    }
}

/**
 * Load saved settings from localStorage and populate the form
 */
function loadSettings() {
    let settings = { ...DEFAULTS };
    try {
        const stored = window.getUserData("sheshield_settings", null);
        if (stored) settings = { ...DEFAULTS, ...stored };
    } catch(e) {}

    // Populate profile from auth if username is empty
    try {
        const user = JSON.parse(localStorage.getItem("sheshield_user") || "{}");
        if (!settings.username && user.name) settings.username = user.name;
        
        const displayName = document.getElementById('profile-display-name');
        const displayEmail = document.getElementById('profile-display-email');
        const avatarCircle = document.getElementById('avatar-circle');
        
        if (displayName) displayName.textContent = settings.username || user.name || 'User';
        if (displayEmail) displayEmail.textContent = user.email || '';
        if (avatarCircle) avatarCircle.textContent = (settings.username || user.name || 'U').charAt(0).toUpperCase();
    } catch(e) {}

    // Fill form fields
    document.getElementById('set-username').value = settings.username || '';
    document.getElementById('set-dob').value = settings.dob || '';
    document.getElementById('set-age').value = settings.age || '';
    document.getElementById('set-fav-app').value = settings.favApp || '';
    document.getElementById('set-usage').value = settings.dailyUsage || '';
    document.getElementById('set-dark-mode').checked = settings.darkMode !== false;

    // Accent color
    const accentColor = settings.accentColor || DEFAULT_ACCENT;
    document.getElementById('set-accent-color').value = accentColor;
    document.getElementById('accent-hex').textContent = accentColor.toUpperCase();
    highlightActiveSwatch(accentColor);

    // Security toggles
    document.getElementById('set-monitoring-alerts').checked = settings.monitoringAlerts !== false;
    document.getElementById('set-auto-scan').checked = settings.autoScan !== false;
    document.getElementById('set-email-alerts').checked = settings.emailAlerts === true;

    // Apply theme + accent immediately
    applyTheme(settings.darkMode);
    if (window.applyAccentColor) window.applyAccentColor(accentColor);

    return settings;
}

/**
 * Highlight the matching preset swatch
 */
function highlightActiveSwatch(hex) {
    document.querySelectorAll('.color-swatch').forEach(btn => {
        // Compare: convert both to uppercase hex for reliable matching
        const btnHex = rgbToHex(btn.style.backgroundColor);
        if (btnHex && btnHex.toUpperCase() === hex.toUpperCase()) {
            btn.style.border = '2px solid var(--color-text)';
            btn.style.transform = 'scale(1.2)';
        } else {
            btn.style.border = '2px solid transparent';
            btn.style.transform = 'scale(1)';
        }
    });
}

/**
 * Convert rgb() string to hex
 */
function rgbToHex(rgb) {
    if (!rgb) return null;
    if (rgb.startsWith('#')) return rgb;
    const match = rgb.match(/(\d+)/g);
    if (!match || match.length < 3) return null;
    return '#' + match.slice(0,3).map(n => parseInt(n).toString(16).padStart(2,'0')).join('');
}

/**
 * Save settings to localStorage
 */
function saveSettings() {
    const settings = {
        username: document.getElementById('set-username').value.trim(),
        dob: document.getElementById('set-dob').value,
        age: document.getElementById('set-age').value,
        favApp: document.getElementById('set-fav-app').value,
        dailyUsage: document.getElementById('set-usage').value,
        darkMode: document.getElementById('set-dark-mode').checked,
        accentColor: document.getElementById('set-accent-color').value,
        monitoringAlerts: document.getElementById('set-monitoring-alerts').checked,
        autoScan: document.getElementById('set-auto-scan').checked,
        emailAlerts: document.getElementById('set-email-alerts').checked
    };

    window.setUserData("sheshield_settings", settings);

    // Apply theme + accent immediately
    applyTheme(settings.darkMode);
    if (window.applyAccentColor) window.applyAccentColor(settings.accentColor);

    // Update display name and avatar
    const displayName = document.getElementById('profile-display-name');
    const avatarCircle = document.getElementById('avatar-circle');
    if (displayName) displayName.textContent = settings.username || 'User';
    if (avatarCircle) avatarCircle.textContent = (settings.username || 'U').charAt(0).toUpperCase();

    // Show saved toast
    const toast = document.getElementById('saved-toast');
    if (toast) {
        toast.textContent = '✅ Settings updated successfully.';
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2500);
    }

    if (typeof showToast === 'function') showToast("Settings updated successfully.", "success");
}

/**
 * Reset all settings to defaults
 */
function resetSettings() {
    window.removeUserData("sheshield_settings");
    // Clear CSS variable overrides
    const root = document.documentElement;
    root.style.removeProperty('--color-primary');
    root.style.removeProperty('--color-primary-light');
    root.style.removeProperty('--color-primary-dark');
    root.style.removeProperty('--color-border');
    root.style.removeProperty('--color-border-glow');
    root.style.removeProperty('--shadow-glow-primary');
    root.style.removeProperty('--color-surface');
    root.style.removeProperty('--color-surface-hover');

    loadSettings();
    if (typeof showToast === 'function') showToast("Settings reset to defaults.", "info");
}

// --- Live Preview: Apply theme when dark mode toggle changes ---
document.getElementById('set-dark-mode').addEventListener('change', function() {
    applyTheme(this.checked);
    // Re-apply accent for the new mode context
    const hex = document.getElementById('set-accent-color').value;
    if (window.applyAccentColor) window.applyAccentColor(hex);
});

// --- Live Preview: Apply accent color when picker changes ---
document.getElementById('set-accent-color').addEventListener('input', function() {
    const hex = this.value;
    document.getElementById('accent-hex').textContent = hex.toUpperCase();
    highlightActiveSwatch(hex);
    if (window.applyAccentColor) window.applyAccentColor(hex);
});

// --- Pickup preset swatch ---
window.pickSwatch = function(hex) {
    document.getElementById('set-accent-color').value = hex;
    document.getElementById('accent-hex').textContent = hex.toUpperCase();
    highlightActiveSwatch(hex);
    if (window.applyAccentColor) window.applyAccentColor(hex);
};

// --- Auto-calculate age from DOB ---
document.getElementById('set-dob').addEventListener('change', function() {
    if (this.value) {
        const today = new Date();
        const birth = new Date(this.value);
        let age = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
        document.getElementById('set-age').value = age > 0 ? age : '';
    }
});

// Make functions globally accessible
window.saveSettings = saveSettings;
window.resetSettings = resetSettings;

// Load settings on page init
loadSettings();
