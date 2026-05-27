/**
 * user-data.js
 * Helper functions to handle per-user data isolation in localStorage.
 * Ensures each user only sees their own scans, reports, settings, and alerts.
 */

window.getUserStorageKey = function(baseKey) {
    try {
        const userObj = JSON.parse(localStorage.getItem("sheshield_user") || "{}");
        const userId = userObj.id || userObj.email || "guest";
        return `${baseKey}_${userId}`;
    } catch(e) {
        return `${baseKey}_guest`;
    }
};

window.getUserData = function(baseKey, defaultValue = null) {
    const key = window.getUserStorageKey(baseKey);
    const stored = localStorage.getItem(key);
    if (!stored) return defaultValue;
    try {
        return JSON.parse(stored);
    } catch(e) {
        return defaultValue;
    }
};

window.setUserData = function(baseKey, data) {
    const key = window.getUserStorageKey(baseKey);
    localStorage.setItem(key, JSON.stringify(data));
};

window.removeUserData = function(baseKey) {
    const key = window.getUserStorageKey(baseKey);
    localStorage.removeItem(key);
};
