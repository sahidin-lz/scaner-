import * as XLSX from 'xlsx';
import { Student, QuestionKey } from './ljkGenerator';
import { ScanResult } from './omrCameraEngine';

// 1. Import Daftar Siswa (Kolom Excel: Presensi, Nama, Kelas)
export async function parseStudentsExcel(file: File): Promise<Omit<Student, 'id'>[]> {
  const data = await file.arrayBuffer();
  const wb = XLSX.read(data);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return rows.map((row, idx) => ({
    presensi: String(row.Presensi || row.PRESENSI || row.No || row.NO || idx + 1)
      .trim()
      .padStart(2, '0')
      .slice(0, 20),
    nama: String(row.Nama || row.NAMA || 'Tanpa Nama')
      .trim()
      .slice(0, 120),
    kelas: String(row.Kelas || row.KELAS || 'XI-A')
      .trim()
      .slice(0, 50),
  }));
}

// 2. Upload Kunci Jawaban dari Excel (Otomatis deteksi Mapel, Kelas, Nama Ujian, No, Kunci, Bobot)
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
  const wb = XLSX.read(data);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  let detectedMapel: string | undefined;
  let detectedKelas: string | undefined;
  let detectedNamaUjian: string | undefined;

  const kunciMap: Record<string, QuestionKey> = {};
  rows.slice(0, 40).forEach((row, idx) => {
    if (!detectedMapel) {
      const rawMapel =
        row['Mata Pelajaran'] ||
        row['MATA PELAJARAN'] ||
        row.Mapel ||
        row.MAPEL ||
        row.Pelajaran ||
        row.PELAJARAN;
      if (rawMapel && String(rawMapel).trim()) {
        detectedMapel = String(rawMapel).trim();
      }
    }
    if (!detectedKelas) {
      const rawKelas = row.Kelas || row.KELAS || row['Kelas / Rombel'] || row.Rombel || row.ROMBEL;
      if (rawKelas && String(rawKelas).trim()) {
        detectedKelas = String(rawKelas).trim();
      }
    }
    if (!detectedNamaUjian) {
      const rawUjian =
        row['Nama Ujian'] ||
        row['NAMA UJIAN'] ||
        row['Paket Ujian'] ||
        row['PAKET UJIAN'] ||
        row.Ujian ||
        row.UJIAN;
      if (rawUjian && String(rawUjian).trim()) {
        detectedNamaUjian = String(rawUjian).trim();
      }
    }

    const no = String(
      row.No || row.NO || row.Nomor || row.NOMOR || row['No Soal'] || row['No. Soal'] || idx + 1
    ).trim();
    const raw = String(
      row.Kunci ||
        row.KUNCI ||
        row['Kunci Jawaban'] ||
        row['KUNCI JAWABAN'] ||
        row.Jawaban ||
        row.JAWABAN ||
        'A'
    )
      .toUpperCase()
      .replace(/[^A-E]/g, '');
    const answers = Array.from(new Set(raw.split('')));
    const rawType = String(
      row.Tipe || row.TIPE || row.Jenis || row.JENIS || row['Tipe Soal'] || ''
    )
      .trim()
      .toUpperCase();
    const isPgk =
      answers.length > 1 ||
      rawType === 'MA' ||
      rawType === 'PGK' ||
      rawType.includes('KOMPLEKS') ||
      rawType.includes('MULTIPLE ANSWER');
    const customWeight = Number(row.Bobot || row.BOBOT || row.Skor || row.SKOR);

    kunciMap[no] = {
      type: isPgk ? 'PGK' : 'PG',
      answers: answers.length > 0 ? answers : ['A'],
      weight: customWeight > 0 ? customWeight : isPgk ? defaultWeightPGK : defaultWeightPG,
    };
  });

  // Jika di Excel tidak ada bobot khusus atau total bobot belum pas 100 karena jumlah soal berubah, sesuaikan otomatis agar Pas 100
  const keysList = Object.values(kunciMap);
  const totalQ = keysList.length;
  const pgkCount = keysList.filter((k) => k.type === 'PGK').length;
  const currentMax = keysList.reduce((acc, k) => acc + (k.weight || 0), 0);
  const hasExplicitCustomBobot = rows.some(
    (r) => Number(r.Bobot || r.BOBOT || r.Skor || r.SKOR) > 0
  );
  if (totalQ > 0 && !hasExplicitCustomBobot && Math.abs(currentMax - 100) > 0.1) {
    const bestPreset = analyzeWeightCombinationsFor100(totalQ, pgkCount)[0];
    if (bestPreset) {
      Object.keys(kunciMap).forEach((no) => {
        const item = kunciMap[no];
        item.weight =
          item.type === 'PGK' ? bestPreset.bobotPGK : bestPreset.bobotMC;
      });
    }
  }

  return {
    kunciMap,
    jumlahSoal: Object.keys(kunciMap).length,
    detectedMapel,
    detectedKelas,
    detectedNamaUjian,
  };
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

  // 1. Cari pembagian persentase bulat (misal 70% : 30%, 75% : 25%, 60% : 40%, 80% : 20%, dll.)
  // yang menghasilkan bobot per soal paling bulat & proporsional (bobot per soal PGK >= PG Biasa)
  for (let pctMC = 30; pctMC <= 90; pctMC += 1) {
    const pctPGK = 100 - pctMC;
    const rawWMC = pctMC / P;
    const rawWPGK = pctPGK / M;

    // Bobot per 1 soal PG Kompleks idealnya >= bobot per 1 soal PG Biasa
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

    // Prioritaskan rasio bobot per soal PGK : PG Biasa di sekitar 2x - 3x (standar ujian sekolah)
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

  // Pastikan pilihan persentase populer (70:30, 75:25, 80:20, 60:40) selalu tersedia jika belum ada 4 opsi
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
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Kunci Jawaban LJK');
  XLSX.writeFile(wb, 'Template_Kunci_Jawaban_LJK.xlsx');
}
