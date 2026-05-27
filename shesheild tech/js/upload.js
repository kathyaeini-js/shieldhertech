// Require auth on page load
requireAuth();

// DOM elements
const dropZone = document.getElementById("upload-zone");
const fileInput = document.getElementById("file-input");
const filePreview = document.getElementById("file-preview");
const previewImg = document.getElementById("preview-img");
const fileName = document.getElementById("file-name");
const fileSize = document.getElementById("file-size");
const scanBtn = document.getElementById("scan-btn");

// Quality validation DOM elements
const qualityPanel = document.getElementById("quality-panel");
const qualityBadge = document.getElementById("quality-badge");
const qualityMessages = document.getElementById("quality-messages");
const analyzingOverlay = document.getElementById("analyzing-overlay");
const enhancementStatus = document.getElementById("enhancement-status");
const enhancementText = document.getElementById("enhancement-text");

let currentFile = null;

// --- STEP 1: Upload image ---
const uploadImage = async (file) => {
  try {
    const formData = new FormData()
    formData.append("file", file) // backend expects 'file'
    
    // UI Loading state
    if (typeof showToast === 'function') showToast("Uploading image...", "info");
    if (scanBtn) {
        scanBtn.innerHTML = '<span class="spinner"></span> Uploading...';
        scanBtn.disabled = true;
    }
    
    // Make API call
    const data = await window.uploadFile("/upload", formData);
    
    if (data.success) {
      if (typeof showToast === 'function') showToast("Upload complete! Starting scan...", "success");
      await triggerScan(data.data.image.id) // Auto-trigger scan
    }
  } catch (err) {
    if (typeof showToast === 'function') showToast(err.message, "error");
    if (scanBtn) {
        scanBtn.innerHTML = '<span class="scan-icon">🔍</span> Scan Image Now';
        scanBtn.disabled = false;
    }
  }
}

// --- STEP 2: Auto-trigger scan after upload ---
const triggerScan = async (image_id) => {
  try {
    if (scanBtn) {
        scanBtn.innerHTML = '<span class="spinner"></span> Scanning for threats...';
    }
    
    // Step 2a: Run deepfake scan
    const scanData = await window.apiCall(`/scan/${image_id}`, "POST");
    
    if (typeof showToast === 'function') {
        if (scanData.data.scan.status === "safe") {
            showToast("✅ Deepfake scan complete!", "success");
        } else if (scanData.data.scan.status === "suspicious") {
            showToast("⚠️ Suspicious patterns detected!", "warning");
        } else {
            showToast("🚨 Deepfake Detected!", "error");
        }
    }

    // Step 2b: Run social network misuse scan
    if (scanBtn) {
        scanBtn.innerHTML = '<span class="spinner"></span> Checking social platforms...';
    }
    
    const socialData = await window.apiCall(`/social-scan/${image_id}`, "POST");

    // Step 2c: Store current result + append to history
    const scanRecord = {
        scan: scanData.data,
        social: socialData.data,
        message: socialData.message,
        image_id: image_id,
        filename: currentFile ? currentFile.name : 'unknown',
        timestamp: new Date().toISOString()
    };
    
    // Use user-scoped storage
    window.setUserData("sheshield_scan_result", scanRecord);

    // Append to scan history array for this specific user
    let history = window.getUserData("sheshield_scan_history", []);
    history.unshift(scanRecord); // newest first
    if (history.length > 50) history = history.slice(0, 50); // cap at 50
    window.setUserData("sheshield_scan_history", history);

    if (typeof showToast === 'function') {
        const matchCount = socialData.data.scan_result.total_matches;
        if (matchCount > 0) {
            showToast(`⚠️ Found ${matchCount} suspicious match(es) on social media!`, "warning");
        } else {
            showToast("✅ No misuse detected on social platforms.", "success");
        }
    }

    // Step 2d: Redirect to results page after a short delay
    setTimeout(() => {
        window.location.href = `social-scan.html`;
    }, 1500);

  } catch (err) {
    if (typeof showToast === 'function') showToast("Scan failed: " + err.message, "error");
    if (scanBtn) {
        scanBtn.innerHTML = '<span class="scan-icon">🔍</span> Scan Failed — Try Again';
        scanBtn.disabled = false;
    }
  }
}

// --- Image Quality Validation ---

/** Display quality metrics in the UI */
function displayQualityResults(result) {
  // Show the quality panel
  qualityPanel.classList.add('show');
  analyzingOverlay.classList.remove('show');

  // Set badge
  if (result.passed) {
    qualityBadge.textContent = '✓ Passed';
    qualityBadge.className = 'quality-badge passed';
  } else {
    qualityBadge.textContent = '✕ Failed';
    qualityBadge.className = 'quality-badge failed';
  }

  // Brightness metric
  const brightnessPercent = Math.min(100, (result.brightness / 255) * 100);
  const brightnessPassed = result.brightness >= 40 && result.brightness <= 240;
  document.getElementById('val-brightness').textContent = `${result.brightness} / 255`;
  document.getElementById('metric-brightness').className = `metric-card ${brightnessPassed ? 'pass' : 'fail'}`;
  const barBrightness = document.getElementById('bar-brightness');
  barBrightness.className = `metric-bar-fill ${brightnessPassed ? 'green' : 'red'}`;
  setTimeout(() => { barBrightness.style.width = brightnessPercent + '%'; }, 100);

  // Sharpness metric
  const sharpnessPassed = result.sharpness >= 15;
  const sharpnessPercent = Math.min(100, (result.sharpness / 60) * 100);
  document.getElementById('val-sharpness').textContent = result.sharpness.toFixed(1);
  document.getElementById('metric-sharpness').className = `metric-card ${sharpnessPassed ? 'pass' : 'fail'}`;
  const barSharpness = document.getElementById('bar-sharpness');
  barSharpness.className = `metric-bar-fill ${sharpnessPassed ? 'green' : 'red'}`;
  setTimeout(() => { barSharpness.style.width = sharpnessPercent + '%'; }, 200);

  // Resolution metric
  const resPassed = result.width >= 200 && result.height >= 200;
  const resPercent = Math.min(100, (Math.min(result.width, result.height) / 1000) * 100);
  document.getElementById('val-resolution').textContent = result.resolution;
  document.getElementById('metric-resolution').className = `metric-card ${resPassed ? 'pass' : 'fail'}`;
  const barRes = document.getElementById('bar-resolution');
  barRes.className = `metric-bar-fill ${resPassed ? 'green' : 'red'}`;
  setTimeout(() => { barRes.style.width = resPercent + '%'; }, 300);

  // Noise metric
  const noisePassed = result.noise <= 35;
  const noisePercent = Math.min(100, result.noise);
  document.getElementById('val-noise').textContent = `${result.noise}%`;
  document.getElementById('metric-noise').className = `metric-card ${noisePassed ? 'pass' : 'fail'}`;
  const barNoise = document.getElementById('bar-noise');
  // For noise, lower is better — so green when low, red when high
  barNoise.className = `metric-bar-fill ${noisePassed ? 'green' : 'red'}`;
  setTimeout(() => { barNoise.style.width = noisePercent + '%'; }, 400);

  // Messages
  const msgClass = result.passed ? 'success' : 'error';
  const msgIcon = result.passed ? '✅' : '⚠️';
  qualityMessages.className = `quality-messages ${msgClass}`;
  qualityMessages.innerHTML = result.messages.map(msg =>
    `<div class="quality-message-item">
       <span class="msg-icon">${msgIcon}</span>
       <span>${msg}</span>
     </div>`
  ).join('');
}

/** Run validation and (if passing) enhancement on the selected file */
async function runQualityValidation(file) {
  // Show analyzing state
  analyzingOverlay.classList.add('show');
  qualityPanel.classList.remove('show');
  enhancementStatus.classList.remove('show', 'done');

  // Keep scan button disabled during analysis
  if (scanBtn) scanBtn.disabled = true;

  try {
    // Step 1: Validate
    const result = await window.ImageValidator.validate(file);
    displayQualityResults(result);

    if (!result.passed) {
      // Validation failed — show error, keep scan disabled
      if (typeof showToast === 'function') {
        showToast("Image quality check failed. Please try a different image.", "warning");
      }
      return;
    }

    // Step 2: Enhance (only if validation passed)
    enhancementStatus.classList.add('show');
    enhancementText.innerHTML = '<span class="enhance-spinner"></span> Enhancing image clarity &amp; contrast...';

    const enhancedBlob = await window.ImageValidator.enhance(file);

    // Replace currentFile with enhanced version
    const enhancedFile = new File([enhancedBlob], file.name, { type: file.type || 'image/jpeg' });
    currentFile = enhancedFile;

    // Update preview with enhanced image
    const enhancedURL = URL.createObjectURL(enhancedBlob);
    previewImg.src = enhancedURL;

    // Show enhancement complete
    enhancementStatus.classList.add('done');
    enhancementText.innerHTML = '✅ Image enhanced successfully — ready for scanning';

    // Enable scan button
    if (scanBtn) {
      scanBtn.disabled = false;
    }

    if (typeof showToast === 'function') {
      showToast("Image validated & enhanced! Click Scan Now to proceed.", "success");
    }

  } catch (err) {
    console.error('Quality validation error:', err);
    analyzingOverlay.classList.remove('show');
    if (typeof showToast === 'function') {
      showToast("Error analyzing image: " + err.message, "danger");
    }
  }
}

// --- Event Listeners ---
if (dropZone) dropZone.addEventListener("click", () => fileInput.click());

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault()
  dropZone.classList.add("drag-over")
})

dropZone.addEventListener("dragleave", (e) => {
  e.preventDefault()
  dropZone.classList.remove("drag-over")
})

dropZone.addEventListener("drop", (e) => {
  e.preventDefault()
  dropZone.classList.remove("drag-over")
  
  if (e.dataTransfer.files.length) {
    handleFileSelection(e.dataTransfer.files[0])
  }
})

fileInput.addEventListener("change", (e) => {
  if (e.target.files.length) {
    handleFileSelection(e.target.files[0])
  }
})

function handleFileSelection(file) {
    if (!file.type.startsWith('image/')) {
        if (typeof showToast === 'function') showToast('Please select an image file', 'error');
        return;
    }

    // Check file size (500 MB limit)
    if (file.size > 500 * 1024 * 1024) {
        if (typeof showToast === 'function') showToast('File is too large. Maximum size is 500 MB.', 'error');
        return;
    }

    currentFile = file;

    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImg.src = e.target.result;
        fileName.textContent = file.name;
        fileSize.textContent = (file.size / (1024 * 1024)).toFixed(2) + ' MB';
        
        dropZone.style.display = 'none';
        filePreview.classList.add('show');
        
        // Don't enable scan button yet — wait for quality validation
        if (scanBtn) {
            scanBtn.disabled = true;
        }

        // Auto-run quality validation
        runQualityValidation(file);
    };
    reader.readAsDataURL(file);
}

// Attach manual scan button listener (if auto-scan isn't wanted immediately)
if (scanBtn) {
    scanBtn.addEventListener("click", () => {
        if (currentFile) {
            uploadImage(currentFile);
        }
    });
}
