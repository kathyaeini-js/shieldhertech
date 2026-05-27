/* ===========================
   SheShield — Image Quality Validator & Enhancer
   Uses Canvas API for all image processing.
   =========================== */

const ImageValidator = (() => {

  // --- Configuration ---
  const CONFIG = {
    minBrightness: 40,
    maxBrightness: 240,
    minSharpness: 15,
    minResWidth: 200,
    minResHeight: 200,
    maxNoiseRatio: 0.35,
    maxFileSize: 500 * 1024 * 1024, // 500 MB
    analysisMaxDimension: 1024,      // downscale for analysis speed
  };

  // --- Helpers ---

  /** Load a File/Blob into an HTMLImageElement */
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { resolve(img); URL.revokeObjectURL(url); };
      img.onerror = () => { reject(new Error('Failed to load image')); URL.revokeObjectURL(url); };
      img.src = url;
    });
  }

  /** Draw image onto a canvas, optionally downscaling */
  function drawToCanvas(img, maxDim) {
    let w = img.naturalWidth;
    let h = img.naturalHeight;

    if (maxDim && (w > maxDim || h > maxDim)) {
      const scale = maxDim / Math.max(w, h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    return { canvas, ctx, width: w, height: h };
  }

  /** Convert RGBA pixel data to grayscale Float32Array */
  function toGrayscale(data, length) {
    const gray = new Float32Array(length / 4);
    for (let i = 0, j = 0; i < length; i += 4, j++) {
      gray[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    return gray;
  }

  // --- Quality Metrics ---

  /** Mean brightness (0-255) */
  function measureBrightness(gray) {
    let sum = 0;
    for (let i = 0; i < gray.length; i++) sum += gray[i];
    return sum / gray.length;
  }

  /** Laplacian variance — higher = sharper */
  function measureSharpness(gray, w, h) {
    // 3x3 Laplacian kernel: [0 1 0 / 1 -4 1 / 0 1 0]
    let sum = 0;
    let sumSq = 0;
    let count = 0;

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const lap = (
          gray[idx - w] +
          gray[idx - 1] +
          gray[idx + 1] +
          gray[idx + w] -
          4 * gray[idx]
        );
        sum += lap;
        sumSq += lap * lap;
        count++;
      }
    }

    const mean = sum / count;
    const variance = (sumSq / count) - (mean * mean);
    return Math.sqrt(Math.abs(variance));
  }

  /** Noise estimation via local-variance method */
  function measureNoise(gray, w, h) {
    // Sample 5x5 blocks, compute local variance, compare to global variance
    const blockSize = 5;
    let highVarCount = 0;
    let totalBlocks = 0;

    // Global variance
    let gSum = 0, gSumSq = 0;
    for (let i = 0; i < gray.length; i++) {
      gSum += gray[i];
      gSumSq += gray[i] * gray[i];
    }
    const gMean = gSum / gray.length;
    const gVar = (gSumSq / gray.length) - (gMean * gMean);
    const threshold = gVar * 0.15; // blocks with very high local variance → noise

    for (let y = 0; y <= h - blockSize; y += blockSize) {
      for (let x = 0; x <= w - blockSize; x += blockSize) {
        let lSum = 0, lSumSq = 0;
        for (let by = 0; by < blockSize; by++) {
          for (let bx = 0; bx < blockSize; bx++) {
            const v = gray[(y + by) * w + (x + bx)];
            lSum += v;
            lSumSq += v * v;
          }
        }
        const n = blockSize * blockSize;
        const lMean = lSum / n;
        const lVar = (lSumSq / n) - (lMean * lMean);

        if (lVar > threshold && lVar < gVar * 0.8) highVarCount++;
        totalBlocks++;
      }
    }

    return totalBlocks > 0 ? highVarCount / totalBlocks : 0;
  }

  // --- Enhancement ---

  /** Auto brightness/contrast via histogram stretching */
  function autoLevels(imageData) {
    const data = imageData.data;
    const len = data.length;

    // Find 1st and 99th percentile per channel
    for (let ch = 0; ch < 3; ch++) {
      const hist = new Uint32Array(256);
      for (let i = ch; i < len; i += 4) hist[data[i]]++;

      const total = len / 4;
      const lowCut = total * 0.01;
      const highCut = total * 0.99;

      let low = 0, high = 255;
      let acc = 0;
      for (let j = 0; j < 256; j++) {
        acc += hist[j];
        if (acc >= lowCut) { low = j; break; }
      }
      acc = 0;
      for (let j = 255; j >= 0; j--) {
        acc += hist[j];
        if (acc >= total - highCut) { high = j; break; }
      }

      const range = high - low || 1;
      for (let i = ch; i < len; i += 4) {
        data[i] = Math.min(255, Math.max(0, ((data[i] - low) / range) * 255));
      }
    }

    return imageData;
  }

  /** Sharpen using 3x3 unsharp convolution */
  function sharpen(ctx, w, h) {
    const src = ctx.getImageData(0, 0, w, h);
    const dst = ctx.createImageData(w, h);
    const s = src.data;
    const d = dst.data;

    // Sharpening kernel: [0 -1 0 / -1 5 -1 / 0 -1 0]
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        for (let c = 0; c < 3; c++) {
          const val =
            -s[((y - 1) * w + x) * 4 + c]
            - s[(y * w + (x - 1)) * 4 + c]
            + 5 * s[idx + c]
            - s[(y * w + (x + 1)) * 4 + c]
            - s[((y + 1) * w + x) * 4 + c];
          d[idx + c] = Math.min(255, Math.max(0, val));
        }
        d[idx + 3] = s[idx + 3]; // alpha
      }
    }
    // Copy border pixels
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        d[x * 4 + c] = s[x * 4 + c];
        d[((h - 1) * w + x) * 4 + c] = s[((h - 1) * w + x) * 4 + c];
      }
    }
    for (let y = 0; y < h; y++) {
      for (let c = 0; c < 4; c++) {
        d[(y * w) * 4 + c] = s[(y * w) * 4 + c];
        d[(y * w + w - 1) * 4 + c] = s[(y * w + w - 1) * 4 + c];
      }
    }

    return dst;
  }

  // --- Public API ---

  /**
   * Validate an image file for quality.
   * @param {File} file
   * @returns {Promise<{passed, brightness, sharpness, resolution, noise, width, height, messages}>}
   */
  async function validate(file) {
    const messages = [];
    let passed = true;

    // File size check
    if (file.size > CONFIG.maxFileSize) {
      return {
        passed: false,
        brightness: 0, sharpness: 0, resolution: 'N/A', noise: 0,
        width: 0, height: 0,
        messages: [`File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum is 500 MB.`]
      };
    }

    const img = await loadImage(file);
    const origW = img.naturalWidth;
    const origH = img.naturalHeight;
    const { ctx, width: w, height: h } = drawToCanvas(img, CONFIG.analysisMaxDimension);
    const pixels = ctx.getImageData(0, 0, w, h);
    const gray = toGrayscale(pixels.data, pixels.data.length);

    // Brightness
    const brightness = measureBrightness(gray);
    if (brightness < CONFIG.minBrightness) {
      passed = false;
      messages.push('Image is too dark. Please upload a brighter image or take it in better lighting.');
    } else if (brightness > CONFIG.maxBrightness) {
      passed = false;
      messages.push('Image is overexposed. Please upload a properly exposed image.');
    }

    // Resolution
    if (origW < CONFIG.minResWidth || origH < CONFIG.minResHeight) {
      passed = false;
      messages.push(`Resolution too low (${origW}×${origH}). Minimum is ${CONFIG.minResWidth}×${CONFIG.minResHeight}.`);
    }

    // Sharpness
    const sharpness = measureSharpness(gray, w, h);
    if (sharpness < CONFIG.minSharpness) {
      passed = false;
      messages.push('Image appears blurry. Please upload a clearer, sharper image.');
    }

    // Noise
    const noise = measureNoise(gray, w, h);
    if (noise > CONFIG.maxNoiseRatio) {
      passed = false;
      messages.push('Image has too much noise. Please upload a cleaner image taken in proper lighting.');
    }

    if (passed && messages.length === 0) {
      messages.push('Image quality meets all requirements. Enhancing for optimal analysis...');
    }

    return {
      passed,
      brightness: Math.round(brightness),
      sharpness: Math.round(sharpness * 10) / 10,
      resolution: `${origW} × ${origH}`,
      noise: Math.round(noise * 100),
      width: origW,
      height: origH,
      messages
    };
  }

  /**
   * Enhance an image (auto-levels + sharpening).
   * @param {File} file
   * @returns {Promise<Blob>}
   */
  async function enhance(file) {
    const img = await loadImage(file);
    const { canvas, ctx, width: w, height: h } = drawToCanvas(img, null); // full resolution

    // 1. Auto brightness/contrast
    let imageData = ctx.getImageData(0, 0, w, h);
    imageData = autoLevels(imageData);
    ctx.putImageData(imageData, 0, 0);

    // 2. Sharpen
    const sharpened = sharpen(ctx, w, h);
    ctx.putImageData(sharpened, 0, 0);

    // Export
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob);
      }, file.type || 'image/jpeg', 0.92);
    });
  }

  return { validate, enhance, CONFIG };
})();

// Make globally accessible
window.ImageValidator = ImageValidator;
