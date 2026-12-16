import jsQR from 'jsqr';
import {
  HALF_W,
  HALF_H,
  HALF_ANCHORS,
  DEFAULT_LJK_CAPACITY,
  OPTIONS,
  getHalfBubblePosition,
} from './ljkLayout';
import { Exam, Student, QuestionKey } from './ljkGenerator';

export type OmrSensitivity = 'sangat_peka' | 'tinggi' | 'normal';

export interface ScanResult {
  id?: string;
  examId?: string;
  studentId: string;
  presensi: string;
  nama: string;
  kelas: string;
  mapel: string;
  benar: number;
  salah: number;
  kosong: number;
  skor: number;
  statusRagu: boolean;
  detailJawaban: Record<string, string>;
  previewImage: string;
  anchorsDetected?: boolean;
  qrRead?: boolean;
  detectedMapel?: string;
  detectedExamId?: string;
  detectedJumlahSoal?: number;
  uprightScore?: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface AnchorDetectionResult {
  locked: boolean;
  corners: {
    tl: Point2D | null;
    tr: Point2D | null;
    bl: Point2D | null;
    br: Point2D | null;
  };
  lockedCount: number;
  qrDetected?: boolean;
  readyToCapture?: boolean;
  qrPayload?: QrIdentityPayload | null;
}

export interface QrIdentityPayload {
  sId?: string;
  prs?: string;
  nm?: string;
  kls?: string;
  mpl?: string;
  jml?: number;
  eId?: string;
}

// Reusable histogram buffer (256 bins) to avoid thousands of .sort() allocations per frame
const HIST_BINS = new Uint16Array(256);

export function parseQrIdentityJson(rawText?: string | null): QrIdentityPayload | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Format baru super ringkas (L1|<presensi>|<kelas>|<nama>|<mapel>|<jml>) — QR modul besar & instan terbaca HP
  if (trimmed.startsWith('L1|')) {
    const parts = trimmed.split('|');
    const prs = (parts[1] || '').trim();
    const kls = (parts[2] || '').trim();
    const nm = (parts[3] || '').trim();
    const mpl = (parts[4] || '').trim();
    const jmlNum = Number(parts[5]);
    if (prs || nm || kls) {
      return {
        prs: prs || undefined,
        kls: kls || undefined,
        nm: nm || undefined,
        mpl: mpl || undefined,
        jml: Number.isFinite(jmlNum) && jmlNum > 0 ? jmlNum : undefined,
      };
    }
  }

  // Format lama JSON LJK (tetap didukung penuh untuk lembar yang sudah dicetak sebelumnya)
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && (parsed.nm || parsed.prs || parsed.sId || parsed.kls)) {
      return parsed as QrIdentityPayload;
    }
  } catch {
    // Abaikan jika bukan QR identitas LJK
  }
  return null;
}

/**
 * Menghitung peta kecerahan khusus OMR (Blue-Suppressed Luminance):
 * Mendukung LJK Hitam Putih maupun LJK Berwarna lama (menekan warna biru cetak agar tidak mengganggu deteksi bulatan).
 */
function buildOmrLuminanceMap(
  imgData: Uint8ClampedArray,
  width: number,
  height: number
): Uint8Array {
  const lum = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < imgData.length; i += 4, j++) {
    const r = imgData[i];
    const g = imgData[i + 1];
    const b = imgData[i + 2];
    const baseGray = (r * 77 + g * 150 + b * 29) >> 8;
    // Hanya tekan cyan/biru terang cetakan form lama; tinta pulpen biru tua (baseGray <= 115) tetap dipertahankan gelap!
    const blueExcess =
      baseGray > 115 && b > r + 26 && g > r + 8 ? ((b - r - 26) * 3) >> 2 : 0;
    const val = baseGray + blueExcess;
    lum[j] = val > 255 ? 255 : val;
  }
  return lum;
}

/**
 * Menjalankan dekoder jsQR dengan:
 * 1. Padding Quiet-Zone Putih Bersih (16px) di sekeliling potongan QR agar garis kotak tabel / header "QR IDENTITAS" tidak mengganggu Finder Pattern
 * 2. Local Adaptive Integral-Image Thresholding (tahan terhadap foto kamera HP yang redup, bayangan miring, atau kontras rendah)
 * 3. Multi-pass Global Contrast Stretching
 */
function decodeQrFromCroppedCanvas(
  cropCanvas: HTMLCanvasElement,
  fastMode = false
): QrIdentityPayload | null {
  const w = cropCanvas.width;
  const h = cropCanvas.height;
  const ctx = cropCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || w < 32 || h < 32) return null;

  const baseImg = ctx.getImageData(0, 0, w, h);
  const rawData = baseImg.data;

  // Pass 0a: Langsung coba citra asli (< 3ms jika QR sudah tajam)
  const directQr = jsQR(rawData, w, h, { inversionAttempts: 'dontInvert' });
  const parsedDirect = parseQrIdentityJson(directQr?.data);
  if (parsedDirect) return parsedDirect;

  // Pada mode live preview HP, cukup 1 pass ringan tambahan (global threshold cepat) agar tidak membekukan UI!
  if (fastMode) {
    const totalPx = w * h;
    let minG = 255;
    let maxG = 0;
    const gray = new Uint8Array(totalPx);
    for (let p = 0; p < totalPx; p++) {
      const i = p << 2;
      const g = (rawData[i] * 77 + rawData[i + 1] * 150 + rawData[i + 2] * 29) >> 8;
      gray[p] = g;
      if (g < minG) minG = g;
      if (g > maxG) maxG = g;
    }
    const span = maxG - minG;
    if (span < 28) return null;
    const thresh = minG + span * 0.5;
    const binData = new Uint8ClampedArray(rawData.length);
    const pad = 10;
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const p = rowOff + x;
        const i = p << 2;
        const v = x < pad || x >= w - pad || y < pad || y >= h - pad ? 255 : gray[p] < thresh ? 0 : 255;
        binData[i] = v;
        binData[i + 1] = v;
        binData[i + 2] = v;
        binData[i + 3] = 255;
      }
    }
    const fastBinQr = jsQR(binData, w, h, { inversionAttempts: 'dontInvert' });
    return parseQrIdentityJson(fastBinQr?.data);
  }

  // Bangun peta grayscale + Integral Image (Summed-Area Table) untuk Adaptive Local Thresholding O(1)
  const totalPixels = w * h;
  const gray = new Uint8Array(totalPixels);
  const integral = new Uint32Array((w + 1) * (h + 1));
  let minG = 255;
  let maxG = 0;

  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const rowOff = y * w;
    const intRowOff = (y + 1) * (w + 1);
    const intPrevRowOff = y * (w + 1);
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      const i = p << 2;
      const g = (rawData[i] * 77 + rawData[i + 1] * 150 + rawData[i + 2] * 29) >> 8;
      gray[p] = g;
      if (g < minG) minG = g;
      if (g > maxG) maxG = g;
      rowSum += g;
      integral[intRowOff + x + 1] = integral[intPrevRowOff + x + 1] + rowSum;
    }
  }

  const workData = new Uint8ClampedArray(rawData.length);
  const pad = 12; // Quiet zone putih bersih di tepi luar agar garis bingkai kotak tidak menempel pada Finder Pattern QR
  const span = Math.max(20, maxG - minG);

  // Pass 0b: Sharpening 3x3 (Unsharp Laplacian) + Contrast Stretch + Quiet-Zone Border
  // Sangat efektif memulihkan QR yang sedikit blur pada kamera HP sebelum autofokus penuh
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      const i = p << 2;
      if (x < pad || x >= w - pad || y < pad || y >= h - pad) {
        workData[i] = 255;
        workData[i + 1] = 255;
        workData[i + 2] = 255;
        workData[i + 3] = 255;
        continue;
      }
      const c = gray[p];
      const top = gray[p - w];
      const bot = gray[p + w];
      const left = gray[p - 1];
      const right = gray[p + 1];
      const sharp = c * 5 - top - bot - left - right;
      const stretched = Math.round(((sharp - minG) * 255) / span);
      const v = stretched < 128 ? 0 : 255;
      workData[i] = v;
      workData[i + 1] = v;
      workData[i + 2] = v;
      workData[i + 3] = 255;
    }
  }
  const sharpQr = jsQR(workData, w, h, { inversionAttempts: 'dontInvert' });
  const parsedSharp = parseQrIdentityJson(sharpQr?.data);
  if (parsedSharp) return parsedSharp;

  // Pass 1: Local Adaptive Block Thresholding cepat (1 ukuran jendela optimal x 2 bias -> 4x lebih cepat!)
  const winRadius = Math.max(7, Math.round(Math.min(w, h) * 0.052));
  const localBiases = [0.90, 0.82];

  for (const bias of localBiases) {
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      const y0 = Math.max(0, y - winRadius);
      const y1 = Math.min(h - 1, y + winRadius);
      const iy0 = y0 * (w + 1);
      const iy1 = (y1 + 1) * (w + 1);
      const boxH = y1 - y0 + 1;

      for (let x = 0; x < w; x++) {
        const p = rowOff + x;
        const i = p << 2;
        if (x < pad || x >= w - pad || y < pad || y >= h - pad) {
          workData[i] = 255;
          workData[i + 1] = 255;
          workData[i + 2] = 255;
          workData[i + 3] = 255;
          continue;
        }
        const x0 = Math.max(0, x - winRadius);
        const x1 = Math.min(w - 1, x + winRadius);
        const area = (x1 - x0 + 1) * boxH;
        const sum =
          integral[iy1 + x1 + 1] -
          integral[iy0 + x1 + 1] -
          integral[iy1 + x0] +
          integral[iy0 + x0];
        const localMean = sum / area;
        const v = gray[p] < localMean * bias ? 0 : 255;
        workData[i] = v;
        workData[i + 1] = v;
        workData[i + 2] = v;
        workData[i + 3] = 255;
      }
    }

    const localQr = jsQR(workData, w, h, { inversionAttempts: 'dontInvert' });
    const parsedLocal = parseQrIdentityJson(localQr?.data);
    if (parsedLocal) return parsedLocal;
  }

  // Pass 2: Global Contrast Threshold tunggal (0.50) dengan tepi Quiet-Zone putih
  const thresh = minG + span * 0.50;
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      const i = p << 2;
      const isBorder = x < pad || x >= w - pad || y < pad || y >= h - pad;
      const v = isBorder ? 255 : gray[p] < thresh ? 0 : 255;
      workData[i] = v;
      workData[i + 1] = v;
      workData[i + 2] = v;
      workData[i + 3] = 255;
    }
  }
  const binQr = jsQR(workData, w, h, { inversionAttempts: 'dontInvert' });
  const parsedBin = parseQrIdentityJson(binQr?.data);
  if (parsedBin) return parsedBin;

  return null;
}

/**
 * Membaca QR Code Identitas Siswa langsung dari sumber resolusi asli (Video Kamera Live atau Foto Kamera Sistem)
 * SEBELUM gambar diperkecil ke 1050x742, sehingga ketajaman modul QR terjaga 100%.
 */
export function decodeQrFromHighResSource(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  cropStartX: number,
  cropStartY: number,
  cropW: number,
  cropH: number,
  workCanvas?: HTMLCanvasElement
): QrIdentityPayload | null {
  if (cropW <= 0 || cropH <= 0) return null;
  const canvas = workCanvas || document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Uji 3 variasi jendela area QR di kanan-atas LJK (ketat, medium, dan lebar)
  const boxes = [
    { rx: 0.765, ry: 0.135, rw: 0.165, rh: 0.185, targetW: 280, targetH: 265 },
    { rx: 0.720, ry: 0.105, rw: 0.230, rh: 0.250, targetW: 310, targetH: 295 },
    { rx: 0.650, ry: 0.065, rw: 0.310, rh: 0.340, targetW: 340, targetH: 320 },
  ];

  const pad = 14;
  for (const box of boxes) {
    const qx = cropStartX + cropW * box.rx;
    const qy = cropStartY + cropH * box.ry;
    const qw = cropW * box.rw;
    const qh = cropH * box.rh;

    canvas.width = box.targetW + pad * 2;
    canvas.height = box.targetH + pad * 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(source, qx, qy, qw, qh, pad, pad, box.targetW, box.targetH);

    const decoded = decodeQrFromCroppedCanvas(canvas);
    if (decoded) return decoded;
  }

  return null;
}

/**
 * Melakukan Perspective-Warp khusus untuk kotak QR Code (x=164..190mm, y=21.5..44mm)
 * langsung dari sumber resolusi asli (kamera/foto HD) menggunakan 4 anchor sudut yang sudah terdeteksi.
 * Hasilnya jauh lebih tajam dibanding membaca QR dari kanvas yang sudah diperkecil!
 */
export function decodeWarpedQrFromAnchors(
  sourceCanvas: HTMLCanvasElement,
  corners: { tl: Point2D; tr: Point2D; bl: Point2D; br: Point2D }
): QrIdentityPayload | null {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx || sw < 64 || sh < 64) return null;

  const halfSize = HALF_ANCHORS.size / 2;
  const idealTL: Point2D = { x: HALF_ANCHORS.tl.x + halfSize, y: HALF_ANCHORS.tl.y + halfSize };
  const idealTR: Point2D = { x: HALF_ANCHORS.tr.x + halfSize, y: HALF_ANCHORS.tr.y + halfSize };
  const idealBR: Point2D = { x: HALF_ANCHORS.br.x + halfSize, y: HALF_ANCHORS.br.y + halfSize };
  const idealBL: Point2D = { x: HALF_ANCHORS.bl.x + halfSize, y: HALF_ANCHORS.bl.y + halfSize };

  const H = solveHomographyMatrix(
    [idealTL, idealTR, idealBR, idealBL],
    [corners.tl, corners.tr, corners.br, corners.bl]
  );
  if (!H) return null;

  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;
  const qrCanvas = document.createElement('canvas');
  const qrCtx = qrCanvas.getContext('2d', { willReadFrequently: true });
  if (!qrCtx) return null;

  // Uji 2 jendela mm di sekitar kotak QR (ketat di dalam bingkai & sedikit lebih longgar)
  const mmBoxes = [
    { x0: 165.4, y0: 22.1, x1: 188.6, y1: 43.7, size: 280 },
    { x0: 162.8, y0: 20.0, x1: 190.6, y1: 45.2, size: 300 },
  ];
  const quietPad = 16;

  for (const box of mmBoxes) {
    const outW = box.size + quietPad * 2;
    const outH = box.size + quietPad * 2;
    qrCanvas.width = outW;
    qrCanvas.height = outH;
    const outImg = qrCtx.createImageData(outW, outH);
    const dst = outImg.data;
    dst.fill(255);

    const mmW = box.x1 - box.x0;
    const mmH = box.y1 - box.y0;

    for (let py = 0; py < box.size; py++) {
      const mmY = box.y0 + (py / box.size) * mmH;
      const dstRow = (py + quietPad) * outW;
      for (let px = 0; px < box.size; px++) {
        const mmX = box.x0 + (px / box.size) * mmW;
        const denom = H[6] * mmX + H[7] * mmY + 1;
        const sx = (H[0] * mmX + H[1] * mmY + H[2]) / denom;
        const sy = (H[3] * mmX + H[4] * mmY + H[5]) / denom;
        const clampedX = Math.min(sw - 1.001, Math.max(0, sx));
        const clampedY = Math.min(sh - 1.001, Math.max(0, sy));
        const x0 = Math.floor(clampedX);
        const y0 = Math.floor(clampedY);
        const x1 = Math.min(sw - 1, x0 + 1);
        const y1 = Math.min(sh - 1, y0 + 1);
        const fx = clampedX - x0;
        const fy = clampedY - y0;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const i00 = (y0 * sw + x0) * 4;
        const i10 = (y0 * sw + x1) * 4;
        const i01 = (y1 * sw + x0) * 4;
        const i11 = (y1 * sw + x1) * 4;
        const di = (dstRow + px + quietPad) * 4;

        dst[di] = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11;
        dst[di + 1] = srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11;
        dst[di + 2] = srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11;
        dst[di + 3] = 255;
      }
    }

    qrCtx.putImageData(outImg, 0, 0);
    const decoded = decodeQrFromCroppedCanvas(qrCanvas);
    if (decoded) return decoded;
  }

  return null;
}

/**
 * Membaca QR Code Identitas Siswa secara cepat & akurat pada kanvas LJK:
 * - Memotong tepat di dalam kotak QR (membuang garis bingkai luar & judul hitam "QR IDENTITAS")
 * - Menambahkan quiet-zone putih bersih 14px di sekeliling potongan QR
 */
function decodeLjkQrCode(
  sourceCanvas: HTMLCanvasElement,
  isWarped: boolean
): QrIdentityPayload | null {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  if (w === 0 || h === 0) return null;

  // Koordinat ketat area QR di kanan atas LJK (x=165..189mm, y=22..43.8mm pada citra warp 210x148.5mm)
  const regions = isWarped
    ? [
        {
          // Potongan ketat langsung pada modul QR (menghindari garis kotak & bar hitam "QR IDENTITAS")
          sx: Math.floor((165.4 / HALF_W) * w),
          sy: Math.floor((22.2 / HALF_H) * h),
          sw: Math.ceil((23.2 / HALF_W) * w),
          sh: Math.ceil((21.2 / HALF_H) * h),
          scale: 2.5,
        },
        {
          // Potongan sedikit lebih longgar untuk toleransi kemiringan 1-2mm
          sx: Math.floor((163.2 / HALF_W) * w),
          sy: Math.floor((20.8 / HALF_H) * h),
          sw: Math.ceil((27.2 / HALF_W) * w),
          sh: Math.ceil((24.2 / HALF_H) * h),
          scale: 2.3,
        },
        {
          // Potongan medium (kompatibel dengan cetakan LJK versi lama maupun sedikit miring)
          sx: Math.floor((159.5 / HALF_W) * w),
          sy: Math.floor((18.0 / HALF_H) * h),
          sw: Math.ceil((32.0 / HALF_W) * w),
          sh: Math.ceil((28.5 / HALF_H) * h),
          scale: 2.1,
        },
        {
          // Potongan lebar area kanan atas
          sx: Math.floor((148.0 / HALF_W) * w),
          sy: Math.floor((12.0 / HALF_H) * h),
          sw: Math.ceil((48.0 / HALF_W) * w),
          sh: Math.ceil((38.0 / HALF_H) * h),
          scale: 1.9,
        },
      ]
    : [
        {
          sx: Math.floor(w * 0.74),
          sy: Math.floor(h * 0.12),
          sw: Math.floor(w * 0.19),
          sh: Math.floor(h * 0.22),
          scale: 2.2,
        },
        {
          sx: Math.floor(w * 0.64),
          sy: Math.floor(h * 0.08),
          sw: Math.floor(w * 0.30),
          sh: Math.floor(h * 0.32),
          scale: 1.9,
        },
        {
          sx: Math.floor(w * 0.56),
          sy: Math.floor(h * 0.04),
          sw: Math.floor(w * 0.41),
          sh: Math.floor(h * 0.42),
          scale: 1.6,
        },
      ];

  const cropCanvas = document.createElement('canvas');
  const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });
  if (!cropCtx) return null;

  const quietPad = 14;

  for (const reg of regions) {
    const innerW = Math.max(140, Math.round(reg.sw * reg.scale));
    const innerH = Math.max(140, Math.round(reg.sh * reg.scale));
    const targetW = innerW + quietPad * 2;
    const targetH = innerH + quietPad * 2;

    cropCanvas.width = targetW;
    cropCanvas.height = targetH;
    cropCtx.fillStyle = '#ffffff';
    cropCtx.fillRect(0, 0, targetW, targetH);
    cropCtx.imageSmoothingEnabled = true;

    const safeSx = Math.max(0, reg.sx);
    const safeSy = Math.max(0, reg.sy);
    const safeSw = Math.min(w - safeSx, reg.sw);
    const safeSh = Math.min(h - safeSy, reg.sh);
    if (safeSw <= 10 || safeSh <= 10) continue;

    cropCtx.drawImage(
      sourceCanvas,
      safeSx,
      safeSy,
      safeSw,
      safeSh,
      quietPad,
      quietPad,
      innerW,
      innerH
    );

    const decoded = decodeQrFromCroppedCanvas(cropCanvas);
    if (decoded) return decoded;
  }

  return null;
}

/**
 * Memotong area QR kanan-atas dari frame video/kanvas ke kanvas kerja berukuran 300x280 dengan quiet-zone putih.
 * Dapat langsung dipakai baik oleh Hardware BarcodeDetector (< 2ms) maupun jsQR fastMode (< 6ms).
 */
export function drawLiveQrCropToCanvas(
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  cropStartX: number,
  cropStartY: number,
  cropW: number,
  cropH: number,
  workCanvas: HTMLCanvasElement,
  wideMode = false
): boolean {
  if (cropW <= 0 || cropH <= 0) return false;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  const pad = 14;
  const targetW = wideMode ? 310 : 290;
  const targetH = wideMode ? 290 : 270;
  const qx = cropStartX + cropW * (wideMode ? 0.58 : 0.70);
  const qy = cropStartY + cropH * (wideMode ? 0.04 : 0.09);
  const qw = cropW * (wideMode ? 0.39 : 0.26);
  const qh = cropH * (wideMode ? 0.40 : 0.28);

  workCanvas.width = targetW + pad * 2;
  workCanvas.height = targetH + pad * 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, workCanvas.width, workCanvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(source, qx, qy, qw, qh, pad, pad, targetW, targetH);
  return true;
}

/**
 * Pre-dekode QR Siswa secara super cepat (< 7ms) langsung dari frame video live agar identitas siswa
 * langsung tampil otomatis di layar kamera HP tanpa membuat HP lag.
 */
export function probeLiveQrFromVideo(
  video: HTMLVideoElement,
  cropStartX: number,
  cropStartY: number,
  cropW: number,
  cropH: number,
  workCanvas: HTMLCanvasElement,
  wideMode = false
): QrIdentityPayload | null {
  const ok = drawLiveQrCropToCanvas(
    video,
    cropStartX,
    cropStartY,
    cropW,
    cropH,
    workCanvas,
    wideMode
  );
  if (!ok) return null;
  return decodeQrFromCroppedCanvas(workCanvas, true);
}

interface AnchorCandidate {
  x: number;
  y: number;
  score: number;
  darkLevel: number;
}

/**
 * Mencari kandidat blok hitam kotak 6x6 mm di kuadran sudut:
 * - Kebal terhadap meja gelap di luar kertas (threshold dihitung relatif terhadap kertas putih kuadran & moat lokal)
 * - Membedakan kotak persegi padat (sudut diagonal gelap) dari bulatan soal terarsir (sudut putih) dan pola QR (berongga)
 */
function findSquareCandidatesInRegion(
  lum: Uint8Array,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cornerType: 'tl' | 'tr' | 'bl' | 'br'
): AnchorCandidate[] {
  HIST_BINS.fill(0);
  let count = 0;
  let sum = 0;

  const step = 2;
  for (let y = y0; y < y1; y += step) {
    const rowOffset = y * width;
    for (let x = x0; x < x1; x += step) {
      const v = lum[rowOffset + x];
      HIST_BINS[v]++;
      sum += v;
      count++;
    }
  }
  if (count === 0) return [];

  // Kertas putih kuadran (persentil ke-80) agar meja gelap di sudut luar tidak merusak threshold
  const p80Rank = Math.floor(count * 0.8);
  const p10Rank = Math.floor(count * 0.1);
  let acc = 0;
  let paperPeak = 210;
  let darkP10 = 40;
  let gotP10 = false;
  for (let b = 0; b < 256; b++) {
    acc += HIST_BINS[b];
    if (!gotP10 && acc >= p10Rank) {
      darkP10 = b;
      gotP10 = true;
    }
    if (acc >= p80Rank) {
      paperPeak = b;
      break;
    }
  }

  const avg = sum / count;
  if (paperPeak < 85 || paperPeak - darkP10 < 24) return [];

  // Ambang piksel gelap relatif terhadap puncak kertas putih (kebal bayangan meja hitam)
  const darkThresh = Math.min(168, Math.max(darkP10 + 18, Math.round(paperPeak * 0.64)));
  const brightMoatThresh = Math.max(darkThresh + 20, Math.round(paperPeak * 0.74));

  // Setengah sisi kotak uji ~2.2mm (aman di dalam kotak 6x6mm = ±3mm, cukup lebar membedakan kotak vs bulatan 4.5mm)
  const pxPerMm = Math.min(width / HALF_W, height / HALF_H);
  const winRadius = Math.max(2, Math.round(pxPerMm * 2.15));
  const moatRadius = Math.max(winRadius + 3, Math.round(pxPerMm * 4.8));

  const maxDist = Math.hypot(x1 - x0, y1 - y0) || 1;
  const cornerX = cornerType === 'tl' || cornerType === 'bl' ? x0 : x1;
  const cornerY = cornerType === 'tl' || cornerType === 'tr' ? y0 : y1;

  const searchX0 = Math.max(moatRadius, x0);
  const searchY0 = Math.max(moatRadius, y0);
  const searchX1 = Math.min(width - 1 - moatRadius, x1);
  const searchY1 = Math.min(height - 1 - moatRadius, y1);

  const candidates: AnchorCandidate[] = [];
  const winStep = winRadius >= 6 ? 2 : 1;

  for (let y = searchY0; y < searchY1; y += 2) {
    for (let x = searchX0; x < searchX1; x += 2) {
      const centerLum = lum[y * width + x];
      if (centerLum > darkThresh) continue;

      let darkPixels = 0;
      let totalWin = 0;
      let winLumSum = 0;
      for (let dy = -winRadius; dy <= winRadius; dy += winStep) {
        const rOff = (y + dy) * width;
        for (let dx = -winRadius; dx <= winRadius; dx += winStep) {
          const v = lum[rOff + x + dx];
          totalWin++;
          winLumSum += v;
          if (v <= darkThresh) {
            darkPixels++;
          }
        }
      }

      const fillRatio = darkPixels / Math.max(1, totalWin);
      if (fillRatio < 0.52) continue;

      // Uji 4 sudut diagonal kotak persegi (bulatan berdiameter 4.5mm akan terang di sini; kotak 6x6mm tetap gelap!)
      const diagOff = Math.max(2, Math.round(winRadius * 0.9));
      let diagDark = 0;
      const diagPts: Array<[number, number]> = [
        [-diagOff, -diagOff],
        [diagOff, -diagOff],
        [-diagOff, diagOff],
        [diagOff, diagOff],
      ];
      for (let d = 0; d < 4; d++) {
        const px = x + diagPts[d][0];
        const py = y + diagPts[d][1];
        if (lum[py * width + px] <= darkThresh + 14) {
          diagDark++;
        }
      }
      if (diagDark < 2) continue;

      // Cek cincin kertas putih di luar 6x6mm
      const moatOffsets: Array<[number, number]> = [
        [-moatRadius, 0],
        [moatRadius, 0],
        [0, -moatRadius],
        [0, moatRadius],
        [-moatRadius, -moatRadius],
        [moatRadius, -moatRadius],
        [-moatRadius, moatRadius],
        [moatRadius, moatRadius],
      ];
      let brightSides = 0;
      let moatBrightSum = 0;
      let maxMoatLum = 0;
      for (let m = 0; m < moatOffsets.length; m++) {
        const mx = x + moatOffsets[m][0];
        const my = y + moatOffsets[m][1];
        const mv = lum[my * width + mx];
        if (mv > maxMoatLum) maxMoatLum = mv;
        if (mv >= brightMoatThresh) {
          brightSides++;
          moatBrightSum += mv;
        }
      }

      // Wajib sisi ke arah dalam kertas terang (mencegah mengunci meja gelap di luar kertas)
      const innerDx = cornerType === 'tl' || cornerType === 'bl' ? moatRadius : -moatRadius;
      const innerDy = cornerType === 'tl' || cornerType === 'tr' ? moatRadius : -moatRadius;
      const innerBrightCount =
        (lum[(y + innerDy) * width + x] >= brightMoatThresh ? 1 : 0) +
        (lum[y * width + (x + innerDx)] >= brightMoatThresh ? 1 : 0) +
        (lum[(y + innerDy) * width + (x + innerDx)] >= brightMoatThresh ? 1 : 0);

      if (innerBrightCount < 2 || brightSides < 4) continue;

      const coreMean = winLumSum / Math.max(1, totalWin);
      const moatMean = brightSides > 0 ? moatBrightSum / brightSides : maxMoatLum;
      const contrastRatio = Math.min(1, Math.max(0, (moatMean - coreMean) / Math.max(60, moatMean)));
      if (moatMean - coreMean < 36) continue;

      const distToCorner = Math.hypot(x - cornerX, y - cornerY);
      const cornerProximity = 1 - Math.min(1, distToCorner / maxDist);
      const moatBonus = brightSides / 8;
      const squareBonus = diagDark / 4;

      const totalScore =
        fillRatio * 0.30 +
        squareBonus * 0.16 +
        contrastRatio * 0.22 +
        moatBonus * 0.14 +
        cornerProximity * 0.18;

      candidates.push({
        x,
        y,
        score: totalScore,
        darkLevel: Math.min(168, Math.round(coreMean + (moatMean - coreMean) * 0.42)),
      });
    }
  }

  if (candidates.length === 0) return [];
  candidates.sort((a, b) => b.score - a.score);

  // Ambil hingga 4 puncak kandidat terpisah agar detectFourAnchors dapat memilih kombinasi 4 sudut paling presisi
  const nmsRadius = Math.max(8, Math.round(Math.min(width, height) * 0.045));
  const picked: AnchorCandidate[] = [];
  for (let i = 0; i < candidates.length && picked.length < 4; i++) {
    const c = candidates[i];
    const tooClose = picked.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < nmsRadius);
    if (!tooClose) {
      picked.push(c);
    }
  }
  return picked;
}

function refineSquareCenter(
  lum: Uint8Array,
  width: number,
  height: number,
  cand: AnchorCandidate
): Point2D {
  const pxPerMm = Math.min(width / HALF_W, height / HALF_H);
  const refineR = Math.max(3, Math.round(pxPerMm * 3.4));
  const thresh = cand.darkLevel;

  let cxSum = 0;
  let cySum = 0;
  let cWeight = 0;
  for (let dy = -refineR; dy <= refineR; dy++) {
    const py = cand.y + dy;
    if (py < 0 || py >= height) continue;
    const rowOff = py * width;
    for (let dx = -refineR; dx <= refineR; dx++) {
      const px = cand.x + dx;
      if (px < 0 || px >= width) continue;
      const v = lum[rowOff + px];
      if (v <= thresh) {
        const w = thresh - v + 1;
        cxSum += px * w;
        cySum += py * w;
        cWeight += w;
      }
    }
  }
  if (cWeight === 0) return { x: cand.x, y: cand.y };
  return {
    x: cxSum / cWeight,
    y: cySum / cWeight,
  };
}

/**
 * Deteksi 4 kotak hitam sudut (HALF_ANCHORS) secara presisi:
 * Menguji kombinasi kandidat kuadran terhadap simetri persegi panjang & rasio aspek LJK (184 / 128.5 = 1.432)
 * sehingga tidak pernah salah mengunci pola QR di kanan-atas atau bulatan terarsir di kanan-bawah.
 */
export function detectFourAnchors(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): AnchorDetectionResult {
  const imgData = ctx.getImageData(0, 0, width, height).data;
  const lum = buildOmrLuminanceMap(imgData, width, height);

  const qW = Math.floor(width * 0.34);
  const qH = Math.floor(height * 0.34);

  const tlCands = findSquareCandidatesInRegion(lum, width, height, 2, 2, qW, qH, 'tl');
  const trCands = findSquareCandidatesInRegion(
    lum,
    width,
    height,
    width - qW,
    2,
    width - 2,
    qH,
    'tr'
  );
  const blCands = findSquareCandidatesInRegion(
    lum,
    width,
    height,
    2,
    height - qH,
    qW,
    height - 2,
    'bl'
  );
  const brCands = findSquareCandidatesInRegion(
    lum,
    width,
    height,
    width - qW,
    height - qH,
    width - 2,
    height - 2,
    'br'
  );

  let bestTuple: {
    tl: AnchorCandidate;
    tr: AnchorCandidate;
    bl: AnchorCandidate;
    br: AnchorCandidate;
    comboScore: number;
  } | null = null;

  const expectedAnchorRatio = (HALF_ANCHORS.tr.x - HALF_ANCHORS.tl.x) / (HALF_ANCHORS.bl.y - HALF_ANCHORS.tl.y); // ~1.4319

  if (tlCands.length > 0 && trCands.length > 0 && blCands.length > 0 && brCands.length > 0) {
    for (const tl of tlCands) {
      for (const tr of trCands) {
        if (tr.x <= tl.x + width * 0.34) continue;
        for (const bl of blCands) {
          if (bl.y <= tl.y + height * 0.34) continue;
          for (const br of brCands) {
            if (br.x <= bl.x + width * 0.34 || br.y <= tr.y + height * 0.34) continue;

            const topW = Math.hypot(tr.x - tl.x, tr.y - tl.y);
            const botW = Math.hypot(br.x - bl.x, br.y - bl.y);
            const leftH = Math.hypot(bl.x - tl.x, bl.y - tl.y);
            const rightH = Math.hypot(br.x - tr.x, br.y - tr.y);
            const diag1 = Math.hypot(br.x - tl.x, br.y - tl.y);
            const diag2 = Math.hypot(bl.x - tr.x, bl.y - tr.y);

            if (
              topW <= width * 0.36 ||
              botW <= width * 0.36 ||
              leftH <= height * 0.36 ||
              rightH <= height * 0.36
            ) {
              continue;
            }

            const wErr = Math.abs(topW - botW) / Math.max(topW, botW);
            const hErr = Math.abs(leftH - rightH) / Math.max(leftH, rightH);
            const dErr = Math.abs(diag1 - diag2) / Math.max(diag1, diag2);
            if (wErr >= 0.28 || hErr >= 0.28 || dErr >= 0.24) continue;

            const avgW = (topW + botW) * 0.5;
            const avgH = (leftH + rightH) * 0.5;
            const rectRatio = avgW / Math.max(1, avgH);
            const ratioDiff = Math.abs(rectRatio - expectedAnchorRatio) / expectedAnchorRatio;
            if (ratioDiff > 0.45) continue;

            const avgCandScore = (tl.score + tr.score + bl.score + br.score) * 0.25;
            const geomPenalty = wErr * 0.55 + hErr * 0.55 + dErr * 0.65 + ratioDiff * 0.25;
            const comboScore = avgCandScore - geomPenalty;

            if (!bestTuple || comboScore > bestTuple.comboScore) {
              bestTuple = { tl, tr, bl, br, comboScore };
            }
          }
        }
      }
    }
  }

  if (bestTuple) {
    return {
      locked: true,
      corners: {
        tl: refineSquareCenter(lum, width, height, bestTuple.tl),
        tr: refineSquareCenter(lum, width, height, bestTuple.tr),
        bl: refineSquareCenter(lum, width, height, bestTuple.bl),
        br: refineSquareCenter(lum, width, height, bestTuple.br),
      },
      lockedCount: 4,
    };
  }

  const tlPt = tlCands[0] ? refineSquareCenter(lum, width, height, tlCands[0]) : null;
  const trPt = trCands[0] ? refineSquareCenter(lum, width, height, trCands[0]) : null;
  const blPt = blCands[0] ? refineSquareCenter(lum, width, height, blCands[0]) : null;
  const brPt = brCands[0] ? refineSquareCenter(lum, width, height, brCands[0]) : null;
  const rawCount = [tlPt, trPt, blPt, brPt].filter(Boolean).length;

  return {
    locked: false,
    corners: { tl: tlPt, tr: trPt, bl: blPt, br: brPt },
    lockedCount: rawCount,
  };
}

/**
 * Probe frame kamera HP secara real-time:
 * Hanya mengunci ketika ke-4 sudut anchor LJK benar-benar valid terdeteksi.
 */
export function probeLiveFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): AnchorDetectionResult {
  const anchorRes = detectFourAnchors(ctx, width, height);
  if (anchorRes.locked && anchorRes.lockedCount === 4) {
    return {
      ...anchorRes,
      qrDetected: true,
      readyToCapture: true,
    };
  }

  return {
    ...anchorRes,
    qrDetected: false,
    readyToCapture: false,
  };
}

/**
 * Menyelesaikan sistem persamaan linear 8x8 (Eliminasi Gauss) untuk matriks Homografi Perspektif 3x3
 */
function solveHomographyMatrix(
  dstPts: [Point2D, Point2D, Point2D, Point2D],
  srcPts: [Point2D, Point2D, Point2D, Point2D]
): number[] | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const x = dstPts[i].x;
    const y = dstPts[i].y;
    const u = srcPts[i].x;
    const v = srcPts[i].y;

    A.push([x, y, 1, 0, 0, 0, -x * u, -y * u]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -x * v, -y * v]);
    b.push(v);
  }

  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(A[row][col]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = row;
      }
    }
    if (maxVal < 1e-10) return null;

    if (pivotRow !== col) {
      const tmpRow = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmpRow;
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }

    const pivot = A[col][col];
    for (let j = col; j < n; j++) {
      A[col][j] /= pivot;
    }
    b[col] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = A[row][col];
      for (let j = col; j < n; j++) {
        A[row][j] -= factor * A[col][j];
      }
      b[row] -= factor * b[col];
    }
  }

  return b;
}

/**
 * Melakukan pelurusan perspektif 4-titik (True 8-DOF Projective Homography Warp)
 */
export function warpPerspectiveFromAnchors(
  sourceCanvas: HTMLCanvasElement,
  corners: { tl: Point2D; tr: Point2D; bl: Point2D; br: Point2D },
  targetW = 1050,
  targetH = 742
): HTMLCanvasElement {
  const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true })!;
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const srcData = srcCtx.getImageData(0, 0, sw, sh).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true })!;
  const outImg = outCtx.createImageData(targetW, targetH);
  const dstData = outImg.data;

  const halfSize = HALF_ANCHORS.size / 2;
  const idealTL: Point2D = {
    x: ((HALF_ANCHORS.tl.x + halfSize) / HALF_W) * targetW,
    y: ((HALF_ANCHORS.tl.y + halfSize) / HALF_H) * targetH,
  };
  const idealTR: Point2D = {
    x: ((HALF_ANCHORS.tr.x + halfSize) / HALF_W) * targetW,
    y: ((HALF_ANCHORS.tr.y + halfSize) / HALF_H) * targetH,
  };
  const idealBR: Point2D = {
    x: ((HALF_ANCHORS.br.x + halfSize) / HALF_W) * targetW,
    y: ((HALF_ANCHORS.br.y + halfSize) / HALF_H) * targetH,
  };
  const idealBL: Point2D = {
    x: ((HALF_ANCHORS.bl.x + halfSize) / HALF_W) * targetW,
    y: ((HALF_ANCHORS.bl.y + halfSize) / HALF_H) * targetH,
  };

  const H = solveHomographyMatrix(
    [idealTL, idealTR, idealBR, idealBL],
    [corners.tl, corners.tr, corners.br, corners.bl]
  );

  const anchorSpanW = idealTR.x - idealTL.x;
  const anchorSpanH = idealBL.y - idealTL.y;

  for (let y = 0; y < targetH; y++) {
    for (let x = 0; x < targetW; x++) {
      let srcX: number;
      let srcY: number;

      if (H) {
        const denom = H[6] * x + H[7] * y + 1;
        srcX = (H[0] * x + H[1] * y + H[2]) / denom;
        srcY = (H[3] * x + H[4] * y + H[5]) / denom;
      } else {
        const u = (x - idealTL.x) / anchorSpanW;
        const v = (y - idealTL.y) / anchorSpanH;
        srcX =
          (1 - u) * (1 - v) * corners.tl.x +
          u * (1 - v) * corners.tr.x +
          (1 - u) * v * corners.bl.x +
          u * v * corners.br.x;
        srcY =
          (1 - u) * (1 - v) * corners.tl.y +
          u * (1 - v) * corners.tr.y +
          (1 - u) * v * corners.bl.y +
          u * v * corners.br.y;
      }

      const clampedX = Math.min(sw - 1.001, Math.max(0, srcX));
      const clampedY = Math.min(sh - 1.001, Math.max(0, srcY));
      const x0 = Math.floor(clampedX);
      const y0 = Math.floor(clampedY);
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const fx = clampedX - x0;
      const fy = clampedY - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const idx00 = (y0 * sw + x0) * 4;
      const idx10 = (y0 * sw + x1) * 4;
      const idx01 = (y1 * sw + x0) * 4;
      const idx11 = (y1 * sw + x1) * 4;
      const dstIdx = (y * targetW + x) * 4;

      dstData[dstIdx] =
        srcData[idx00] * w00 +
        srcData[idx10] * w10 +
        srcData[idx01] * w01 +
        srcData[idx11] * w11;
      dstData[dstIdx + 1] =
        srcData[idx00 + 1] * w00 +
        srcData[idx10 + 1] * w10 +
        srcData[idx01 + 1] * w01 +
        srcData[idx11 + 1] * w11;
      dstData[dstIdx + 2] =
        srcData[idx00 + 2] * w00 +
        srcData[idx10 + 2] * w10 +
        srcData[idx01 + 2] * w01 +
        srcData[idx11 + 2] * w11;
      dstData[dstIdx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Mengukur tingkat penghitaman bulatan jawaban secara presisi & kebal terhadap huruf cetakan (A, B, C, D, E):
 * 1. Mengukur Kertas Putih Referensi di luar bulatan (1.22..1.62 * radiusPx).
 * 2. Mengukur Zona Cincin Interior Bebas-Huruf (Donut Zone: 0.34..0.64 * radiusPx):
 *    - Pada bulatan KOSONG, huruf cetakan A/B/C/D/E hanya berada di titik tengah (0..0.33 * radiusPx)
 *      dan garis lingkaran berada di 1.0 * radiusPx, sehingga Zona Donut 0.34..0.64 * radiusPx adalah 100% KERTAS PUTIH!
 *    - Pada bulatan yang DIHITAMKAN SISWA (pensil/pulpen), arsiran siswa pasti menutupi Zona Donut ini!
 * 3. Mengukur Median (Persentil ke-50) & Dark Area Ratio di dalam core (0..0.64 * radiusPx), tanpa menggeser titik sampel ke garis tepi.
 */
function measureBubbleFill(
  lum: Uint8Array,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radiusPx: number
): {
  bestX: number;
  bestY: number;
  coreLum: number;
  medianLum: number;
  donutLum: number;
  donutP25Lum: number;
  effLum: number;
  paperLum: number;
  darkRatio: number;
  donutDarkRatio: number;
  fillScore: number;
} {
  const ringInnerR = radiusPx * 1.22;
  const ringOuterR = radiusPx * 1.62;
  const ringInnerR2 = ringInnerR * ringInnerR;
  const ringOuterR2 = ringOuterR * ringOuterR;

  const rx0 = Math.max(0, Math.floor(cx - ringOuterR));
  const ry0 = Math.max(0, Math.floor(cy - ringOuterR));
  const rx1 = Math.min(width - 1, Math.ceil(cx + ringOuterR));
  const ry1 = Math.min(height - 1, Math.ceil(cy + ringOuterR));

  HIST_BINS.fill(0);
  let paperCount = 0;
  for (let py = ry0; py <= ry1; py += 2) {
    const dy = py - cy;
    const rowOff = py * width;
    for (let px = rx0; px <= rx1; px += 2) {
      const dx = px - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 >= ringInnerR2 && d2 <= ringOuterR2) {
        HIST_BINS[lum[rowOff + px]]++;
        paperCount++;
      }
    }
  }

  let paperLum = 225;
  if (paperCount > 0) {
    const targetRank = Math.floor(paperCount * 0.75);
    let acc = 0;
    for (let b = 0; b < 256; b++) {
      acc += HIST_BINS[b];
      if (acc >= targetRank) {
        paperLum = Math.max(75, b);
        break;
      }
    }
  }

  // Interior bulatan:
  // - coreR = 0.67 * radiusPx (aman dari garis lingkaran luar 1.0 * radiusPx)
  // - donutInnerR = 0.42 * radiusPx (aman di luar huruf cetakan 5.3pt A/B/C/D/E di tengah bulatan)
  const coreR = Math.max(2.8, radiusPx * 0.67);
  const coreR2 = coreR * coreR;
  const donutInnerR = Math.max(1.8, radiusPx * 0.42);
  const donutInnerR2 = donutInnerR * donutInnerR;

  const darkPixelThresh = Math.min(paperLum * 0.81, paperLum - 21);

  const bx0 = Math.max(0, Math.floor(cx - coreR));
  const by0 = Math.max(0, Math.floor(cy - coreR));
  const bx1 = Math.min(width - 1, Math.ceil(cx + coreR));
  const by1 = Math.min(height - 1, Math.ceil(cy + coreR));

  HIST_BINS.fill(0);
  let coreCount = 0;
  let coreSum = 0;
  let coreDarkCount = 0;

  let donutCount = 0;
  let donutSum = 0;
  let donutDarkCount = 0;

  const donutBins = new Uint16Array(256);

  for (let py = by0; py <= by1; py++) {
    const dy = py - cy;
    const rowOff = py * width;
    for (let px = bx0; px <= bx1; px++) {
      const dx = px - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 <= coreR2) {
        const v = lum[rowOff + px];
        HIST_BINS[v]++;
        coreCount++;
        coreSum += v;
        const isDark = v < darkPixelThresh;
        if (isDark) {
          coreDarkCount++;
        }
        if (d2 >= donutInnerR2) {
          donutBins[v]++;
          donutCount++;
          donutSum += v;
          if (isDark) {
            donutDarkCount++;
          }
        }
      }
    }
  }

  const coreLum = coreCount > 0 ? coreSum / coreCount : paperLum;
  const donutLum = donutCount > 0 ? donutSum / donutCount : coreLum;
  const darkRatio = coreCount > 0 ? coreDarkCount / coreCount : 0;
  const donutDarkRatio = donutCount > 0 ? donutDarkCount / donutCount : darkRatio;

  let medianLum = coreLum;
  if (coreCount > 0) {
    const medianRank = Math.floor(coreCount * 0.50);
    let acc = 0;
    for (let b = 0; b < 256; b++) {
      acc += HIST_BINS[b];
      if (acc >= medianRank) {
        medianLum = b;
        break;
      }
    }
  }

  let donutP25Lum = donutLum;
  if (donutCount > 0) {
    const p25Rank = Math.max(1, Math.floor(donutCount * 0.25));
    let acc = 0;
    for (let b = 0; b < 256; b++) {
      acc += donutBins[b];
      if (acc >= p25Rank) {
        donutP25Lum = b;
        break;
      }
    }
  }

  const effLum = donutLum * 0.62 + medianLum * 0.26 + coreLum * 0.12;
  const contrastDrop = Math.max(0, (paperLum - effLum) / Math.max(60, paperLum));
  const fillScore = contrastDrop * 0.45 + donutDarkRatio * 0.35 + darkRatio * 0.20;

  return {
    bestX: cx,
    bestY: cy,
    coreLum,
    medianLum,
    donutLum,
    donutP25Lum,
    effLum,
    paperLum,
    darkRatio,
    donutDarkRatio,
    fillScore,
  };
}

/**
 * Mengukur kecocokan garis bingkai kolom cetak (x=[18,61,104,147], lebar 38.5mm, y=46.5..131mm)
 * pada offset kandidat (dx, dy) untuk mengunci grid secara sub-piksel meski LJK kosong atau miring/melengkung.
 */
function measureColumnBorderScore(
  lum: Uint8Array,
  width: number,
  height: number,
  scaleX: number,
  scaleY: number,
  colIdx: number,
  dx: number,
  dy: number
): number {
  const colBoxLeft = [18, 61, 104, 147];
  const bxMm = colBoxLeft[colIdx];
  if (bxMm === undefined) return 0;

  const leftX = Math.round(bxMm * scaleX + dx);
  const rightX = Math.round((bxMm + 38.5) * scaleX + dx);
  const topY = Math.round(46.5 * scaleY + dy);
  const headerY = Math.round(52.3 * scaleY + dy);
  const botY = Math.round(131.0 * scaleY + dy);

  let contrastTotal = 0;
  let validSamples = 0;

  const sampleVertLine = (lx: number) => {
    if (lx < 4 || lx >= width - 4) return;
    for (let m = 0; m < 8; m++) {
      const py = Math.round((55 + m * 9.5) * scaleY + dy);
      if (py < 0 || py >= height) continue;
      const rowOff = py * width;
      const lineV = Math.min(lum[rowOff + lx], lum[rowOff + lx - 1], lum[rowOff + lx + 1]);
      const flankV = (lum[rowOff + lx - 4] + lum[rowOff + lx + 4]) * 0.5;
      const diff = flankV - lineV;
      if (diff > 18) {
        contrastTotal += Math.min(90, diff);
        validSamples++;
      }
    }
  };

  const sampleHorizLine = (ly: number) => {
    if (ly < 4 || ly >= height - 4) return;
    for (let m = 0; m < 8; m++) {
      const px = Math.round((bxMm + 3 + m * 4.5) * scaleX + dx);
      if (px < 0 || px >= width) continue;
      const lineV = Math.min(
        lum[ly * width + px],
        lum[(ly - 1) * width + px],
        lum[(ly + 1) * width + px]
      );
      const flankV = (lum[(ly - 4) * width + px] + lum[(ly + 4) * width + px]) * 0.5;
      const diff = flankV - lineV;
      if (diff > 18) {
        contrastTotal += Math.min(90, diff);
        validSamples++;
      }
    }
  };

  sampleVertLine(leftX);
  sampleVertLine(rightX);
  sampleHorizLine(topY);
  sampleHorizLine(headerY);
  sampleHorizLine(botY);

  return validSamples >= 8 ? contrastTotal / validSamples : 0;
}

/**
 * Kalibrasi global & per-kolom (anti-drift ±6px global, ±3px per-kolom) menggunakan kombinasi
 * garis bingkai kolom LJK + kontras bulatan terarsir sehingga tetap 100% presisi hingga kolom ke-4 (No. 31-40).
 */
function calibrateGridOffsets(
  lum: Uint8Array,
  width: number,
  height: number,
  scaleX: number,
  scaleY: number,
  activeQuestionCount: number
): { global: { dx: number; dy: number }; byCol: Array<{ dx: number; dy: number }> } {
  const candidates = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
  let bestGlobal = { dx: 0, dy: 0 };
  let bestGlobalScore = -1;

  for (const dy of candidates) {
    for (const dx of candidates) {
      // 1. Skor keselarasan garis bingkai ke-4 kolom cetak (selalu ada meski soal kosong)
      let borderSum = 0;
      for (let c = 0; c < 4; c++) {
        borderSum += measureColumnBorderScore(lum, width, height, scaleX, scaleY, c, dx, dy);
      }

      // 2. Skor kontras bulatan terarsir pada seluruh kolom aktif
      let validFilledRows = 0;
      let contrastSum = 0;
      for (let q = 1; q <= activeQuestionCount; q += 2) {
        let minLum = 255;
        let secondMaxLum = 0;
        let maxLum = 0;

        for (let optIdx = 0; optIdx < OPTIONS.length; optIdx++) {
          const pos = getHalfBubblePosition(q, optIdx, 0);
          const cx = Math.round(pos.x * scaleX + dx);
          const cy = Math.round(pos.y * scaleY + dy);
          const r = Math.max(2, Math.round(pos.radius * scaleX * 0.56));

          let s = 0;
          let c = 0;
          for (let py = Math.max(0, cy - r); py <= Math.min(height - 1, cy + r); py += 2) {
            const rowOff = py * width;
            for (let px = Math.max(0, cx - r); px <= Math.min(width - 1, cx + r); px += 2) {
              s += lum[rowOff + px];
              c++;
            }
          }
          const avg = c > 0 ? s / c : 230;
          if (avg < minLum) minLum = avg;
          if (avg > maxLum) {
            secondMaxLum = maxLum;
            maxLum = avg;
          } else if (avg > secondMaxLum) {
            secondMaxLum = avg;
          }
        }

        const spread = secondMaxLum - minLum;
        if (spread >= 22 && minLum < secondMaxLum * 0.85) {
          validFilledRows++;
          contrastSum += spread;
        }
      }

      const penalty = (Math.abs(dx) + Math.abs(dy)) * 2.2;
      const bubbleScore = validFilledRows >= 2 ? contrastSum * 0.6 : 0;
      const score = borderSum * 2.5 + bubbleScore - penalty;
      if (score > bestGlobalScore) {
        bestGlobalScore = score;
        bestGlobal = { dx, dy };
      }
    }
  }

  // Kalibrasi halus independen per-kolom (±2px di sekitar global) untuk mengatasi kertas melengkung / miring ringan
  const localDeltas = [-2, -1, 0, 1, 2];
  const byCol: Array<{ dx: number; dy: number }> = [];
  for (let colIdx = 0; colIdx < 4; colIdx++) {
    let bestColOffset = { ...bestGlobal };
    let bestColScore = -1;
    const qStart = colIdx * 10 + 1;
    const qEnd = Math.min(activeQuestionCount, (colIdx + 1) * 10);

    for (const ddy of localDeltas) {
      for (const ddx of localDeltas) {
        const dx = bestGlobal.dx + ddx;
        const dy = bestGlobal.dy + ddy;
        const borderScore = measureColumnBorderScore(lum, width, height, scaleX, scaleY, colIdx, dx, dy);

        let colBubbleContrast = 0;
        let colFilled = 0;
        for (let q = qStart; q <= qEnd; q++) {
          let minLum = 255;
          let secondMaxLum = 0;
          let maxLum = 0;
          for (let optIdx = 0; optIdx < OPTIONS.length; optIdx++) {
            const pos = getHalfBubblePosition(q, optIdx, 0);
            const cx = Math.round(pos.x * scaleX + dx);
            const cy = Math.round(pos.y * scaleY + dy);
            const r = Math.max(2, Math.round(pos.radius * scaleX * 0.56));
            let s = 0;
            let c = 0;
            for (let py = Math.max(0, cy - r); py <= Math.min(height - 1, cy + r); py += 2) {
              const rowOff = py * width;
              for (let px = Math.max(0, cx - r); px <= Math.min(width - 1, cx + r); px += 2) {
                s += lum[rowOff + px];
                c++;
              }
            }
            const avg = c > 0 ? s / c : 230;
            if (avg < minLum) minLum = avg;
            if (avg > maxLum) {
              secondMaxLum = maxLum;
              maxLum = avg;
            } else if (avg > secondMaxLum) {
              secondMaxLum = avg;
            }
          }
          const spread = secondMaxLum - minLum;
          if (spread >= 24 && minLum < secondMaxLum * 0.85) {
            colFilled++;
            colBubbleContrast += spread;
          }
        }

        const localPenalty = (Math.abs(ddx) + Math.abs(ddy)) * 1.8;
        const score = borderScore * 2.2 + (colFilled >= 1 ? colBubbleContrast * 0.5 : 0) - localPenalty;
        if (score > bestColScore) {
          bestColScore = score;
          bestColOffset = { dx, dy };
        }
      }
    }
    byCol.push(bestColOffset);
  }

  return { global: bestGlobal, byCol };
}

/**
 * Menilai apakah citra warped berada dalam orientasi tegak (bukan terbalik 180°):
 * Mengukur keberadaan kotak QR & Kop di bagian atas vs area polos/bulatan di bagian bawah.
 */
function computeWarpedUprightScore(
  lum: Uint8Array,
  width: number,
  height: number
): number {
  const scaleX = width / HALF_W;
  const scaleY = height / HALF_H;

  const measureDarkFraction = (x0Mm: number, y0Mm: number, x1Mm: number, y1Mm: number): number => {
    const x0 = Math.max(0, Math.floor(x0Mm * scaleX));
    const y0 = Math.max(0, Math.floor(y0Mm * scaleY));
    const x1 = Math.min(width - 1, Math.ceil(x1Mm * scaleX));
    const y1 = Math.min(height - 1, Math.ceil(y1Mm * scaleY));
    let dark = 0;
    let total = 0;
    for (let y = y0; y <= y1; y += 2) {
      const rowOff = y * width;
      for (let x = x0; x <= x1; x += 2) {
        total++;
        if (lum[rowOff + x] < 140) dark++;
      }
    }
    return total > 0 ? dark / total : 0;
  };

  const qrTopRightDark = measureDarkFraction(166.5, 22.5, 187.5, 43.5);
  const qrFlippedBotLeftDark = measureDarkFraction(22.5, 105.0, 43.5, 126.0);
  const kopTopDark = measureDarkFraction(20, 7.5, 130, 16.5);
  const bottomMarginDark = measureDarkFraction(20, 132.0, 130, 141.0);

  return (qrTopRightDark - qrFlippedBotLeftDark) * 100 + (kopTopDark - bottomMarginDark) * 40;
}

/**
 * Mencocokkan identitas siswa dari QR Code terhadap daftar siswa terdaftar secara cerdas & instan:
 * Mendukung pencocokan via ID, Kelas+Presensi, Kelas Fuzzy (misal "Kelas 10" -> "10 ALI BIN ABI THALIB")+Presensi, atau Nama.
 */
export function resolveStudentFromQrPayload(
  qrPayload: QrIdentityPayload,
  students: Student[],
  defaultKelas: string
): Student | undefined {
  const rawPrs = qrPayload.prs ? String(qrPayload.prs).trim().padStart(2, '0') : '';
  const rawKls = qrPayload.kls ? String(qrPayload.kls).trim() : '';
  const rawNm = qrPayload.nm ? String(qrPayload.nm).trim() : '';

  const normKls = rawKls.toLowerCase();
  const normNm = rawNm.toLowerCase();

  // 1. Cari berdasarkan ID siswa eksak
  if (qrPayload.sId) {
    const byId = students.find((s) => s.id === qrPayload.sId);
    if (byId) return byId;
  }

  // 2. Cari berdasarkan Kelas eksak + Nomor Presensi
  if (rawKls && rawPrs) {
    const byExactClassAndPrs = students.find(
      (s) =>
        s.kelas.trim().toLowerCase() === normKls &&
        s.presensi.trim().padStart(2, '0') === rawPrs
    );
    if (byExactClassAndPrs) return byExactClassAndPrs;
  }

  // 3. Cari berdasarkan Nama Siswa (eksak atau prefix jika nama panjang terpotong di QR)
  if (rawNm) {
    const byName = students.find((s) => {
      const sName = s.nama.trim().toLowerCase();
      return sName === normNm || sName.startsWith(normNm) || normNm.startsWith(sName);
    });
    if (byName) return byName;
  }

  // 4. Cari berdasarkan Kelas Fuzzy + Nomor Presensi (atau jika di database hanya ada 1 rombel aktif)
  if (rawPrs) {
    const uniqueClasses = Array.from(new Set(students.map((s) => s.kelas.trim().toLowerCase())));
    const byFuzzyClassAndPrs = students.find((s) => {
      if (s.presensi.trim().padStart(2, '0') !== rawPrs) return false;
      if (uniqueClasses.length === 1) return true;
      const sKls = s.kelas.trim().toLowerCase();
      return (
        (normKls && (sKls.includes(normKls) || normKls.includes(sKls))) ||
        sKls === defaultKelas.trim().toLowerCase()
      );
    });
    if (byFuzzyClassAndPrs) return byFuzzyClassAndPrs;
  }

  // 5. Jika siswa belum ada di master data tetapi QR memuat Nama/Presensi/Kelas lengkap dari lembar LJK
  if (rawNm || rawPrs) {
    const resolvedKls = rawKls || defaultKelas;
    return {
      id:
        qrPayload.sId ||
        `stu_${resolvedKls.replace(/[^a-zA-Z0-9]/g, '_')}_${rawPrs || '01'}`,
      presensi: rawPrs || '01',
      nama: rawNm || `Siswa Presensi ${rawPrs || '01'}`,
      kelas: resolvedKls,
    };
  }

  return undefined;
}

export interface HumanisQuestionEvaluation {
  poin: number;
  maxWeight: number;
  ratio: number;
  status: 'benar' | 'parsial' | 'salah' | 'kosong';
  bCount: number;
  sCount: number;
  isMa: boolean;
}

/**
 * Penilaian Humanis untuk Soal MC (Multiple Choice / PG) & MA (Multiple Answer / PGK):
 * 1. Soal MA (Multiple Answer / PGK):
 *    - Tanpa denda minus (jawaban salah tidak mengurangi poin jawaban benar yang sudah ditemukan siswa).
 *    - Setiap bulatan benar yang dipilih siswa mendapat skor proporsional (bCount / kCount) * bobot.
 *    - Jika siswa memilih bulatan lebih banyak dari jumlah kunci (tetapi tidak menghitamkan semua 5 opsi),
 *      pembagi hanya disesuaikan lembut (+0.5 per opsi berlebih) agar siswa tetap mendapat apresiasi poin atas jawaban benarnya.
 * 2. Soal MC (Multiple Choice / PG):
 *    - Jika terdeteksi 2 bulatan akibat bekas hapusan kurang bersih dan salah satunya adalah jawaban benar,
 *      siswa tetap memperoleh skor parsial humanis (50% bobot soal), tidak langsung dihukum 0.
 */
export function evaluateHumanisQuestion(
  qKey?: QuestionKey,
  rawAnswer?: string | null
): HumanisQuestionEvaluation {
  const safeKey: QuestionKey = qKey || {
    type: 'PG',
    answers: ['A'],
    weight: 2,
  };
  const isMa = safeKey.type === 'PGK' || safeKey.answers.length > 1;
  const parsedWeight = Number(safeKey.weight);
  const maxWeight =
    Number.isFinite(parsedWeight) && parsedWeight > 0 ? parsedWeight : isMa ? 6 : 2;
  const clean = (rawAnswer || '').toUpperCase().trim();

  if (!clean || clean === '-') {
    return {
      poin: 0,
      maxWeight,
      ratio: 0,
      status: 'kosong',
      bCount: 0,
      sCount: 0,
      isMa,
    };
  }

  if (clean === 'DOBEL') {
    return {
      poin: 0,
      maxWeight,
      ratio: 0,
      status: 'salah',
      bCount: 0,
      sCount: 2,
      isMa,
    };
  }

  const chosen = Array.from(
    new Set(
      clean
        .split('')
        .filter((c) => OPTIONS.includes(c as (typeof OPTIONS)[number]))
    )
  );

  if (chosen.length === 0) {
    return {
      poin: 0,
      maxWeight,
      ratio: 0,
      status: 'kosong',
      bCount: 0,
      sCount: 0,
      isMa,
    };
  }

  let bCount = 0;
  let sCount = 0;
  chosen.forEach((c) => {
    if (safeKey.answers.includes(c)) bCount++;
    else sCount++;
  });

  if (!isMa) {
    // Soal MC (Multiple Choice / PG)
    if (chosen.length === 1) {
      if (bCount === 1) {
        return {
          poin: maxWeight,
          maxWeight,
          ratio: 1,
          status: 'benar',
          bCount: 1,
          sCount: 0,
          isMa: false,
        };
      }
      return {
        poin: 0,
        maxWeight,
        ratio: 0,
        status: 'salah',
        bCount: 0,
        sCount: 1,
        isMa: false,
      };
    }

    // Toleransi Humanis MC: jika ada 2 bulatan terbaca (misal bekas hapusan) dan salah satunya benar
    if (bCount >= 1 && chosen.length <= 2) {
      const ratio = 0.5;
      return {
        poin: Number((maxWeight * ratio).toFixed(2)),
        maxWeight,
        ratio,
        status: 'parsial',
        bCount,
        sCount,
        isMa: false,
      };
    }

    return {
      poin: 0,
      maxWeight,
      ratio: 0,
      status: 'salah',
      bCount,
      sCount,
      isMa: false,
    };
  }

  // Soal MA (Multiple Answer / PGK)
  const kCount = Math.max(1, safeKey.answers.length);
  if (bCount === 0 || chosen.length >= OPTIONS.length) {
    return {
      poin: 0,
      maxWeight,
      ratio: 0,
      status: 'salah',
      bCount,
      sCount,
      isMa: true,
    };
  }

  if (bCount === kCount && sCount === 0) {
    return {
      poin: maxWeight,
      maxWeight,
      ratio: 1,
      status: 'benar',
      bCount,
      sCount: 0,
      isMa: true,
    };
  }

  // Skor proporsional humanis tanpa pengurangan minus:
  // Selama jumlah opsi yang dipilih <= jumlah kunci (kCount), siswa mendapat penuh (bCount / kCount).
  // Jika memilih melebihi jumlah kunci, pembagi hanya ditambah 0.5 per opsi berlebih.
  const extraChosen = Math.max(0, chosen.length - kCount);
  const effectiveDenom = kCount + extraChosen * 0.5;
  const ratio = Math.min(1, Math.max(0, bCount / effectiveDenom));
  const poin = Number((ratio * maxWeight).toFixed(2));

  return {
    poin,
    maxWeight,
    ratio,
    status: ratio >= 0.99 ? 'benar' : 'parsial',
    bCount,
    sCount,
    isMa: true,
  };
}

/**
 * Menghitung ulang skor dengan Penilaian Humanis MC & MA ketika guru mengetuk bulatan/nomor jawaban secara manual (Tap-to-Correct).
 */
export function recalculateResultWithManualAnswers(
  prevResult: ScanResult,
  updatedDetailJawaban: Record<string, string>,
  exam: Exam
): ScanResult {
  const activeQuestionCount = Math.min(
    DEFAULT_LJK_CAPACITY,
    Math.max(1, exam.jumlahSoal)
  );
  let benar = 0;
  let salah = 0;
  let kosong = 0;
  let totalPoin = 0;
  let maxPoin = 0;
  let statusRagu = false;

  for (let q = 1; q <= activeQuestionCount; q++) {
    const qKey = exam.kunciJawaban[String(q)];
    if (!qKey) continue;

    const ans = (updatedDetailJawaban[String(q)] || '-').toUpperCase().trim();
    const evalRes = evaluateHumanisQuestion(qKey, ans);
    maxPoin += evalRes.maxWeight;

    if (evalRes.status === 'kosong') {
      kosong++;
      continue;
    }

    totalPoin += evalRes.poin;

    if (evalRes.status === 'benar' || evalRes.status === 'parsial') {
      benar++;
      if (evalRes.status === 'parsial' && !evalRes.isMa) {
        statusRagu = true;
      }
    } else {
      salah++;
      if (ans === 'DOBEL') {
        statusRagu = true;
      }
    }
  }

  const skor = maxPoin > 0 ? Number(((totalPoin / maxPoin) * 100).toFixed(1)) : 0;

  return {
    ...prevResult,
    examId: exam.id,
    mapel: exam.mapel,
    benar,
    salah,
    kosong,
    skor,
    statusRagu,
    detailJawaban: updatedDetailJawaban,
  };
}

/**
 * Memproses frame kamera / foto LJK Setengah A4 (Default 40 Soal) secara cepat (< 80ms):
 * 1. Deteksi 4 Anchor Sudut Otomatis + 8-DOF Projective Homography Warp terlebih dahulu
 * 2. Pembacaan QR Code pada citra Warped (dengan Quiet-Zone Padding + Local Adaptive Integral Thresholding + Fallback Live QR)
 * 3. Deteksi Jawaban Siswa Sensitivitas Tinggi dengan Zero-Allocation Histogram
 */
export function processCameraFrame(
  canvas: HTMLCanvasElement,
  exam: Exam,
  students: Student[],
  sensitivity: OmrSensitivity = 'sangat_peka',
  allExams: Exam[] = [],
  fallbackQrPayload?: QrIdentityPayload | null,
  skipQrDecode = false
): ScanResult {
  const rawCtx = canvas.getContext('2d', { willReadFrequently: true })!;
  const anchorCheck = detectFourAnchors(rawCtx, canvas.width, canvas.height);

  // 1. Mode Cepat (Identitas ditentukan guru): lewati seluruh pembacaan QR agar pemrosesan nilai instan (< 30ms)!
  let highResAnchorQr: QrIdentityPayload | null = skipQrDecode ? null : fallbackQrPayload || null;
  if (
    !skipQrDecode &&
    !highResAnchorQr &&
    anchorCheck.locked &&
    anchorCheck.corners.tl &&
    anchorCheck.corners.tr &&
    anchorCheck.corners.bl &&
    anchorCheck.corners.br
  ) {
    highResAnchorQr = decodeWarpedQrFromAnchors(canvas, {
      tl: anchorCheck.corners.tl,
      tr: anchorCheck.corners.tr,
      bl: anchorCheck.corners.bl,
      br: anchorCheck.corners.br,
    });
  }

  // Hanya jalankan scan unwarped jika tidak skipQrDecode, 4 sudut belum terkunci, dan QR belum terbaca
  const unwarpedQrCandidate: QrIdentityPayload | null = skipQrDecode
    ? null
    : highResAnchorQr || (!anchorCheck.locked ? decodeLjkQrCode(canvas, false) : null);

  // 2. Jika 4 anchor sudut terdeteksi, luruskan perspektif ke 1050x742 agar posisi bulatan 100% presisi
  if (
    anchorCheck.locked &&
    anchorCheck.corners.tl &&
    anchorCheck.corners.tr &&
    anchorCheck.corners.bl &&
    anchorCheck.corners.br
  ) {
    const warped = warpPerspectiveFromAnchors(
      canvas,
      {
        tl: anchorCheck.corners.tl,
        tr: anchorCheck.corners.tr,
        bl: anchorCheck.corners.bl,
        br: anchorCheck.corners.br,
      },
      1050,
      742
    );
    canvas.width = 1050;
    canvas.height = 742;
    rawCtx.drawImage(warped, 0, 0);
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const w = canvas.width;
  const h = canvas.height;

  // 3. Fallback terakhir pada citra warped hanya jika tidak skipQrDecode dan langkah 1 belum menemukan QR
  const qrPayload = skipQrDecode
    ? null
    : highResAnchorQr ||
      unwarpedQrCandidate ||
      (anchorCheck.locked ? decodeLjkQrCode(canvas, true) : null);

  let student: Student | undefined;
  let qrRead = false;
  let detectedMapel: string | undefined;
  let detectedExamId: string | undefined;
  let detectedJumlahSoal: number | undefined;

  if (qrPayload) {
    qrRead = true;
    detectedMapel = qrPayload.mpl ? String(qrPayload.mpl).trim() : undefined;
    detectedExamId = qrPayload.eId ? String(qrPayload.eId).trim() : undefined;
    if (qrPayload.jml && Number(qrPayload.jml) >= 1 && Number(qrPayload.jml) <= 40) {
      detectedJumlahSoal = Number(qrPayload.jml);
    }
    student = resolveStudentFromQrPayload(qrPayload, students, exam.kelas);
  }

  // Cocokkan paket ujian secara otomatis berdasarkan Mapel + Kelas Siswa pada QR LJK agar scan lintas banyak kelas berjalan instan
  let gradingExam: Exam = exam;
  if (allExams.length > 0 && (detectedExamId || detectedMapel || student?.kelas)) {
    const targetMapel = (detectedMapel || exam.mapel || '').trim().toLowerCase();
    const targetKelas = (student?.kelas || qrPayload?.kls || '').trim().toLowerCase();

    const byMapelAndClass =
      targetMapel && targetKelas
        ? allExams.find(
            (e) =>
              e.mapel.trim().toLowerCase() === targetMapel &&
              e.kelas.trim().toLowerCase() === targetKelas
          )
        : undefined;
    const byId = detectedExamId ? allExams.find((e) => e.id === detectedExamId) : undefined;
    const byMapelOnly =
      !byMapelAndClass && !byId && detectedMapel
        ? allExams.find((e) => e.mapel.trim().toLowerCase() === targetMapel)
        : undefined;

    if (byMapelAndClass || byId || byMapelOnly) {
      gradingExam = (byMapelAndClass || byId || byMapelOnly)!;
    }
  }

  const fullImage = ctx.getImageData(0, 0, w, h);
  const lumMap = buildOmrLuminanceMap(fullImage.data, w, h);

  const scaleX = w / HALF_W;
  const scaleY = h / HALF_H;

  const activeQuestionCount = Math.min(
    DEFAULT_LJK_CAPACITY,
    Math.max(1, gradingExam.jumlahSoal)
  );

  const uprightScore = computeWarpedUprightScore(lumMap, w, h);

  // Kalibrasi pergeseran halus grid global + per-kolom (anti-drift hingga kolom ke-4)
  const gridCalibration = calibrateGridOffsets(
    lumMap,
    w,
    h,
    scaleX,
    scaleY,
    activeQuestionCount
  );

  // Gambar penanda hijau pada 4 kotak anchor sudut di previewImage
  if (anchorCheck.locked) {
    const halfSize = HALF_ANCHORS.size;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    [HALF_ANCHORS.tl, HALF_ANCHORS.tr, HALF_ANCHORS.bl, HALF_ANCHORS.br].forEach((pt) => {
      ctx.strokeRect(
        (pt.x - 0.8) * scaleX,
        (pt.y - 0.8) * scaleY,
        (halfSize + 1.6) * scaleX,
        (halfSize + 1.6) * scaleY
      );
    });
  }

  // Ambang verifikasi berbasis selisih terhadap kertas lokal tiap bulatan (kebal bayangan miring & kemiringan cahaya):
  // Mengunci bulatan kosong agar 0% false-positive, namun sangat akurat menangkap arsiran pensil 2B & silang/centang pulpen.
  const minDropRatio =
    sensitivity === 'sangat_peka' ? 0.085 : sensitivity === 'tinggi' ? 0.115 : 0.155;
  const minDropAbs =
    sensitivity === 'sangat_peka' ? 13.5 : sensitivity === 'tinggi' ? 18.0 : 24.0;
  const minDarkRatio =
    sensitivity === 'sangat_peka' ? 0.19 : sensitivity === 'tinggi' ? 0.25 : 0.33;
  const minDonutDarkRatio =
    sensitivity === 'sangat_peka' ? 0.16 : sensitivity === 'tinggi' ? 0.21 : 0.28;
  const minDonutP25Drop =
    sensitivity === 'sangat_peka' ? 26.0 : sensitivity === 'tinggi' ? 32.0 : 40.0;
  const noiseMultiplier =
    sensitivity === 'sangat_peka' ? 2.05 : sensitivity === 'tinggi' ? 2.30 : 2.60;

  let benar = 0;
  let salah = 0;
  let kosong = 0;
  let totalPoin = 0;
  let maxPoin = 0;
  let statusRagu = !anchorCheck.locked;
  const detailJawaban: Record<string, string> = {};

  for (let q = 1; q <= DEFAULT_LJK_CAPACITY; q++) {
    const colIdx = Math.min(3, Math.floor((q - 1) / 10));
    const colOffset = gridCalibration.byCol[colIdx] || gridCalibration.global;

    if (q > activeQuestionCount) {
      const firstPos = getHalfBubblePosition(q, 0, 0);
      const lastPos = getHalfBubblePosition(q, 4, 0);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(
        (firstPos.x - firstPos.radius) * scaleX + colOffset.dx,
        (firstPos.y - firstPos.radius) * scaleY + colOffset.dy,
        (lastPos.x - firstPos.x + firstPos.radius * 2) * scaleX,
        firstPos.radius * 2 * scaleY
      );
      continue;
    }

    const qKey = gradingExam.kunciJawaban[String(q)] || {
      type: 'PG' as const,
      answers: ['A'],
      weight: 2,
    };
    const isMaFallback = qKey.type === 'PGK' || qKey.answers.length > 1;
    const parsedQWeight = Number(qKey.weight);
    maxPoin +=
      Number.isFinite(parsedQWeight) && parsedQWeight > 0
        ? parsedQWeight
        : isMaFallback
        ? 6
        : 2;

    if (!anchorCheck.locked) {
      kosong++;
      detailJawaban[String(q)] = '-';
      continue;
    }

    const rowScores = OPTIONS.map((opt, optIdx) => {
      const pos = getHalfBubblePosition(q, optIdx, 0);
      const expectedCx = pos.x * scaleX + colOffset.dx;
      const expectedCy = pos.y * scaleY + colOffset.dy;
      const r = pos.radius * scaleX;
      const sample = measureBubbleFill(lumMap, w, h, expectedCx, expectedCy, r);
      const localDrop = Math.max(0, sample.paperLum - sample.effLum);
      const localDropRatio = localDrop / Math.max(60, sample.paperLum);
      const localDonutDrop = Math.max(0, sample.paperLum - sample.donutLum);
      const localDonutP25Drop = Math.max(0, sample.paperLum - sample.donutP25Lum);
      const localMedianDrop = Math.max(0, sample.paperLum - sample.medianLum);

      return {
        opt,
        cx: sample.bestX,
        cy: sample.bestY,
        r,
        coreLum: sample.coreLum,
        medianLum: sample.medianLum,
        donutLum: sample.donutLum,
        donutP25Lum: sample.donutP25Lum,
        effLum: sample.effLum,
        paperLum: sample.paperLum,
        darkRatio: sample.darkRatio,
        donutDarkRatio: sample.donutDarkRatio,
        fillScore: sample.fillScore,
        localDrop,
        localDropRatio,
        localDonutDrop,
        localDonutP25Drop,
        localMedianDrop,
        dropAbs: 0,
        dropRatio: 0,
        donutDropAbs: 0,
        donutP25Drop: 0,
        medianDropAbs: 0,
      };
    });

    // Urutkan dari bulatan paling bersih/kosong (localDrop terkecil relatif thd kertas lokalnya sendiri!)
    const sortedByCleanest = [...rowScores].sort((a, b) => a.localDropRatio - b.localDropRatio);
    const isMaQuestion = qKey.type === 'PGK' || qKey.answers.length > 1;

    const emptyBaseDrop = isMaQuestion
      ? (sortedByCleanest[0].localDrop + sortedByCleanest[1].localDrop) / 2
      : (sortedByCleanest[0].localDrop +
          sortedByCleanest[1].localDrop +
          sortedByCleanest[2].localDrop) /
        3;
    const emptyBaseDonutDrop = isMaQuestion
      ? (sortedByCleanest[0].localDonutDrop + sortedByCleanest[1].localDonutDrop) / 2
      : (sortedByCleanest[0].localDonutDrop +
          sortedByCleanest[1].localDonutDrop +
          sortedByCleanest[2].localDonutDrop) /
        3;
    const emptyBaseDonutP25Drop = isMaQuestion
      ? (sortedByCleanest[0].localDonutP25Drop + sortedByCleanest[1].localDonutP25Drop) / 2
      : (sortedByCleanest[0].localDonutP25Drop +
          sortedByCleanest[1].localDonutP25Drop +
          sortedByCleanest[2].localDonutP25Drop) /
        3;
    const emptyBaseMedianDrop = isMaQuestion
      ? (sortedByCleanest[0].localMedianDrop + sortedByCleanest[1].localMedianDrop) / 2
      : (sortedByCleanest[0].localMedianDrop +
          sortedByCleanest[1].localMedianDrop +
          sortedByCleanest[2].localMedianDrop) /
        3;

    const emptyNoise = isMaQuestion
      ? Math.max(3.0, Math.abs(sortedByCleanest[1].localDrop - sortedByCleanest[0].localDrop))
      : Math.max(3.0, Math.abs(sortedByCleanest[2].localDrop - sortedByCleanest[0].localDrop));

    rowScores.forEach((b) => {
      b.dropAbs = Math.max(0, b.localDrop - emptyBaseDrop);
      b.dropRatio = b.dropAbs / Math.max(60, b.paperLum);
      b.donutDropAbs = Math.max(0, b.localDonutDrop - emptyBaseDonutDrop);
      b.donutP25Drop = Math.max(0, b.localDonutP25Drop - emptyBaseDonutP25Drop);
      b.medianDropAbs = Math.max(0, b.localMedianDrop - emptyBaseMedianDrop);
    });

    const rowMinDropRatio = isMaQuestion ? minDropRatio * 0.88 : minDropRatio;
    const rowMinDropAbs = isMaQuestion ? minDropAbs * 0.88 : minDropAbs;
    const rowMinDarkRatio = isMaQuestion ? minDarkRatio * 0.88 : minDarkRatio;
    const rowMinDonutDarkRatio = isMaQuestion ? minDonutDarkRatio * 0.88 : minDonutDarkRatio;

    let filled = rowScores.filter((b) => {
      const beatsNoise =
        b.dropAbs >= emptyNoise * (isMaQuestion ? 1.8 : noiseMultiplier) ||
        (b.darkRatio >= 0.45 && b.donutDarkRatio >= 0.36 && b.dropRatio >= 0.14);

      // Jalur A: Arsiran pensil 2B maupun pulpen penuh
      const isShadedMark =
        b.dropAbs >= rowMinDropAbs &&
        b.dropRatio >= rowMinDropRatio &&
        b.darkRatio >= rowMinDarkRatio &&
        b.donutDarkRatio >= rowMinDonutDarkRatio &&
        b.donutDropAbs >= rowMinDropAbs * 0.72 &&
        (b.medianDropAbs >= rowMinDropAbs * 0.45 ||
          b.donutP25Drop >= minDonutP25Drop ||
          b.darkRatio >= 0.36) &&
        beatsNoise;

      // Jalur B: Goresan silang (X) / centang (✓) pulpen tipis di dalam zona donut bebas-huruf
      const isPenStrokeMark =
        b.donutDarkRatio >= Math.max(0.14, rowMinDonutDarkRatio * 0.90) &&
        b.donutP25Drop >= minDonutP25Drop + 5 &&
        b.donutDropAbs >= Math.max(10.5, rowMinDropAbs * 0.78) &&
        b.dropAbs >= Math.max(10.5, emptyNoise * 1.95);

      return isShadedMark || isPenStrokeMark;
    });

    if (isMaQuestion && filled.length >= 1 && filled.length < qKey.answers.length) {
      const topFilledDrop = Math.max(...filled.map((f) => f.dropAbs));
      const additional = rowScores.filter(
        (b) =>
          !filled.some((f) => f.opt === b.opt) &&
          b.dropAbs >= Math.max(11.5, topFilledDrop * 0.48) &&
          b.darkRatio >= 0.17 &&
          b.donutDarkRatio >= 0.14 &&
          b.donutDropAbs >= 9.5
      );
      if (additional.length > 0 && filled.length + additional.length <= 4) {
        filled = [...filled, ...additional].sort(
          (a, b) => OPTIONS.indexOf(a.opt) - OPTIONS.indexOf(b.opt)
        );
      }
    }

    // Disambiguasi objektif untuk soal MC (Pilihan Ganda tunggal / PG):
    if (!isMaQuestion && filled.length > 1) {
      const ranked = [...filled].sort((a, b) => b.dropAbs - a.dropAbs);
      const top1 = ranked[0];
      const top2 = ranked[1];
      if (
        top1.dropAbs >= top2.dropAbs * 1.42 ||
        top1.dropAbs - top2.dropAbs >= 16.0 ||
        top1.darkRatio >= top2.darkRatio + 0.20
      ) {
        filled = [top1];
      }
    }

    if (filled.length === 0) {
      kosong++;
      detailJawaban[String(q)] = '-';
      rowScores.forEach((b) => {
        if (qKey.answers.includes(b.opt)) {
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 2.2;
          ctx.strokeRect(b.cx - b.r, b.cy - b.r, b.r * 2, b.r * 2);
        }
      });
      continue;
    }

    const chosenOpts = filled.map((f) => f.opt);
    const rawAnsStr =
      !isMaQuestion &&
      filled.length > 1 &&
      !filled.some((f) => qKey.answers.includes(f.opt))
        ? 'DOBEL'
        : chosenOpts.join('');

    detailJawaban[String(q)] = rawAnsStr;
    const evalRes = evaluateHumanisQuestion(qKey, rawAnsStr);
    totalPoin += evalRes.poin;

    if (evalRes.status === 'benar') {
      benar++;
      filled.forEach((f) => {
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(f.cx - f.r, f.cy - f.r, f.r * 2, f.r * 2);
      });
    } else if (evalRes.status === 'parsial') {
      benar++;
      if (!isMaQuestion) {
        statusRagu = true;
      }
      filled.forEach((f) => {
        ctx.strokeStyle = qKey.answers.includes(f.opt) ? '#22c55e' : '#f59e0b';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(f.cx - f.r, f.cy - f.r, f.r * 2, f.r * 2);
      });
    } else {
      salah++;
      if (rawAnsStr === 'DOBEL') {
        statusRagu = true;
      }
      filled.forEach((f) => {
        ctx.strokeStyle = rawAnsStr === 'DOBEL' ? '#eab308' : '#ef4444';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(f.cx - f.r, f.cy - f.r, f.r * 2, f.r * 2);
      });
    }
  }

  const skor = maxPoin > 0 ? Number(((totalPoin / maxPoin) * 100).toFixed(1)) : 0;

  return {
    examId: gradingExam.id,
    studentId: student?.id || `unknown_${Date.now()}`,
    presensi: student?.presensi || '-',
    nama: student?.nama || 'QR Tidak Terbaca',
    kelas: student?.kelas || gradingExam.kelas,
    mapel: detectedMapel || gradingExam.mapel,
    benar,
    salah,
    kosong,
    skor,
    statusRagu: statusRagu || !student,
    detailJawaban,
    previewImage: canvas.toDataURL('image/jpeg', 0.86),
    anchorsDetected: anchorCheck.locked,
    qrRead,
    detectedMapel,
    detectedExamId: gradingExam.id,
    detectedJumlahSoal,
    uprightScore,
  };
}
