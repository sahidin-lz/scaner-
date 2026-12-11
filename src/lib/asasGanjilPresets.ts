import { Exam, QuestionKey } from './ljkGenerator';
import { DEFAULT_LJK_CAPACITY } from './ljkLayout';

export interface AsasPresetSpec {
  no: number;
  hari: string;
  tanggal: string;
  isoDate: string; // YYYY-MM-DD untuk urutan kronologis presisi
  kelas: string;
  mapel: string;
  jumlahSoal: number;
  pgCount: number;
  pgkCount: number;
  bobotPG: number;
  bobotPGK: number;
}

export const ASAS_NAMA_UJIAN = 'ASAS Ganjil 2026/2027';

// 62 Paket Bank Soal ASAS Ganjil 2026/2027 dengan nama kelas lengkap yang cocok persis dengan data siswa di Firebase
export const ASAS_GANJIL_62_SPECS: AsasPresetSpec[] = [
  // Jum'at, 11 Des 2026
  { no: 1, hari: "Jum'at", tanggal: '11 Des 2026', isoDate: '2026-12-11', kelas: '10 ALI BIN ABI THALIB', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 2, hari: "Jum'at", tanggal: '11 Des 2026', isoDate: '2026-12-11', kelas: '10 ALI BIN ABI THALIB', mapel: 'Geografi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 3, hari: "Jum'at", tanggal: '11 Des 2026', isoDate: '2026-12-11', kelas: '11 SOSHUM PUTRA', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 4, hari: "Jum'at", tanggal: '11 Des 2026', isoDate: '2026-12-11', kelas: '11 SOSHUM PUTRI', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 5, hari: "Jum'at", tanggal: '11 Des 2026', isoDate: '2026-12-11', kelas: '12 SOSHUM PUTRA', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 35, pgkCount: 5, bobotPG: 2, bobotPGK: 6 },
  { no: 6, hari: "Jum'at", tanggal: '11 Des 2026', isoDate: '2026-12-11', kelas: '12 SOSHUM PUTRI', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 35, pgkCount: 5, bobotPG: 2, bobotPGK: 6 },

  // Sabtu, 12 Des 2026
  { no: 7, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 8, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 9, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '11 MIPA 1 PUTRA', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 10, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '11 MIPA 1 PUTRA', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 11, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '11 MIPA 1 PUTRI', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 12, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '11 MIPA 1 PUTRI', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 13, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '12 MIPA 1 PUTRA', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 14, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '12 MIPA 1 PUTRA', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 15, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '12 MIPA 1 PUTRI', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 16, hari: 'Sabtu', tanggal: '12 Des 2026', isoDate: '2026-12-12', kelas: '12 MIPA 1 PUTRI', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Senin, 14 Des 2026
  { no: 17, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '10 UMAR BIN KHATTAB', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 18, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '10 UMAR BIN KHATTAB', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 19, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '11 MIPA 2 PUTRA', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 20, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '11 MIPA 2 PUTRA', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 21, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '11 MIPA 2 PUTRI', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 22, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '11 MIPA 2 PUTRI', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 23, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '12 MIPA 2 PUTRA', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 24, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '12 MIPA 2 PUTRA', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 25, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '12 MIPA 2 PUTRI', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 26, hari: 'Senin', tanggal: '14 Des 2026', isoDate: '2026-12-14', kelas: '12 MIPA 2 PUTRI', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Selasa, 15 Des 2026
  { no: 27, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '10 UTSMAN BIN AFFAN', mapel: 'Sosiologi', jumlahSoal: 40, pgCount: 35, pgkCount: 5, bobotPG: 2, bobotPGK: 6 },
  { no: 28, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '10 UTSMAN BIN AFFAN', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 29, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '11 MIPA 3 PUTRA', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 30, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '11 MIPA 3 PUTRA', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 31, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '11 MIPA 3 PUTRI', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 32, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '11 MIPA 3 PUTRI', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 33, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '12 MIPA 3 PUTRA', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 34, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '12 MIPA 3 PUTRA', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 35, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '12 MIPA 3 PUTRI', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 36, hari: 'Selasa', tanggal: '15 Des 2026', isoDate: '2026-12-15', kelas: '12 MIPA 3 PUTRI', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Rabu, 16 Des 2026
  { no: 37, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '10 ALI BIN ABI THALIB', mapel: 'Ekonomi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 38, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '10 ALI BIN ABI THALIB', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 39, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '11 SOSHUM PUTRA', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 40, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '11 SOSHUM PUTRA', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 41, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '11 SOSHUM PUTRI', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 42, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '11 SOSHUM PUTRI', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 43, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '12 SOSHUM PUTRA', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 44, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '12 SOSHUM PUTRA', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 45, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '12 SOSHUM PUTRI', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 46, hari: 'Rabu', tanggal: '16 Des 2026', isoDate: '2026-12-16', kelas: '12 SOSHUM PUTRI', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Kamis, 17 Des 2026
  { no: 47, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 48, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 49, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '11 MIPA 1 PUTRA', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 50, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '11 MIPA 1 PUTRA', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 51, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '11 MIPA 1 PUTRI', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 52, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '11 MIPA 1 PUTRI', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 53, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '12 MIPA 1 PUTRA', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 54, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '12 MIPA 1 PUTRA', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 55, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '12 MIPA 1 PUTRI', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 56, hari: 'Kamis', tanggal: '17 Des 2026', isoDate: '2026-12-17', kelas: '12 MIPA 1 PUTRI', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Jum'at, 18 Des 2026
  { no: 57, hari: "Jum'at", tanggal: '18 Des 2026', isoDate: '2026-12-18', kelas: '10 UMAR BIN KHATTAB', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 58, hari: "Jum'at", tanggal: '18 Des 2026', isoDate: '2026-12-18', kelas: '10 UMAR BIN KHATTAB', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 59, hari: "Jum'at", tanggal: '18 Des 2026', isoDate: '2026-12-18', kelas: '11 MIPA 2 PUTRA', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 60, hari: "Jum'at", tanggal: '18 Des 2026', isoDate: '2026-12-18', kelas: '11 MIPA 2 PUTRI', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 61, hari: "Jum'at", tanggal: '18 Des 2026', isoDate: '2026-12-18', kelas: '12 MIPA 2 PUTRA', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 62, hari: "Jum'at", tanggal: '18 Des 2026', isoDate: '2026-12-18', kelas: '12 MIPA 2 PUTRI', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
];

export function buildExamDocId(mapel: string, kelas: string): string {
  const mapelSlug =
    (mapel || 'mapel')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase() || 'mapel';
  const kelasSlug =
    (kelas || 'kelas')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase() || 'kelas';
  return `ex_${mapelSlug}_${kelasSlug}`.slice(0, 120);
}

export function buildAsasGanjil62Exams(): Exam[] {
  return ASAS_GANJIL_62_SPECS.map((spec) => {
    const id = buildExamDocId(spec.mapel, spec.kelas);

    const kunciJawaban: Record<string, QuestionKey> = {};
    for (let q = 1; q <= spec.jumlahSoal; q++) {
      const isPgk = spec.pgkCount > 0 && q > spec.pgCount;
      kunciJawaban[String(q)] = {
        type: isPgk ? 'PGK' : 'PG',
        answers: isPgk ? ['A', 'C'] : ['A'],
        weight: isPgk ? spec.bobotPGK : spec.bobotPG,
      };
    }

    return {
      id,
      namaUjian: `${ASAS_NAMA_UJIAN} · ${spec.hari}, ${spec.tanggal}`,
      mapel: spec.mapel,
      kelas: spec.kelas,
      jumlahSoal: spec.jumlahSoal,
      kapasitasLjk: DEFAULT_LJK_CAPACITY,
      kunciJawaban,
    };
  });
}

const MONTH_NAME_TO_NUM: Record<string, number> = {
  jan: 1,
  januari: 1,
  january: 1,
  feb: 2,
  februari: 2,
  february: 2,
  mar: 3,
  maret: 3,
  march: 3,
  apr: 4,
  april: 4,
  mei: 5,
  may: 5,
  jun: 6,
  juni: 6,
  june: 6,
  jul: 7,
  juli: 7,
  july: 7,
  agu: 8,
  agt: 8,
  agustus: 8,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  okt: 10,
  oktober: 10,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  des: 12,
  desember: 12,
  dec: 12,
  december: 12,
};

const ID_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
const ID_MONTHS_SHORT = [
  '',
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];
const ID_MONTHS_FULL = [
  '',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatIsoDateToIndonesian(isoDate: string, fullMonth = true): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dt = new Date(year, month - 1, day);
  if (Number.isNaN(dt.getTime())) return isoDate;
  const dayName = ID_DAYS[dt.getDay()];
  const monthName = fullMonth ? ID_MONTHS_FULL[month] : ID_MONTHS_SHORT[month];
  return `${dayName}, ${day} ${monthName} ${year}`;
}

export function extractIsoDateFromText(text: string): string | null {
  if (!text) return null;

  // Format YYYY-MM-DD
  const isoMatch = text.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const mo = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Format DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = text.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const mo = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // Format DD Mon YYYY (Indonesia / English), misal: "11 Des 2026" atau "11 Desember 2026"
  const namedMatch = text.match(
    /\b(\d{1,2})\s+([A-Za-z]+)\s+(20\d{2})\b/i
  );
  if (namedMatch) {
    const d = Number(namedMatch[1]);
    const mo = MONTH_NAME_TO_NUM[namedMatch[2].toLowerCase()];
    const y = Number(namedMatch[3]);
    if (mo && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

export function stripScheduleDateFromExamName(namaUjian: string): string {
  const cleaned = (namaUjian || '')
    .replace(
      /\s*[·|\-]\s*(?:(?:Minggu|Senin|Selasa|Rabu|Kamis|Jum'?at|Sabtu)\s*,?\s*)?(?:\d{1,2}\s+[A-Za-z]+\s+20\d{2}|20\d{2}-\d{1,2}-\d{1,2}|\d{1,2}[\/\-]\d{1,2}[\/\-]20\d{2})\s*$/i,
      ''
    )
    .trim();
  return cleaned || ASAS_NAMA_UJIAN;
}

export function formatExamNameWithIsoDate(baseName: string, isoDate: string): string {
  const cleanBase = stripScheduleDateFromExamName(baseName);
  if (!isoDate) return cleanBase.slice(0, 120);
  const shortLabel = formatIsoDateToIndonesian(isoDate, false);
  return `${cleanBase} · ${shortLabel}`.slice(0, 120);
}

// Peta lookup cepat untuk mencocokkan paket eksisting dengan jadwal ASAS Ganjil 2026/2027
const ASAS_SPEC_BY_ID = new Map<string, AsasPresetSpec>();
const ASAS_SPEC_BY_PAIR = new Map<string, AsasPresetSpec>();

function normalizeLookupToken(val: string): string {
  return (val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

for (const spec of ASAS_GANJIL_62_SPECS) {
  ASAS_SPEC_BY_ID.set(buildExamDocId(spec.mapel, spec.kelas), spec);
  ASAS_SPEC_BY_PAIR.set(
    `${normalizeLookupToken(spec.kelas)}::${normalizeLookupToken(spec.mapel)}`,
    spec
  );
}

export function findMatchingAsasSpec(ex: Pick<Exam, 'id' | 'kelas' | 'mapel'>): AsasPresetSpec | null {
  const byId = ASAS_SPEC_BY_ID.get(ex.id);
  if (byId) return byId;
  const byPair = ASAS_SPEC_BY_PAIR.get(
    `${normalizeLookupToken(ex.kelas)}::${normalizeLookupToken(ex.mapel)}`
  );
  if (byPair) return byPair;
  return null;
}

export interface ResolvedExamSchedule {
  dateKey: string; // 'YYYY-MM-DD' atau '9999-99-99' jika belum bertanggal
  isoDate: string; // 'YYYY-MM-DD' atau ''
  displayLabel: string; // misal: "Jum'at, 11 Desember 2026"
  shortLabel: string; // misal: "Jum'at, 11 Des 2026"
  orderNo: number; // 1..62 untuk paket ASAS, 9999 untuk paket lain
  hasDate: boolean;
}

export function resolveExamSchedule(ex: Exam): ResolvedExamSchedule {
  const matchedSpec = findMatchingAsasSpec(ex);
  const parsedIso = extractIsoDateFromText(ex.namaUjian);

  if (parsedIso) {
    return {
      dateKey: parsedIso,
      isoDate: parsedIso,
      displayLabel: formatIsoDateToIndonesian(parsedIso, true),
      shortLabel: formatIsoDateToIndonesian(parsedIso, false),
      orderNo: matchedSpec && matchedSpec.isoDate === parsedIso ? matchedSpec.no : 5000,
      hasDate: true,
    };
  }

  if (matchedSpec) {
    return {
      dateKey: matchedSpec.isoDate,
      isoDate: matchedSpec.isoDate,
      displayLabel: formatIsoDateToIndonesian(matchedSpec.isoDate, true),
      shortLabel: `${matchedSpec.hari}, ${matchedSpec.tanggal}`,
      orderNo: matchedSpec.no,
      hasDate: true,
    };
  }

  return {
    dateKey: '9999-99-99',
    isoDate: '',
    displayLabel: 'Paket Ujian Lainnya (Belum Bertanggal)',
    shortLabel: 'Belum Bertanggal',
    orderNo: 9999,
    hasDate: false,
  };
}

export function sortExamsChronologically(list: Exam[]): Exam[] {
  return [...list].sort((a, b) => {
    const sa = resolveExamSchedule(a);
    const sb = resolveExamSchedule(b);
    const dateCmp = sa.dateKey.localeCompare(sb.dateKey);
    if (dateCmp !== 0) return dateCmp;
    if (sa.orderNo !== sb.orderNo) return sa.orderNo - sb.orderNo;
    const kelasCmp = (a.kelas || '').localeCompare(b.kelas || '', 'id', { numeric: true });
    if (kelasCmp !== 0) return kelasCmp;
    return (a.mapel || '').localeCompare(b.mapel || '', 'id');
  });
}

export interface ExamDateGroup {
  dateKey: string;
  isoDate: string;
  displayLabel: string;
  shortLabel: string;
  hasDate: boolean;
  dayIndex: number | null; // 1, 2, 3... untuk hari ujian bertanggal
  exams: Exam[];
}

export function groupExamsByDate(list: Exam[]): ExamDateGroup[] {
  const sorted = sortExamsChronologically(list);
  const map = new Map<string, ExamDateGroup>();

  for (const ex of sorted) {
    const sched = resolveExamSchedule(ex);
    let group = map.get(sched.dateKey);
    if (!group) {
      group = {
        dateKey: sched.dateKey,
        isoDate: sched.isoDate,
        displayLabel: sched.displayLabel,
        shortLabel: sched.shortLabel,
        hasDate: sched.hasDate,
        dayIndex: null,
        exams: [],
      };
      map.set(sched.dateKey, group);
    }
    group.exams.push(ex);
  }

  let dayCounter = 0;
  const groups = Array.from(map.values());
  for (const g of groups) {
    if (g.hasDate) {
      dayCounter += 1;
      g.dayIndex = dayCounter;
    }
  }
  return groups;
}
