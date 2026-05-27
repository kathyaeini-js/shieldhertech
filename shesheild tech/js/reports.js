requireAuth();

let currentSort = 'newest';

function getHistory() {
    return window.getUserData('sheshield_scan_history', []);
}

function sortReports(mode) {
    currentSort = mode;
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('sort-' + mode).classList.add('active');
    renderReports();
}

function getColor(val) {
    if (val >= 70) return 'var(--color-danger)';
    if (val >= 40) return 'var(--color-warning)';
    return 'var(--color-success)';
}

function renderReports() {
    let history = getHistory();
    const listEl = document.getElementById('report-list');

    // Stats
    document.getElementById('total-scans').textContent = history.length;

    let highThreats = 0, totalMatches = 0, riskSum = 0;
    history.forEach(h => {
        const threat = h.social?.threat_analysis;
        const matches = h.social?.scan_result?.total_matches || 0;
        totalMatches += matches;
        const risk = threat?.combined_threat || 0;
        riskSum += risk;
        if (threat?.threat_level === 'HIGH') highThreats++;
    });

    document.getElementById('high-threats').textContent = highThreats;
    document.getElementById('total-matches').textContent = totalMatches;
    document.getElementById('avg-risk').textContent = history.length > 0 ? Math.round(riskSum / history.length) + '%' : '0%';

    if (history.length === 0) {
        listEl.innerHTML = `
            <div class="empty-reports">
                <div class="empty-reports-icon">📋</div>
                <h3 style="margin-bottom:8px;">No Scan Reports Yet</h3>
                <p style="color:var(--color-text-muted);">Upload and scan an image to see your reports here.</p>
                <a href="upload.html" class="btn btn-primary" style="margin-top:16px;">Upload Image</a>
            </div>
        `;
        return;
    }

    // Sort
    if (currentSort === 'newest') {
        history.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    } else if (currentSort === 'oldest') {
        history.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    } else if (currentSort === 'risk') {
        history.sort((a, b) => (b.social?.threat_analysis?.combined_threat || 0) - (a.social?.threat_analysis?.combined_threat || 0));
    }

    listEl.innerHTML = history.map((entry, idx) => {
        const threat = entry.social?.threat_analysis || {};
        const scanResult = entry.social?.scan_result || {};
        const deepfakeScore = threat.deepfake_score != null ? threat.deepfake_score : 0;
        const misuseRisk = threat.misuse_risk != null ? threat.misuse_risk : 0;
        const threatLevel = threat.threat_level || 'LOW';
        const totalM = scanResult.total_matches || 0;
        const platforms = (scanResult.matches || []).map(m => m.platform).join(', ') || 'None';
        const filename = entry.filename || 'Image';

        const date = new Date(entry.timestamp);
        const dateStr = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
        const timeStr = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

        const threatClass = threatLevel === 'HIGH' ? 'threat-high' : threatLevel === 'MEDIUM' ? 'threat-medium' : 'threat-low';

        return `
            <div class="report-card ${threatClass} animate-fade-in-up" style="animation-delay: ${idx * 0.06}s">
                <img class="report-thumb" src="http://localhost:5000/api/upload/${entry.image_id}/file?token=${window.getToken()}" alt="Scan thumbnail" onerror="this.style.display='none'; this.parentElement.insertAdjacentHTML('afterbegin','<div style=\\'width:80px;height:80px;display:flex;align-items:center;justify-content:center;font-size:2rem;background:rgba(0,0,0,0.3);border-radius:var(--radius-md);\\'>🖼️</div>');" />
                <div class="report-info">
                    <div class="report-date">🕐 ${dateStr} – ${timeStr}</div>
                    <div class="report-filename">${filename}</div>
                    <div class="report-metrics">
                        <div class="rmetric">
                            <span class="rmetric-label">Deepfake:</span>
                            <span class="rmetric-val" style="color:${getColor(deepfakeScore)}">${deepfakeScore}%</span>
                        </div>
                        <div class="rmetric">
                            <span class="rmetric-label">Misuse Risk:</span>
                            <span class="rmetric-val" style="color:${getColor(misuseRisk)}">${misuseRisk}%</span>
                        </div>
                        <div class="rmetric">
                            <span class="rmetric-label">Threat:</span>
                            <span class="rmetric-val" style="color:${getColor(threatLevel === 'HIGH' ? 90 : threatLevel === 'MEDIUM' ? 50 : 10)}">${threatLevel}</span>
                        </div>
                        <div class="rmetric">
                            <span class="rmetric-label">Matches:</span>
                            <span class="rmetric-val">${totalM}</span>
                        </div>
                    </div>
                    <div class="report-platforms">📍 ${platforms}</div>
                </div>
                <div class="report-actions">
                    <button class="btn btn-secondary btn-sm" onclick='viewScanDetail(${idx})'>View Details</button>
                </div>
            </div>
        `;
    }).join('');
}

// View full scan detail — loads the result into localStorage and navigates to social-scan page
window.viewScanDetail = function(idx) {
    const history = getHistory();
    if (currentSort === 'oldest') {
        history.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    } else if (currentSort === 'risk') {
        history.sort((a, b) => (b.social?.threat_analysis?.combined_threat || 0) - (a.social?.threat_analysis?.combined_threat || 0));
    }
    // else newest (default order)
    
    if (history[idx]) {
        window.setUserData("sheshield_scan_result", history[idx]);
        window.location.href = "social-scan.html";
    }
};

window.sortReports = sortReports;

// Render on load
renderReports();
