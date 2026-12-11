import * as XLSX from 'xlsx';
import { Student, QuestionKey } from './ljkGenerator';
import { ScanResult } from './omrCameraEngine';

function normalizeHeaderKey(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseFlexibleNumber(val: unknown): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : NaN;
  }
  const str = String(val ?? '')
    .trim()
    .replace(/%/g, '')
    .replace(/\s+/g, '')
    .replace(/,/g, '.');
  if (!str) return NaN;
  const num = Number(str);
  return Number.isFinite(num) ? num : NaN;
}

function extractQuestionNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) {
    const rounded = Math.round(val);
    return rounded >= 1 && rounded <= 40 ? rounded : null;
  }
  const str = String(val ?? '').trim();
  if (!str) return null;
  // Abaikan baris ringkasan seperti "Total", "Jumlah", "Keterangan", "Rata-rata"
  if (/^(total|jumlah|skor|nilai|rata|ket|catatan|nb|petunjuk)/i.test(str)) {
    return null;
  }
  // Terima format "1", "01", "1.", "No. 1", "Soal 1", "#1"
  const match = str.match(/^(?:no\.?|nomor|soal|#)?\s*0*(\d{1,2})\s*[.)]?$/i);
  if (!match) return null;
  const n = parseInt(match[1], 10);
  return n >= 1 && n <= 40 ? n : null;
}

function extractValidAnswers(val: unknown): string[] {
  const raw = String(val ?? '')
    .trim()
    .toUpperCase();
  if (!raw) return [];
  // Abaikan kata-kata header atau keterangan panjang yang bukan kunci jawaban
  if (
    /^(KUNCI|JAWABAN|PILIHAN|TIPE|BOBOT|SKOR|TOTAL|JUMLAH|CONTOH|KETERANGAN|KOSONG|BELUM)/.test(
      raw
    )
  ) {
    return [];
  }
  // Hapus pemisah umum (spasi, koma, titik koma, titik, strip, slash, tanda &/+)
  // lalu validasi bahwa isi memang huruf A-E (bukan kalimat acak seperti "Bahasa Indonesia")
  const strippedSeparators = raw.replace(/[\s,.;:/\\\-+&|()[\]]+/g, '');
  if (!strippedSeparators || !/^[A-E]+$/.test(strippedSeparators)) {
    // Fallback untuk format seperti "A (Benar)" atau "A, C" -> cek token awal
    const tokens = raw.split(/[\s,.;:/\\\-+&|]+/).filter(Boolean);
    const letterTokens = tokens.filter((t) => /^[A-E]+$/.test(t));
    if (letterTokens.length === 0 || letterTokens.length !== tokens.length) {
      return [];
    }
    return Array.from(new Set(letterTokens.join('').split(''))).sort();
  }
  return Array.from(new Set(strippedSeparators.split(''))).sort();
}

// 1. Import Daftar Siswa (Kolom Excel: Presensi, Nama, Kelas)
export async function parseStudentsExcel(file: File): Promise<Omit<Student, 'id'>[]> {
  const data = await file.arrayBuffer();
  const wb = XLSX.read(data, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return rows
    .filter((row) => {
      const nama = String(row.Nama || row.NAMA || row['Nama Siswa'] || row['NAMA SISWA'] || '').trim();
      return Boolean(nama);
    })
    .map((row, idx) => ({
      presensi: String(
        row.Presensi || row.PRESENSI || row['No. Presensi'] || row.No || row.NO || idx + 1
      )
        .trim()
        .padStart(2, '0')
        .slice(0, 20),
      nama: String(row.Nama || row.NAMA || row['Nama Siswa'] || row['NAMA SISWA'] || 'Tanpa Nama')
        .trim()
        .slice(0, 120),
      kelas: String(row.Kelas || row.KELAS || row['Kelas / Rombel'] || row.Rombel || 'XI-A')
        .trim()
        .slice(0, 50),
    }));
}

// 2. Upload Kunci Jawaban dari Excel / CSV (Tahan terhadap judul di atas tabel, variasi nama kolom, baris kosong, desimal koma, dan urutan kolom bebas)
export async function parseAnswerKeyExcel(
  file: File,
  defaultWeightPG = 2,
  defaultWeightPGK = 6
): Promise<{
  kunciMap: Record<string, QuestionKey>;
  jumlahSoal: number;
  detectedMapel?: string;
  detectedKelas?: string;
  detectedNamaUjian?: string;
}> {
  const data = await file.arrayBuffer();
  const wb = XLSX.read(data, { type: 'array' });

  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('File Excel kosong atau tidak memiliki sheet data.');
  }

  // Pilih sheet yang benar (lewati sheet "Panduan" / "Petunjuk" jika ada)
  const candidateSheetNames = [
    ...wb.SheetNames.filter((n) => !/panduan|petunjuk|guide|info/i.test(n)),
    ...wb.SheetNames.filter((n) => /panduan|petunjuk|guide|info/i.test(n)),
  ];

  const HEADER_ALIASES = {
    no: new Set(['no', 'nomor', 'nosoal', 'nomorsoal', 'soal', 'number', 'num']),
    kunci: new Set([
      'kunci',
      'kuncijawaban',
      'jawaban',
      'jawabanbenar',
      'kuncisoal',
      'answer',
      'key',
      'answerkey',
    ]),
    tipe: new Set([
      'tipe',
      'tipesoal',
      'jenis',
      'jenissoal',
      'type',
      'bentuk',
      'bentuksoal',
      'pgpgk',
      'mcma',
    ]),
    bobot: new Set(['bobot', 'bobotsoal', 'bobotpersen', 'skor', 'poin', 'nilai', 'weight']),
    mapel: new Set([
      'matapelajaran',
      'mapel',
      'pelajaran',
      'subject',
      'namamapel',
      'bidangstudi',
    ]),
    kelas: new Set(['kelas', 'kelasrombel', 'rombel', 'class', 'tingkat']),
    ujian: new Set(['namaujian', 'paketujian', 'ujian', 'jenisujian', 'exam', 'judulujian']),
  };

  let bestResult: {
    kunciMap: Record<string, QuestionKey>;
    jumlahSoal: number;
    detectedMapel?: string;
    detectedKelas?: string;
    detectedNamaUjian?: string;
  } | null = null;

  for (const sheetName of candidateSheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    if (!matrix || matrix.length === 0) continue;

    let detectedMapel: string | undefined;
    let detectedKelas: string | undefined;
    let detectedNamaUjian: string | undefined;

    // 1. Cari baris header di 15 baris pertama
    let headerRowIndex = -1;
    let colNo = -1;
    let colKunci = -1;
    let colTipe = -1;
    let colBobot = -1;
    let colMapel = -1;
    let colKelas = -1;
    let colUjian = -1;

    const scanLimit = Math.min(matrix.length, 15);
    for (let r = 0; r < scanLimit; r++) {
      const row = matrix[r] || [];
      let tmpNo = -1;
      let tmpKunci = -1;
      let tmpTipe = -1;
      let tmpBobot = -1;
      let tmpMapel = -1;
      let tmpKelas = -1;
      let tmpUjian = -1;

      row.forEach((cell, cIdx) => {
        const norm = normalizeHeaderKey(cell);
        if (!norm) return;
        if (tmpNo < 0 && HEADER_ALIASES.no.has(norm)) tmpNo = cIdx;
        else if (tmpKunci < 0 && HEADER_ALIASES.kunci.has(norm)) tmpKunci = cIdx;
        else if (tmpTipe < 0 && HEADER_ALIASES.tipe.has(norm)) tmpTipe = cIdx;
        else if (tmpBobot < 0 && HEADER_ALIASES.bobot.has(norm)) tmpBobot = cIdx;
        else if (tmpMapel < 0 && HEADER_ALIASES.mapel.has(norm)) tmpMapel = cIdx;
        else if (tmpKelas < 0 && HEADER_ALIASES.kelas.has(norm)) tmpKelas = cIdx;
        else if (tmpUjian < 0 && HEADER_ALIASES.ujian.has(norm)) tmpUjian = cIdx;
      });

      // Header dianggap valid jika minimal menemukan kolom Kunci, atau (kolom No + kolom Tipe/Bobot)
      if (tmpKunci >= 0 || (tmpNo >= 0 && (tmpTipe >= 0 || tmpBobot >= 0))) {
        headerRowIndex = r;
        colNo = tmpNo;
        colKunci = tmpKunci;
        colTipe = tmpTipe;
        colBobot = tmpBobot;
        colMapel = tmpMapel;
        colKelas = tmpKelas;
        colUjian = tmpUjian;
        break;
      }

      // Cek metadata di baris atas tabel (misal: ["Mata Pelajaran", "Fisika"] atau "Mata Pelajaran: Fisika")
      for (let c = 0; c < row.length; c++) {
        const cellStr = String(row[c] ?? '').trim();
        if (!cellStr) continue;
        const colonMatch = cellStr.match(/^(mata pelajaran|mapel|kelas|rombel|nama ujian|ujian)\s*[:=]\s*(.+)$/i);
        if (colonMatch) {
          const k = normalizeHeaderKey(colonMatch[1]);
          const v = colonMatch[2].trim();
          if (v) {
            if (!detectedMapel && HEADER_ALIASES.mapel.has(k)) detectedMapel = v;
            if (!detectedKelas && HEADER_ALIASES.kelas.has(k)) detectedKelas = v;
            if (!detectedNamaUjian && HEADER_ALIASES.ujian.has(k)) detectedNamaUjian = v;
          }
          continue;
        }
        const normCell = normalizeHeaderKey(cellStr);
        const nextVal = String(row[c + 1] ?? '').trim().replace(/^[:=]\s*/, '');
        if (nextVal) {
          if (!detectedMapel && HEADER_ALIASES.mapel.has(normCell)) detectedMapel = nextVal;
          if (!detectedKelas && HEADER_ALIASES.kelas.has(normCell)) detectedKelas = nextVal;
          if (!detectedNamaUjian && HEADER_ALIASES.ujian.has(normCell)) detectedNamaUjian = nextVal;
        }
      }
    }

    // Jika header tidak ditemukan, cek mode tabel polos tanpa header (Kolom 0 = Nomor 1..40, Kolom 1 = Kunci A-E)
    const startRow = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;
    if (headerRowIndex < 0) {
      colNo = 0;
      colKunci = 1;
    } else if (colKunci < 0) {
      // Header punya kolom No tetapi kolom Kunci bernama unik -> pilih kolom pertama setelah No/Tipe yang berisi huruf A-E
      for (let c = 0; c < (matrix[headerRowIndex]?.length || 0); c++) {
        if (c === colNo || c === colTipe || c === colBobot || c === colMapel || c === colKelas || c === colUjian) {
          continue;
        }
        const sampleValid = matrix
          .slice(startRow, startRow + 5)
          .some((r) => extractValidAnswers(r[c]).length > 0);
        if (sampleValid) {
          colKunci = c;
          break;
        }
      }
    }

    if (colKunci < 0) continue;

    interface ParsedKeyRow {
      qNo: number;
      key: QuestionKey;
      hasCustomWeight: boolean;
    }

    const parsedRows: ParsedKeyRow[] = [];
    let autoSeqNo = 1;

    for (let r = startRow; r < matrix.length; r++) {
      const row = matrix[r] || [];
      if (row.every((c) => String(c ?? '').trim() === '')) continue;

      // Baca metadata dari kolom tabel (biasanya terisi di baris soal pertama)
      if (!detectedMapel && colMapel >= 0) {
        const v = String(row[colMapel] ?? '').trim();
        if (v) detectedMapel = v;
      }
      if (!detectedKelas && colKelas >= 0) {
        const v = String(row[colKelas] ?? '').trim();
        if (v) detectedKelas = v;
      }
      if (!detectedNamaUjian && colUjian >= 0) {
        const v = String(row[colUjian] ?? '').trim();
        if (v) detectedNamaUjian = v;
      }

      const answers = extractValidAnswers(row[colKunci]);
      // Lewati baris kosong / baris keterangan / baris total yang tidak punya kunci A-E valid
      if (answers.length === 0) continue;

      let qNo: number | null = null;
      if (colNo >= 0) {
        const rawNoCell = row[colNo];
        if (String(rawNoCell ?? '').trim() !== '') {
          qNo = extractQuestionNumber(rawNoCell);
          if (qNo === null) {
            // Baris ringkasan seperti "Total" di kolom No
            continue;
          }
        }
      }
      if (qNo === null) {
        qNo = autoSeqNo;
      }
      autoSeqNo = Math.max(autoSeqNo + 1, qNo + 1);
      if (qNo < 1 || qNo > 40) continue;

      const rawType =
        colTipe >= 0
          ? String(row[colTipe] ?? '')
              .trim()
              .toUpperCase()
          : '';
      const isPgk =
        answers.length > 1 ||
        rawType === 'MA' ||
        rawType === 'PGK' ||
        rawType.includes('KOMPLEK') ||
        rawType.includes('MULTIPLE') ||
        rawType.includes('GANDA');

      const parsedWeight = colBobot >= 0 ? parseFlexibleNumber(row[colBobot]) : NaN;
      const hasCustomWeight = Number.isFinite(parsedWeight) && parsedWeight > 0;

      parsedRows.push({
        qNo,
        hasCustomWeight,
        key: {
          type: isPgk ? 'PGK' : 'PG',
          answers,
          weight: hasCustomWeight ? parsedWeight : isPgk ? defaultWeightPGK : defaultWeightPG,
        },
      });
    }

    if (parsedRows.length === 0) continue;

    // Urutkan berdasarkan nomor soal & hapus duplikat nomor (ambil entri terakhir jika ada duplikat)
    const dedupMap = new Map<number, ParsedKeyRow>();
    for (const item of parsedRows) {
      dedupMap.set(item.qNo, item);
    }
    const sortedEntries = Array.from(dedupMap.values())
      .sort((a, b) => a.qNo - b.qNo)
      .slice(0, 40);

    // Susun kunciMap berurutan 1..N agar selalu selaras dengan jumlahSoal & tidak ada lubang nomor
    const kunciMap: Record<string, QuestionKey> = {};
    let hasAnyCustomWeight = false;
    sortedEntries.forEach((entry, idx) => {
      const normalizedNo = String(idx + 1);
      kunciMap[normalizedNo] = { ...entry.key };
      if (entry.hasCustomWeight) hasAnyCustomWeight = true;
    });

    const keysList = Object.values(kunciMap);
    const totalQ = keysList.length;
    const pgkCount = keysList.filter((k) => k.type === 'PGK').length;
    const currentMax = keysList.reduce((acc, k) => acc + (k.weight || 0), 0);

    // Jika di Excel tidak ada bobot khusus atau total bobot belum pas 100, sesuaikan otomatis agar Pas 100
    if (totalQ > 0 && (!hasAnyCustomWeight || Math.abs(currentMax - 100) > 0.5)) {
      if (!hasAnyCustomWeight) {
        const bestPreset = analyzeWeightCombinationsFor100(totalQ, pgkCount)[0];
        if (bestPreset) {
          Object.keys(kunciMap).forEach((no) => {
            const item = kunciMap[no];
            item.weight =
              item.type === 'PGK' ? bestPreset.bobotPGK : bestPreset.bobotMC;
          });
        }
      }
    }

    bestResult = {
      kunciMap,
      jumlahSoal: totalQ,
      detectedMapel,
      detectedKelas,
      detectedNamaUjian,
    };
    break;
  }

  if (!bestResult || bestResult.jumlahSoal === 0) {
    throw new Error(
      'Data kunci jawaban tidak ditemukan di file Excel. Pastikan terdapat kolom "No" dan "Kunci" berisi huruf A–E (contoh: A, B, AC, BDE).'
    );
  }

  return bestResult;
}

// 3. Download Rekap Nilai ke Excel (.xlsx) dikelompokkan per Mata Pelajaran & Kelas lengkap dengan rincian per butir soal
export function exportResultsToExcel(
  examName: string,
  results: ScanResult[],
  jumlahSoal?: number
) {
  const totalQ = jumlahSoal || 25;
  const sorted = [...results].sort((a, b) => {
    const mplA = (a.mapel || examName || '').toLowerCase();
    const mplB = (b.mapel || examName || '').toLowerCase();
    const mplCmp = mplA.localeCompare(mplB);
    if (mplCmp !== 0) return mplCmp;
    const klsCmp = a.kelas.localeCompare(b.kelas);
    if (klsCmp !== 0) return klsCmp;
    return a.presensi.padStart(2, '0').localeCompare(b.presensi.padStart(2, '0'));
  });

  const buildSheetRows = (list: ScanResult[]) =>
    list.map((r, idx) => {
      const base: Record<string, string | number> = {
        No: idx + 1,
        'No. Presensi': r.presensi.padStart(2, '0'),
        'Nama Siswa': r.nama,
        'Mata Pelajaran': r.mapel || examName,
        Kelas: r.kelas,
        Benar: r.benar,
        Salah: r.salah,
        Kosong: r.kosong,
        'Nilai Akhir': r.skor,
        Keterangan: r.skor >= 75 ? 'Tuntas' : 'Perlu Remedial',
      };
      for (let q = 1; q <= totalQ; q++) {
        base[`Soal ${q}`] = r.detailJawaban?.[String(q)] || '-';
      }
      return base;
    });

  // Kelompokkan berdasarkan Mata Pelajaran & Kelas
  const groupsMap = new Map<string, { mapel: string; kelas: string; rows: ScanResult[] }>();
  sorted.forEach((r) => {
    const mpl = (r.mapel || examName || 'Mapel').trim();
    const kls = (r.kelas || 'Kelas').trim();
    const key = `${mpl.toLowerCase()}::${kls.toLowerCase()}`;
    const existing = groupsMap.get(key);
    if (existing) {
      existing.rows.push(r);
    } else {
      groupsMap.set(key, { mapel: mpl, kelas: kls, rows: [r] });
    }
  });

  const wb = XLSX.utils.book_new();
  const usedSheetNames = new Set<string>();

  groupsMap.forEach((grp) => {
    const rawName = `${grp.mapel}_${grp.kelas}`
      .replace(/[\\/?*[\]:]/g, ' ')
      .trim()
      .slice(0, 28);
    let sheetName = rawName || 'Daftar Nilai';
    let counter = 2;
    while (usedSheetNames.has(sheetName.toLowerCase())) {
      sheetName = `${rawName.slice(0, 25)}_${counter}`;
      counter++;
    }
    usedSheetNames.add(sheetName.toLowerCase());

    const ws = XLSX.utils.json_to_sheet(buildSheetRows(grp.rows));
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  if (wb.SheetNames.length === 0) {
    const ws = XLSX.utils.json_to_sheet([]);
    XLSX.utils.book_append_sheet(wb, ws, 'Daftar Nilai LJK');
  }

  const cleanFileName = examName
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  XLSX.writeFile(wb, `Daftar_Nilai_LJK_${cleanFileName || 'Rekap'}.xlsx`);
}

// 4. Download Template Excel Daftar Siswa (.xlsx)
export function downloadStudentTemplateExcel() {
  const sampleRows = [
    { Presensi: '01', Nama: 'Aditya Pratama', Kelas: 'XI-A' },
    { Presensi: '02', Nama: 'Bunga Citra Lestari', Kelas: 'XI-A' },
    { Presensi: '03', Nama: 'Cahyo Nugroho', Kelas: 'XI-A' },
    { Presensi: '04', Nama: 'Dinda Kirana Putri', Kelas: 'XI-A' },
    { Presensi: '05', Nama: 'Eko Prasetyo', Kelas: 'XI-B' },
    { Presensi: '06', Nama: 'Farhan Maulana', Kelas: 'XI-B' },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [{ wch: 12 }, { wch: 28 }, { wch: 16 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Siswa');
  XLSX.writeFile(wb, 'Template_Daftar_Siswa.xlsx');
}

export interface WeightPreset100 {
  id: string;
  label: string;
  badge: string;
  persenMC: number;
  persenPGK: number;
  bobotMC: number;
  bobotPGK: number;
  subtotalMC: number;
  subtotalPGK: number;
  totalPoin: number;
  description: string;
}

/**
 * Menganalisis rekomendasi Persentase Bobot PG Biasa (MC) & PG Kompleks (PGK/MA)
 * agar (% PG Biasa + % PG Kompleks = 100%) dan menampilkan bobot % (poin) per butir soal.
 * Contoh: 40 Soal (35 PG Biasa + 5 PG Kompleks) -> 70% PG Biasa (@2%/soal) + 30% PG Kompleks (@6%/soal) = 100%.
 */
export function analyzeWeightCombinationsFor100(
  totalSoal: number,
  pgkCount: number
): WeightPreset100[] {
  const N = Math.min(40, Math.max(1, Math.round(Number(totalSoal) || 1)));
  const M = Math.min(N, Math.max(0, Math.round(Number(pgkCount) || 0)));
  const P = N - M;

  if (M === 0) {
    const wMC = Number((100 / N).toFixed(4));
    const wMCDisplay = Number(wMC.toFixed(2));
    return [
      {
        id: 'all_mc_100',
        label: 'PG Biasa 100% : PG Kompleks 0%',
        badge: 'Semua PG Biasa (100%)',
        persenMC: 100,
        persenPGK: 0,
        bobotMC: wMC,
        bobotPGK: 0,
        subtotalMC: 100,
        subtotalPGK: 0,
        totalPoin: 100,
        description: `${N} PG Biasa (@ ${wMCDisplay}% per soal) = 100%`,
      },
    ];
  }

  if (P === 0) {
    const wPGK = Number((100 / M).toFixed(4));
    const wPGKDisplay = Number(wPGK.toFixed(2));
    return [
      {
        id: 'all_pgk_100',
        label: 'PG Biasa 0% : PG Kompleks 100%',
        badge: 'Semua PG Kompleks (100%)',
        persenMC: 0,
        persenPGK: 100,
        bobotMC: 0,
        bobotPGK: wPGK,
        subtotalMC: 0,
        subtotalPGK: 100,
        totalPoin: 100,
        description: `${M} PG Kompleks (@ ${wPGKDisplay}% per soal) = 100%`,
      },
    ];
  }

  interface ScoredCandidate {
    preset: WeightPreset100;
    score: number;
  }

  const candidates: ScoredCandidate[] = [];
  const seenPctKeys = new Set<string>();

  for (let pctMC = 30; pctMC <= 90; pctMC += 1) {
    const pctPGK = 100 - pctMC;
    const rawWMC = pctMC / P;
    const rawWPGK = pctPGK / M;

    if (rawWPGK < rawWMC || rawWPGK > rawWMC * 6.5) continue;

    const mcIsInt = Math.abs(rawWMC - Math.round(rawWMC)) < 1e-5;
    const pgkIsInt = Math.abs(rawWPGK - Math.round(rawWPGK)) < 1e-5;
    const mcIsHalf = Math.abs(rawWMC * 2 - Math.round(rawWMC * 2)) < 1e-5;
    const pgkIsHalf = Math.abs(rawWPGK * 2 - Math.round(rawWPGK * 2)) < 1e-5;
    const mcIsCleanDec = Math.abs(rawWMC * 10 - Math.round(rawWMC * 10)) < 1e-5;
    const pgkIsCleanDec = Math.abs(rawWPGK * 10 - Math.round(rawWPGK * 10)) < 1e-5;
    const isMultipleOf5Pct = pctMC % 5 === 0;

    if (!isMultipleOf5Pct && !(mcIsInt && pgkIsInt)) continue;

    let score = 0;
    if (mcIsInt && pgkIsInt) score += 1200;
    else if (mcIsHalf && pgkIsHalf) score += 850;
    else if ((mcIsInt || mcIsHalf) && (pgkIsInt || pgkIsHalf)) score += 700;
    else if (mcIsCleanDec && pgkIsCleanDec) score += 500;
    else if (pgkIsInt || mcIsInt) score += 300;

    if (pctMC % 10 === 0) score += 120;
    else if (pctMC % 5 === 0) score += 80;

    const ratio = rawWPGK / rawWMC;
    score += Math.max(0, 150 - Math.abs(ratio - 2.5) * 35);

    if (pctMC >= 60 && pctMC <= 80) score += 100;

    const wMC = Number(rawWMC.toFixed(4));
    const wPGK = Number(rawWPGK.toFixed(4));
    const wMCDisp = Number(rawWMC.toFixed(2));
    const wPGKDisp = Number(rawWPGK.toFixed(2));

    const badge =
      mcIsInt && pgkIsInt
        ? `★ Paling Pas & Bulat`
        : mcIsHalf && pgkIsHalf
        ? `★ Angka Mudah (.5)`
        : `Porsi ${pctMC}% : ${pctPGK}%`;

    const key = `${pctMC}_${pctPGK}`;
    seenPctKeys.add(key);

    candidates.push({
      score,
      preset: {
        id: key,
        label: `PG Biasa ${pctMC}% : PG Kompleks ${pctPGK}%`,
        badge,
        persenMC: pctMC,
        persenPGK: pctPGK,
        bobotMC: wMC,
        bobotPGK: wPGK,
        subtotalMC: pctMC,
        subtotalPGK: pctPGK,
        totalPoin: 100,
        description: `${P} PG Biasa (@ ${wMCDisp}%/soal) + ${M} PG Kompleks (@ ${wPGKDisp}%/soal) = 100%`,
      },
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  const results = candidates.slice(0, 4).map((c) => c.preset);

  const standardSplits = [
    { pctMC: 70, pctPGK: 30 },
    { pctMC: 75, pctPGK: 25 },
    { pctMC: 80, pctPGK: 20 },
    { pctMC: 60, pctPGK: 40 },
  ];

  for (const sp of standardSplits) {
    if (results.length >= 4) break;
    const key = `${sp.pctMC}_${sp.pctPGK}`;
    if (seenPctKeys.has(key)) continue;
    seenPctKeys.add(key);

    const wMC = Number((sp.pctMC / P).toFixed(4));
    const wPGK = Number((sp.pctPGK / M).toFixed(4));
    const wMCDisp = Number(wMC.toFixed(2));
    const wPGKDisp = Number(wPGK.toFixed(2));

    results.push({
      id: key,
      label: `PG Biasa ${sp.pctMC}% : PG Kompleks ${sp.pctPGK}%`,
      badge: `Porsi ${sp.pctMC}% : ${sp.pctPGK}%`,
      persenMC: sp.pctMC,
      persenPGK: sp.pctPGK,
      bobotMC: wMC,
      bobotPGK: wPGK,
      subtotalMC: sp.pctMC,
      subtotalPGK: sp.pctPGK,
      totalPoin: 100,
      description: `${P} PG Biasa (@ ${wMCDisp}%/soal) + ${M} PG Kompleks (@ ${wPGKDisp}%/soal) = 100%`,
    });
  }

  return results;
}

// 5. Download Template Excel Kunci Jawaban LJK Otomatis MC (PG) & MA (PGK) (.xlsx) — Total Bobot Pas 100 (20 MC × 3 + 5 MA × 8 = 100)
export function downloadAnswerKeyTemplateExcel() {
  const sampleRows = [
    { No: 1, Tipe: 'MC', Kunci: 'A', Bobot: 3, 'Mata Pelajaran': 'Matematika', Kelas: 'Kelas 10', 'Nama Ujian': 'PAS Semester Ganjil' },
    { No: 2, Tipe: 'MC', Kunci: 'C', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 3, Tipe: 'MC', Kunci: 'B', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 4, Tipe: 'MC', Kunci: 'D', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 5, Tipe: 'MC', Kunci: 'E', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 6, Tipe: 'MC', Kunci: 'A', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 7, Tipe: 'MC', Kunci: 'B', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 8, Tipe: 'MC', Kunci: 'C', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 9, Tipe: 'MC', Kunci: 'D', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 10, Tipe: 'MC', Kunci: 'E', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 11, Tipe: 'MC', Kunci: 'A', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 12, Tipe: 'MC', Kunci: 'B', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 13, Tipe: 'MC', Kunci: 'C', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 14, Tipe: 'MC', Kunci: 'D', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 15, Tipe: 'MC', Kunci: 'E', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 16, Tipe: 'MC', Kunci: 'A', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 17, Tipe: 'MC', Kunci: 'B', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 18, Tipe: 'MC', Kunci: 'C', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 19, Tipe: 'MC', Kunci: 'D', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 20, Tipe: 'MC', Kunci: 'E', Bobot: 3, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 21, Tipe: 'MA', Kunci: 'AC', Bobot: 8, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 22, Tipe: 'MA', Kunci: 'BDE', Bobot: 8, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 23, Tipe: 'MA', Kunci: 'ABD', Bobot: 8, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 24, Tipe: 'MA', Kunci: 'CE', Bobot: 8, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
    { No: 25, Tipe: 'MA', Kunci: 'ACE', Bobot: 8, 'Mata Pelajaran': '', Kelas: '', 'Nama Ujian': '' },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 8 },
    { wch: 10 },
    { wch: 9 },
    { wch: 24 },
    { wch: 18 },
    { wch: 24 },
  ];

  const guideRows = [
    { Kolom: 'No', Keterangan: 'Nomor urut soal (1 sampai maksimal 40). Boleh hapus baris di bawah jika soal lebih sedikit, atau tambah hingga 40.' },
    { Kolom: 'Tipe', Keterangan: 'Isi "MC" / "PG" untuk Pilihan Ganda Biasa, atau "MA" / "PGK" untuk Pilihan Ganda Kompleks.' },
    { Kolom: 'Kunci', Keterangan: 'Isi huruf A–E. Untuk PG Biasa isi 1 huruf (misal: A). Untuk PG Kompleks isi lebih dari 1 huruf (misal: AC atau A, C atau BDE).' },
    { Kolom: 'Bobot', Keterangan: 'Opsional. Boleh dikosongkan agar sistem otomatis mengatur persentase bobot pas 100%, atau isi angka (koma/titik didukung, misal 2,5).' },
    { Kolom: 'Mata Pelajaran', Keterangan: 'Cukup diisi di baris No 1. Jika diunggah langsung ke paket ujian tertentu, otomatis memperbarui paket ujian tersebut.' },
    { Kolom: 'Kelas', Keterangan: 'Cukup diisi di baris No 1. Boleh lebih dari 1 kelas dipisahkan koma (misal: Kelas 10A, Kelas 10B).' },
    { Kolom: 'Nama Ujian', Keterangan: 'Cukup diisi di baris No 1 (misal: PAS Semester Ganjil).' },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 18 }, { wch: 92 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Kunci Jawaban LJK');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Pengisian');
  XLSX.writeFile(wb, 'Template_Kunci_Jawaban_LJK.xlsx');
}
