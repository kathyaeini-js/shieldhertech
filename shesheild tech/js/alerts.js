// Load alerts on page load
let currentAlerts = [];
let isPolling = false;

// Mock persistent state for read/dismissed alerts using user-scoped storage
const getDismissedAlerts = () => window.getUserData("sheshield_dismissed_alerts", []);
const saveDismissedAlerts = (arr) => window.setUserData("sheshield_dismissed_alerts", arr);

// Build alerts from user's scan history
const generateAlertsFromHistory = () => {
    let history = window.getUserData("sheshield_scan_history", []);
    let dismissed = getDismissedAlerts();
    
    let alerts = [];
    if (!Array.isArray(history)) return alerts;
    
    history.forEach(scan => {
        if (!scan) return;
        
        const threat = scan.social?.threat_analysis;
        // Only generate alerts for MEDIUM or HIGH threats
        if (threat && (threat.threat_level === 'HIGH' || threat.threat_level === 'MEDIUM')) {
            const uid = scan.image_id || scan.id || `unknown-${Date.now()}`;
            const timestamp = scan.timestamp || scan.scanned_at || new Date().toISOString();
            
            alerts.push({
                id: uid,
                image_id: scan.image_id || scan.id || "unknown",
                severity: threat.threat_level,
                platform: scan.social?.scan_result?.platforms_detected?.[0] || 'Social Media',
                message: `Suspicious activity detected in scan #${uid.substring(0,6)}`,
                created_at: timestamp,
                is_read: dismissed.includes(uid)
            });
        }
    });
    
    // Sort so newest are first
    alerts.sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    return alerts;
};

const loadAlerts = async (silent = false) => {
  if (!silent) requireAuth();
  
  try {
      const data = generateAlertsFromHistory();
      currentAlerts = data;
      window.currentAlerts = currentAlerts;
      renderAlerts(currentAlerts);
      
      if (!isPolling) {
          isPolling = true;
          startPolling();
      }
  } catch (err) {
      console.error("Failed to load alerts", err);
  }
}

// Format Date helper
const formatDate = (isoString) => {
    let d;
    try { d = new Date(isoString); } catch(e) { d = new Date(); }
    if (isNaN(d.getTime())) d = new Date();
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
}

// Render alert cards
window.renderAlerts = (alerts) => {
  const container = document.getElementById("alerts-grid");
  if (!container) return;
  
  const countEl = document.getElementById('alert-count');
  // Only count unread alerts
  const unreadCount = alerts.filter(a => !a.is_read).length;
  if (countEl) countEl.textContent = `${unreadCount} unread alert${unreadCount !== 1 ? 's' : ''}`;

  if (alerts.length === 0) {
    container.innerHTML = `
        <div class="empty-state glass-card">
          <div class="empty-icon">✅</div>
          <h3>No Threats Detected</h3>
          <p>Your digital identity is secure. We haven't found any misuse of your images.</p>
        </div>
    `;
    return;
  }
  
  container.innerHTML = alerts.map((alert, i) => {
    let badgeClass = "badge-high";
    let severityClass = "severity-high";
    let emoji = "🚨";
    let thumbBg = "rgba(255,23,68,0.15)";
    
    if (alert.severity === "MEDIUM") {
        badgeClass = "badge-medium";
        severityClass = "severity-medium";
        emoji = "⚠️";
        thumbBg = "rgba(255,145,0,0.15)";
    } else if (alert.severity === "LOW") {
        badgeClass = "badge-low";
        severityClass = "severity-low";
        emoji = "✅";
        thumbBg = "rgba(0,230,118,0.15)";
    }

    return `
    <article class="alert-full-card ${severityClass}" style="animation-delay: ${i * 0.1}s; ${alert.is_read ? 'opacity: 0.6;' : ''}" role="alert">
      <div class="alert-thumb-wrapper" style="background:${thumbBg}">
        ${emoji}
      </div>
      <div class="alert-content">
        <h3>
          ${!alert.is_read ? '<span style="color:var(--color-primary); font-size:1.5rem; line-height:0">• </span> ' : ''}${alert.message}
          <span class="badge ${badgeClass}">${alert.severity}</span>
        </h3>
        <p class="alert-description">We detected potential misuse of your image on ${alert.platform}. Please review and take appropriate action.</p>
        <div class="alert-meta-row">
          <span class="meta-item">📁 Image #${(alert.image_id || "unk").substring(0,6)}</span>
          <span class="meta-item">🌐 ${alert.platform}</span>
          <span class="meta-item">📅 ${formatDate(alert.created_at)}</span>
        </div>
        <div class="alert-actions-row">
          ${alert.severity !== 'LOW' ? `<button class="btn btn-danger btn-sm" onclick="handleReport('${alert.id}')" aria-label="Report issue">🚩 Report &amp; Take Action</button>` : ''}
          ${!alert.is_read ? `<button class="btn btn-secondary btn-sm" onclick="window.markRead('${alert.id}')" aria-label="Dismiss alert">Dismiss</button>` : `<span style="color:var(--color-success); font-size:0.85rem; padding-top: 5px;">✓ Dismissed</span>`}
        </div>
      </div>
    </article>
  `}).join("")
}

// Mark alert as read
window.markRead = async (alertId) => {
  try {
      // Save it as dismissed locally
      let dismissed = getDismissedAlerts();
      if (!dismissed.includes(alertId)) {
          dismissed.push(alertId);
          saveDismissedAlerts(dismissed);
      }
      
      loadAlerts(true)  // Refresh silently
      if (typeof showToast === 'function') window.showToast("Alert dismissed", "success");
  } catch (err) {
      if (typeof showToast === 'function') window.showToast("Failed to dismiss alert", "error");
  }
}

// Dummy handler for report button
window.handleReport = (id) => {
    if (typeof showToast === 'function') window.showToast("Report submitted successfully.", "success");
}

// Poll for local changes (e.g. if scan finished in other tab)
const startPolling = () => {
  setInterval(async () => {
    try {
        const newAlerts = generateAlertsFromHistory();
        
        // Count unread difference to trigger toast
        const oldUnread = currentAlerts.filter(a => !a.is_read).length;
        const newUnread = newAlerts.filter(a => !a.is_read).length;
        
        if (newUnread > oldUnread) {
            const diff = newUnread - oldUnread;
            if (typeof showToast === 'function') showToast(`🚨 You have ${diff} new security alert(s)!`, "error");
        }
        
        currentAlerts = newAlerts;
        window.currentAlerts = currentAlerts;
        renderAlerts(currentAlerts);
    } catch (err) {
        // Ignore polling errors
    }
  }, 10000)
}

document.addEventListener("DOMContentLoaded", loadAlerts)
