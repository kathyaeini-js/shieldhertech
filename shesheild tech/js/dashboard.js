// Load all dashboard data on page load
const loadDashboard = async () => {
  requireAuth()
  
  // Set user name in UI if available
  const userStr = localStorage.getItem("sheshield_user");
  if (userStr) {
      try {
          const user = JSON.parse(userStr);
          const nameEls = document.querySelectorAll('.user-name-display');
          nameEls.forEach(el => el.textContent = user.name.split(' ')[0]);
      } catch (e) {}
  }

  try {
      await Promise.all([
        loadStats(),
        loadRecentScans(),
        loadLiveAlerts()
      ])
  } catch (err) {
      console.error("Dashboard Load Error:", err);
      if (typeof showToast === 'function') {
          showToast("Failed to load dashboard data.", "error");
      }
  }
}

// Live Alerts for right panel
// Live Alerts for right panel
const loadLiveAlerts = async () => {
    let history = window.getUserData("sheshield_scan_history", []);
    const alertList = document.getElementById("alert-list")
    if (!alertList) return;

    // Build alerts from history where threat > LOW or matches > 0
    let alerts = [];
    history.forEach(scan => {
        const threat = scan.social?.threat_analysis;
        if (threat && (threat.threat_level === 'HIGH' || threat.threat_level === 'MEDIUM')) {
            const uid = scan.image_id || scan.id || "unk";
            alerts.push({
                severity: threat.threat_level,
                platform: scan.social?.scan_result?.platforms_detected?.[0] || 'Social Media',
                message: `Suspicious activity detected in scan ${uid.substring(0,6)}`,
                created_at: scan.timestamp
            });
        }
    });

    if (alerts.length === 0) {
        alertList.innerHTML = `<div style="text-align:center; padding: 20px; color: var(--color-text-muted);">No live alerts!</div>`;
        return;
    }

    alertList.innerHTML = alerts.slice(0, 5).map((alert, i) => {
        const isCritical = alert.severity === 'HIGH';
        const d = new Date(alert.created_at);
        const timeStr = d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        return `
        <div class="mini-alert ${isCritical ? 'critical' : ''} animate-fade-in-up" style="animation-delay: ${0.3 + i * 0.15}s">
          <div class="mini-alert-header">
            <span class="mini-alert-title">${isCritical ? '🚨' : '⚠️'} ${alert.platform} Match</span>
            <span class="mini-alert-time">${timeStr}</span>
          </div>
          <div class="mini-alert-desc">${alert.message}</div>
          <div style="margin-top:var(--space-sm)">
            <span class="badge ${isCritical ? 'badge-high' : 'badge-medium'}">${alert.severity}</span>
          </div>
        </div>
        `
    }).join("")
}

// Animated count-up stats
const loadStats = async () => {
    let history = window.getUserData("sheshield_scan_history", []);
    
    let total_scanned = history.length;
    let threats_found = 0;
    let alerts_sent = 0;

    history.forEach(scan => {
        const threat = scan.social?.threat_analysis;
        if (threat && (threat.threat_level === 'HIGH' || threat.threat_level === 'MEDIUM')) {
            threats_found++;
        }
        if (threat && threat.threat_level === 'HIGH') {
            alerts_sent++;
        }
    });
  
    animateCount("stat-scanned", total_scanned)
    animateCount("stat-threats", threats_found)
    animateCount("stat-alerts", alerts_sent)
    updateDonutChart(total_scanned, alerts_sent, threats_found - alerts_sent, total_scanned - threats_found)
}

// Update Donut Chart
const updateDonutChart = (total, high, medium, safeCount) => {
    // 2. Compute stats from user's scan history
  let history = window.getUserData("sheshield_scan_history", []);
  
  let highRisk = 0;
  let matches = 0;
  
  history.forEach(scan => {
      const threat = scan.social?.threat_analysis;
      if (threat?.threat_level === 'HIGH') highRisk++;
      
      const scanMatches = scan.social?.scan_result?.total_matches || 0;
      matches += scanMatches;
  });

  // Calculate generic security score based on history
  let baseScore = 95;
  baseScore -= (highRisk * 15);
  baseScore -= (matches * 2);
  const finalScore = Math.max(10, Math.min(100, baseScore));

  document.getElementById("stat-scans").textContent = history.length;
  document.getElementById("stat-risk").textContent = highRisk;
  document.getElementById("stat-matches").textContent = matches;
  document.getElementById("stat-score").textContent = finalScore + "%";

    const circumference = 2 * Math.PI * 48; // ~301.6
    
    // Update center number
    const centerNum = document.querySelector('.donut-number');
    if (centerNum) centerNum.textContent = total;

    if (total === 0) return; // leave as empty rings

    const safeRatio = safeCount / total * circumference;
    const riskRatio = medium / total * circumference;
    const deepfakeRatio = high / total * circumference;

    const safeCircle = document.getElementById('donut-safe');
    const riskCircle = document.getElementById('donut-risk');
    const deepfakeCircle = document.getElementById('donut-deepfake');

    if (safeCircle) safeCircle.setAttribute('stroke-dasharray', `${safeRatio} ${circumference}`);
    
    if (riskCircle) {
        riskCircle.setAttribute('stroke-dasharray', `${riskRatio} ${circumference}`);
        riskCircle.setAttribute('stroke-dashoffset', `-${safeRatio}`);
    }

    if (deepfakeCircle) {
        deepfakeCircle.setAttribute('stroke-dasharray', `${deepfakeRatio} ${circumference}`);
        deepfakeCircle.setAttribute('stroke-dashoffset', `-${safeRatio + riskRatio}`);
    }

    // Update legend labels
    const legends = document.querySelectorAll('.legend-item');
    if (legends.length === 3) {
        legends[0].innerHTML = `<span class="legend-dot" style="background: var(--color-success)"></span>Safe — ${safeCount} (${Math.round(safeCount/total*100)}%)`;
        legends[1].innerHTML = `<span class="legend-dot" style="background: var(--color-warning)"></span>Suspicious — ${medium} (${Math.round(medium/total*100)}%)`;
        legends[2].innerHTML = `<span class="legend-dot" style="background: var(--color-danger)"></span>Deepfake — ${high} (${Math.round(high/total*100)}%)`;
    }
}

// Recent scans table
const loadRecentScans = async () => {
  let history = window.getUserData("sheshield_scan_history", []);
  const tableBody = document.querySelector(".data-table tbody")
  const skeleton = document.getElementById("skeleton-loader")
  const scansTable = document.getElementById("scans-table")
  
  if (!tableBody) return;

  // Hide skeleton, show table
  if (skeleton) skeleton.style.display = "none";
  if (scansTable) scansTable.style.display = "block";

  if (history.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--color-text-muted);">No scans yet. <a href="/upload.html">Upload a photo</a> to get started.</td></tr>`;
      return;
  }
  
  tableBody.innerHTML = history.slice(0, 10).map(scan => {
    // Determine badge class
    let badgeClass = "badge-safe";
    let statusText = "SAFE";
    
    if (scan.social?.threat_analysis?.threat_level === 'HIGH') {
        badgeClass = "badge-danger";
        statusText = "HIGH RISK";
    } else if (scan.social?.threat_analysis?.threat_level === 'MEDIUM') {
        badgeClass = "badge-warning";
        statusText = "SUSPICIOUS";
    }

    // Format date
    let d;
    try { d = new Date(scan.timestamp); } catch(e) { d = new Date(); }
    if (isNaN(d.getTime())) d = new Date();
    const dateStr = d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    
    const fakeScore = scan.scan?.fake_probability || 0;

    const uid = scan.image_id || scan.id || "unk";
    return `
    <tr>
      <td>
        <div style="display: flex; align-items: center; gap: 10px;">
           <div class="thumb" style="display: flex; align-items: center; justify-content: center; background: rgba(255,255,255,0.1); font-size: 1.5rem;">📸</div>
           <span>Scan #${uid.substring(0, 6)}</span>
        </div>
      </td>
      <td>${dateStr}</td>
      <td><span class="badge ${badgeClass}">${statusText}</span></td>
      <td>${(fakeScore * 100).toFixed(1)}%</td>
    </tr>
  `
  }).join("")
}

// Animated number counter
const animateCount = (elementId, target) => {
  let count = 0
  const el = document.getElementById(elementId)
  if (!el) return;
  
  if (target === 0) {
      el.textContent = "0";
      return;
  }

  const interval = setInterval(() => {
    count += Math.ceil(target / 20)
    if (count >= target) { count = target; clearInterval(interval) }
    el.textContent = count
  }, 40)
}

document.addEventListener("DOMContentLoaded", loadDashboard)
