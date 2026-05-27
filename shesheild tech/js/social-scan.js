// Require auth on page load
requireAuth();

// DOM Elements
const imgPlaceholder = document.getElementById('scanned-image');
const timestampEl = document.getElementById('scan-timestamp');
const riskGaugeFill = document.getElementById('risk-gauge-fill');
const riskScoreVal = document.getElementById('risk-score-val');
const riskDesc = document.getElementById('risk-desc');

const scanSummaryText = document.getElementById('scan-summary-text');
const scanningBadge = document.getElementById('scanning-badge');
const resultsLoading = document.getElementById('results-loading');
const matchListEl = document.getElementById('match-list');

// Threat Analysis DOM
const threatPanel = document.getElementById('threat-panel');
const imageStatusBadge = document.getElementById('image-status-badge');
const deepfakePct = document.getElementById('deepfake-pct');
const deepfakeBar = document.getElementById('deepfake-bar');
const misusePct = document.getElementById('misuse-pct');
const misuseBar = document.getElementById('misuse-bar');
const threatLevelText = document.getElementById('threat-level-text');

// ---- Read results from user-scoped storage (set by upload.js) ----
const parsed = window.getUserData("sheshield_scan_result", null);

if (!parsed) {
    // No scan data — show a message and stay on the page (don't redirect)
    if (resultsLoading) resultsLoading.style.display = 'none';
    if (matchListEl) {
        matchListEl.style.display = 'flex';
        matchListEl.innerHTML = `
            <div class="empty-state" style="background: rgba(255, 193, 7, 0.08); border-color: rgba(255, 193, 7, 0.3);">
                <div class="empty-state-icon">📤</div>
                <h3 style="margin-bottom:8px;">No Scan Data Available</h3>
                <p style="color:var(--color-text-muted)">Please upload an image first to see misuse detection results.</p>
                <a href="upload.html" class="btn btn-primary" style="margin-top:16px;">Upload Image</a>
            </div>
        `;
    }
    if (scanningBadge) {
        scanningBadge.className = 'badge badge-warning';
        scanningBadge.innerHTML = 'No Data';
    }
    if (scanSummaryText) scanSummaryText.textContent = 'Upload an image to start a social media misuse scan.';
} else {
    // Render
    const result = parsed.social.scan_result;
    const threat = parsed.social.threat_analysis;

    // Simulate a brief loading animation, then render
    setTimeout(() => renderResults(result, threat, parsed), 1200);
}

/**
 * Get color for a given score/percentage
 */
function getScoreColor(pct) {
    if (pct >= 70) return 'var(--color-danger)';
    if (pct >= 40) return 'var(--color-warning)';
    return 'var(--color-success)';
}

/**
 * Render the full scan results to the DOM
 */
function renderResults(result, threat, parsed) {
    // --- Image Preview ---
    // Use a placeholder or the uploaded file preview from localStorage
    imgPlaceholder.src = `http://localhost:5000/api/upload/${result.image_id}/file?token=${window.getToken()}`;
    imgPlaceholder.onerror = function() {
        // Fallback: show a generic shield icon if image can't load
        this.style.display = 'none';
        this.parentElement.innerHTML = '<div style="height:240px;display:flex;align-items:center;justify-content:center;font-size:4rem;background:rgba(0,0,0,0.3);">🛡️</div>';
    };

    const date = new Date(result.scan_time);
    timestampEl.textContent = `Scanned ${date.toLocaleDateString()} at ${date.toLocaleTimeString()}`;

    // --- Top Status Badge ---
    const isSuspicious = threat && threat.image_status === 'Suspicious';
    if (isSuspicious) {
        scanningBadge.className = 'badge badge-danger';
        scanningBadge.innerHTML = `⚠️ Suspicious Usage Detected`;
    } else {
        scanningBadge.className = 'badge badge-safe';
        scanningBadge.innerHTML = `✅ No Suspicious Usage`;
    }

    scanSummaryText.textContent = `Detected ${result.total_matches} misuse instance(s) across ${result.platforms_scanned} platforms.`;

    // Hide loading, show results
    resultsLoading.style.display = 'none';
    matchListEl.style.display = 'flex';

    // --- Animate Risk Gauge ---
    const targetScore = result.risk_score;
    const duration = 1500;
    const startTime = performance.now();

    function animateGauge(time) {
        const elapsed = time - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeProgress = 1 - Math.pow(1 - progress, 3);
        const currentScore = Math.round(targetScore * easeProgress);
        
        riskScoreVal.textContent = currentScore;
        const degrees = -90 + (currentScore / 100) * 180;
        riskGaugeFill.style.transform = `rotate(${degrees}deg)`;
        
        if (progress < 1) {
            requestAnimationFrame(animateGauge);
        } else {
            riskScoreVal.style.color = getScoreColor(targetScore);
            if (targetScore >= 70) {
                riskDesc.innerHTML = `<span style="color:var(--color-danger);font-weight:600;">Critical Risk:</span> High probability of identity misuse or impersonation detected across social platforms.`;
            } else if (targetScore >= 40) {
                riskDesc.innerHTML = `<span style="color:var(--color-warning);font-weight:600;">Moderate Risk:</span> Image found reused on multiple platforms. Review the matches below.`;
            } else {
                riskDesc.innerHTML = `<span style="color:var(--color-success);font-weight:600;">Low Risk:</span> Minimal or no unauthorized usage detected.`;
            }
        }
    }
    requestAnimationFrame(animateGauge);

    // --- Render Threat Analysis Panel ---
    if (threat && threatPanel) {
        threatPanel.style.display = 'block';

        // Image Status Badge
        if (threat.image_status === 'Suspicious') {
            imageStatusBadge.textContent = '⚠️ Suspicious';
            imageStatusBadge.className = 'badge badge-danger';
            imageStatusBadge.style.cssText = 'font-size:1rem; padding:8px 20px;';
        } else {
            imageStatusBadge.textContent = '✅ Safe';
            imageStatusBadge.className = 'badge badge-safe';
            imageStatusBadge.style.cssText = 'font-size:1rem; padding:8px 20px;';
        }

        // Animate deepfake score bar (delayed)
        const dfColor = getScoreColor(threat.deepfake_score);
        setTimeout(() => {
            deepfakePct.textContent = threat.deepfake_score + '%';
            deepfakePct.style.color = dfColor;
            deepfakeBar.style.width = threat.deepfake_score + '%';
            deepfakeBar.style.background = dfColor;
        }, 400);

        // Animate misuse risk bar (delayed more)
        const mrColor = getScoreColor(threat.misuse_risk);
        setTimeout(() => {
            misusePct.textContent = threat.misuse_risk + '%';
            misusePct.style.color = mrColor;
            misuseBar.style.width = threat.misuse_risk + '%';
            misuseBar.style.background = mrColor;
        }, 700);

        // Threat Level text (delayed most)
        const tlColor = getScoreColor(threat.combined_threat);
        setTimeout(() => {
            threatLevelText.textContent = threat.threat_level;
            threatLevelText.style.color = tlColor;
        }, 1000);
    }

    // --- Render Match Cards ---
    if (result.total_matches === 0) {
        matchListEl.innerHTML = `
            <div class="empty-state animate-fade-in-up">
                <div class="empty-state-icon">🛡️</div>
                <h3 style="margin-bottom:8px;">No Suspicious Usage Detected</h3>
                <p style="color:var(--color-text-muted)">Good news! We couldn't find your image being misused anywhere across social networks.</p>
            </div>
        `;
        return;
    }

    // Summary card at top
    let cardsHTML = `
        <div class="glass-card animate-fade-in-up" style="padding: var(--space-lg); margin-bottom: var(--space-sm); border-left: 4px solid ${getScoreColor(targetScore)};">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:var(--space-md);">
                <div>
                    <div style="font-size:0.8rem; text-transform:uppercase; letter-spacing:1px; color:var(--color-text-dim); margin-bottom:4px;">Misuse Analysis Summary</div>
                    <div style="font-size:1.2rem; font-weight:700;">
                        ${result.total_matches} Platform${result.total_matches > 1 ? 's' : ''} Detected
                    </div>
                </div>
                <div style="text-align:right;">
                    <div style="font-size:0.8rem; color:var(--color-text-dim);">Overall Risk</div>
                    <div style="font-size:1.5rem; font-weight:800; color:${getScoreColor(targetScore)};">${targetScore}%</div>
                </div>
            </div>
        </div>
    `;

    // Individual platform cards
    cardsHTML += result.matches.map((match, idx) => {
        let riskClass = 'low-risk';
        let barClass = 'sim-low';
        let riskColor = 'var(--color-success)';
        
        if (match.risk_level === 'HIGH') {
            riskClass = 'high-risk';
            barClass = 'sim-high';
            riskColor = 'var(--color-danger)';
        } else if (match.risk_level === 'MEDIUM') {
            riskClass = 'medium-risk';
            barClass = 'sim-med';
            riskColor = 'var(--color-warning)';
        }

        return `
            <div class="match-card ${riskClass} animate-fade-in-up" style="animation-delay: ${(idx + 1) * 0.12}s">
                <div class="platform-icon-wrap">
                    ${match.platform_icon}
                </div>
                <div class="match-content">
                    <div class="match-header">
                        <div class="match-title">
                            ${match.platform}
                            <a href="${match.profile_url}" target="_blank" rel="noopener noreferrer" class="match-profile-link" title="Open profile">
                                ${match.profile_name} ↗
                            </a>
                        </div>
                        <span class="badge" style="color: ${riskColor}; border: 1px solid ${riskColor}; background: transparent;">${match.risk_level} Risk</span>
                    </div>
                    
                    <div class="match-subtitle">
                        Status: <strong style="color: ${riskColor};">${match.status}</strong>
                    </div>

                    <div class="match-meta">
                        <div class="meta-item">
                            <span class="meta-label">Similarity:</span>
                            <span class="meta-val" style="color: ${riskColor};">${match.similarity}%</span>
                            <div class="similarity-bar-wrapper">
                                <div class="similarity-bar ${barClass}" style="width: ${match.similarity}%"></div>
                            </div>
                        </div>
                        <div class="meta-item" style="color:var(--color-text-dim);">
                            • ${match.match_type}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join("");

    matchListEl.innerHTML = cardsHTML;
}
