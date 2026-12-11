import { Exam, QuestionKey } from './ljkGenerator';
import { DEFAULT_LJK_CAPACITY } from './ljkLayout';

export interface AsasPresetSpec {
  no: number;
  hari: string;
  tanggal: string;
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
  { no: 1, hari: "Jum'at", tanggal: '11 Des 2026', kelas: '10 ALI BIN ABI THALIB', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 2, hari: "Jum'at", tanggal: '11 Des 2026', kelas: '10 ALI BIN ABI THALIB', mapel: 'Geografi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 3, hari: "Jum'at", tanggal: '11 Des 2026', kelas: '11 SOSHUM PUTRA', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 4, hari: "Jum'at", tanggal: '11 Des 2026', kelas: '11 SOSHUM PUTRI', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 5, hari: "Jum'at", tanggal: '11 Des 2026', kelas: '12 SOSHUM PUTRA', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 35, pgkCount: 5, bobotPG: 2, bobotPGK: 6 },
  { no: 6, hari: "Jum'at", tanggal: '11 Des 2026', kelas: '12 SOSHUM PUTRI', mapel: 'Pendidikan Pancasila dan Kewarganegaraan', jumlahSoal: 40, pgCount: 35, pgkCount: 5, bobotPG: 2, bobotPGK: 6 },

  // Sabtu, 12 Des 2026
  { no: 7, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 8, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 9, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '11 MIPA 1 PUTRA', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 10, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '11 MIPA 1 PUTRA', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 11, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '11 MIPA 1 PUTRI', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 12, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '11 MIPA 1 PUTRI', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 13, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '12 MIPA 1 PUTRA', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 14, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '12 MIPA 1 PUTRA', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 15, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '12 MIPA 1 PUTRI', mapel: 'Biologi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 16, hari: 'Sabtu', tanggal: '12 Des 2026', kelas: '12 MIPA 1 PUTRI', mapel: 'Bahasa Inggris', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Senin, 14 Des 2026
  { no: 17, hari: 'Senin', tanggal: '14 Des 2026', kelas: '10 UMAR BIN KHATTAB', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 18, hari: 'Senin', tanggal: '14 Des 2026', kelas: '10 UMAR BIN KHATTAB', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 19, hari: 'Senin', tanggal: '14 Des 2026', kelas: '11 MIPA 2 PUTRA', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 20, hari: 'Senin', tanggal: '14 Des 2026', kelas: '11 MIPA 2 PUTRA', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 21, hari: 'Senin', tanggal: '14 Des 2026', kelas: '11 MIPA 2 PUTRI', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 22, hari: 'Senin', tanggal: '14 Des 2026', kelas: '11 MIPA 2 PUTRI', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 23, hari: 'Senin', tanggal: '14 Des 2026', kelas: '12 MIPA 2 PUTRA', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 24, hari: 'Senin', tanggal: '14 Des 2026', kelas: '12 MIPA 2 PUTRA', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 25, hari: 'Senin', tanggal: '14 Des 2026', kelas: '12 MIPA 2 PUTRI', mapel: 'Kimia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 26, hari: 'Senin', tanggal: '14 Des 2026', kelas: '12 MIPA 2 PUTRI', mapel: 'Teknologi Informasi dan Komunikasi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Selasa, 15 Des 2026
  { no: 27, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '10 UTSMAN BIN AFFAN', mapel: 'Sosiologi', jumlahSoal: 40, pgCount: 35, pgkCount: 5, bobotPG: 2, bobotPGK: 6 },
  { no: 28, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '10 UTSMAN BIN AFFAN', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 29, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '11 MIPA 3 PUTRA', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 30, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '11 MIPA 3 PUTRA', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 31, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '11 MIPA 3 PUTRI', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 32, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '11 MIPA 3 PUTRI', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 33, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '12 MIPA 3 PUTRA', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 34, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '12 MIPA 3 PUTRA', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 35, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '12 MIPA 3 PUTRI', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 36, hari: 'Selasa', tanggal: '15 Des 2026', kelas: '12 MIPA 3 PUTRI', mapel: 'Sejarah', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Rabu, 16 Des 2026
  { no: 37, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '10 ALI BIN ABI THALIB', mapel: 'Ekonomi', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 38, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '10 ALI BIN ABI THALIB', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 39, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '11 SOSHUM PUTRA', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 40, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '11 SOSHUM PUTRA', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 41, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '11 SOSHUM PUTRI', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 42, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '11 SOSHUM PUTRI', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 43, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '12 SOSHUM PUTRA', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 44, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '12 SOSHUM PUTRA', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 45, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '12 SOSHUM PUTRI', mapel: 'Matematika Lanjut', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 46, hari: 'Rabu', tanggal: '16 Des 2026', kelas: '12 SOSHUM PUTRI', mapel: 'Pendidikan Agama Islam', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Kamis, 17 Des 2026
  { no: 47, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Fisika', jumlahSoal: 25, pgCount: 25, pgkCount: 0, bobotPG: 4, bobotPGK: 0 },
  { no: 48, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '10 ABU BAKAR AS-SHIDDIQ', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 49, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '11 MIPA 1 PUTRA', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 50, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '11 MIPA 1 PUTRA', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 51, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '11 MIPA 1 PUTRI', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 52, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '11 MIPA 1 PUTRI', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 53, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '12 MIPA 1 PUTRA', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 54, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '12 MIPA 1 PUTRA', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 55, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '12 MIPA 1 PUTRI', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 56, hari: 'Kamis', tanggal: '17 Des 2026', kelas: '12 MIPA 1 PUTRI', mapel: 'Bahasa Indonesia', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },

  // Jum'at, 18 Des 2026
  { no: 57, hari: "Jum'at", tanggal: '18 Des 2026', kelas: '10 UMAR BIN KHATTAB', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 58, hari: "Jum'at", tanggal: '18 Des 2026', kelas: '10 UMAR BIN KHATTAB', mapel: 'Bahasa Arab', jumlahSoal: 40, pgCount: 40, pgkCount: 0, bobotPG: 2.5, bobotPGK: 0 },
  { no: 59, hari: "Jum'at", tanggal: '18 Des 2026', kelas: '11 MIPA 2 PUTRA', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 60, hari: "Jum'at", tanggal: '18 Des 2026', kelas: '11 MIPA 2 PUTRI', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 61, hari: "Jum'at", tanggal: '18 Des 2026', kelas: '12 MIPA 2 PUTRA', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
  { no: 62, hari: "Jum'at", tanggal: '18 Des 2026', kelas: '12 MIPA 2 PUTRI', mapel: 'Matematika Wajib', jumlahSoal: 20, pgCount: 20, pgkCount: 0, bobotPG: 5, bobotPGK: 0 },
];

export function buildAsasGanjil62Exams(): Exam[] {
  return ASAS_GANJIL_62_SPECS.map((spec) => {
    const mapelSlug = spec.mapel
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase();
    const kelasSlug = spec.kelas
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase();
    const id = `ex_${mapelSlug}_${kelasSlug}`.slice(0, 120);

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
