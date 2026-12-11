import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  collection,
  getDocs,
  setDoc,
  deleteDoc,
  doc,
  onSnapshot,
  writeBatch,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  LogIn,
  LogOut,
  ScanLine,
  FileText,
  BarChart3,
  X,
  ShieldCheck,
  Lock,
  Printer,
} from 'lucide-react';
import {
  db,
  auth,
  OperationType,
  handleFirestoreError,
} from './lib/firebase';
import {
  Student,
  Subject,
  Exam,
  QuestionKey,
} from './lib/ljkGenerator';
import { DEFAULT_LJK_CAPACITY } from './lib/ljkLayout';
import {
  buildAsasGanjil62Exams,
  buildExamDocId,
  sortExamsChronologically,
} from './lib/asasGanjilPresets';
import {
  ScanResult,
  recalculateResultWithManualAnswers,
} from './lib/omrCameraEngine';
import {
  parseStudentsExcel,
  parseAnswerKeyExcel,
  downloadStudentTemplateExcel,
  downloadAnswerKeyTemplateExcel,
} from './lib/excelHelper';
import CameraScanner from './components/CameraScanner';
import ExamPage from './components/ExamPage';
import RecapPage from './components/RecapPage';
import MasterDataPage from './components/MasterDataPage';

const SCHOOL_ID = 'school_main';
const ADMIN_EMAIL = 'sahidin30@gmail.com';
const ADMIN_PASSWORD = '123456';

export const JENJANG_OPTIONS = [
  'Kelas 10',
  'Kelas 11',
  'Kelas 12',
  'Kelas 10, 11 & 12',
] as const;

// Daftar Lengkap Mata Pelajaran di Indonesia beserta Jenjang Kelas (Kelas 10, 11, 12)
const INDONESIAN_SUBJECTS: Subject[] = [
  // Kelompok Umum & Nasional (Kelas 10, 11 & 12)
  { id: 'sub_pai', kode: 'PAI', namaMapel: 'Pendidikan Agama Islam dan Budi Pekerti', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_pakris', kode: 'PAKRIS', namaMapel: 'Pendidikan Agama Kristen dan Budi Pekerti', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_pakat', kode: 'PAKAT', namaMapel: 'Pendidikan Agama Katolik dan Budi Pekerti', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_pahin', kode: 'PAHIN', namaMapel: 'Pendidikan Agama Hindu dan Budi Pekerti', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_pabud', kode: 'PABUD', namaMapel: 'Pendidikan Agama Buddha dan Budi Pekerti', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_pakhong', kode: 'PAKHONG', namaMapel: 'Pendidikan Agama Khonghucu dan Budi Pekerti', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_ppkn', kode: 'PPKN', namaMapel: 'Pendidikan Pancasila (PPKn)', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bind', kode: 'BIND', namaMapel: 'Bahasa Indonesia', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_mtk', kode: 'MTK', namaMapel: 'Matematika', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_mtk_tl', kode: 'MTK-TL', namaMapel: 'Matematika Tingkat Lanjut', jenjang: 'Kelas 11', defaultSoal: 40 },
  { id: 'sub_mtk_tl12', kode: 'MTK-TL12', namaMapel: 'Matematika Tingkat Lanjut (Kelas 12)', jenjang: 'Kelas 12', defaultSoal: 40 },
  { id: 'sub_bing', kode: 'BING', namaMapel: 'Bahasa Inggris', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bing_tl', kode: 'BING-TL', namaMapel: 'Bahasa Inggris Tingkat Lanjut', jenjang: 'Kelas 11', defaultSoal: 40 },
  { id: 'sub_bing_tl12', kode: 'BING-TL12', namaMapel: 'Bahasa Inggris Tingkat Lanjut (Kelas 12)', jenjang: 'Kelas 12', defaultSoal: 40 },
  { id: 'sub_ipas', kode: 'IPAS', namaMapel: 'Projek Ilmu Pengetahuan Alam dan Sosial (IPAS)', jenjang: 'Kelas 10', defaultSoal: 40 },
  { id: 'sub_ipa', kode: 'IPA', namaMapel: 'Ilmu Pengetahuan Alam (IPA)', jenjang: 'Kelas 10', defaultSoal: 40 },
  { id: 'sub_ips', kode: 'IPS', namaMapel: 'Ilmu Pengetahuan Sosial (IPS)', jenjang: 'Kelas 10', defaultSoal: 40 },

  // Kelompok MIPA (SMA/MA Kelas 10, 11, 12)
  { id: 'sub_fis', kode: 'FIS', namaMapel: 'Fisika', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_kim', kode: 'KIM', namaMapel: 'Kimia', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bio', kode: 'BIO', namaMapel: 'Biologi', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_inf', kode: 'INF', namaMapel: 'Informatika (TIK)', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },

  // Kelompok IPS & Humaniora (SMA/MA Kelas 10, 11, 12)
  { id: 'sub_sos', kode: 'SOS', namaMapel: 'Sosiologi', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_eko', kode: 'EKO', namaMapel: 'Ekonomi', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_geo', kode: 'GEO', namaMapel: 'Geografi', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_sej', kode: 'SEJ', namaMapel: 'Sejarah', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_sej_tl', kode: 'SEJ-TL', namaMapel: 'Sejarah Tingkat Lanjut', jenjang: 'Kelas 11', defaultSoal: 40 },
  { id: 'sub_sej_tl12', kode: 'SEJ-TL12', namaMapel: 'Sejarah Tingkat Lanjut (Kelas 12)', jenjang: 'Kelas 12', defaultSoal: 40 },
  { id: 'sub_ant', kode: 'ANT', namaMapel: 'Antropologi', jenjang: 'Kelas 11', defaultSoal: 40 },

  // Kelompok Seni, Olahraga & Prakarya
  { id: 'sub_pjok', kode: 'PJOK', namaMapel: 'Pendidikan Jasmani, Olahraga, dan Kesehatan (PJOK)', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_sbk', kode: 'SBK', namaMapel: 'Seni Budaya', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_smus', kode: 'SMUS', namaMapel: 'Seni Musik', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_srup', kode: 'SRUP', namaMapel: 'Seni Rupa', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_star', kode: 'STAR', namaMapel: 'Seni Tari', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_stea', kode: 'STEA', namaMapel: 'Seni Teater', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_pkwu', kode: 'PKWU', namaMapel: 'Prakarya dan Kewirausahaan (PKWU)', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },

  // Kelompok Bahasa Asing & Daerah (Muatan Lokal)
  { id: 'sub_barab', kode: 'BARAB', namaMapel: 'Bahasa Arab', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bjep', kode: 'BJEP', namaMapel: 'Bahasa Jepang', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bman', kode: 'BMAN', namaMapel: 'Bahasa Mandarin', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bjer', kode: 'BJER', namaMapel: 'Bahasa Jerman', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bpra', kode: 'BPRA', namaMapel: 'Bahasa Prancis', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bkor', kode: 'BKOR', namaMapel: 'Bahasa Korea', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bjawa', kode: 'BJAWA', namaMapel: 'Bahasa Jawa', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_bsunda', kode: 'BSUNDA', namaMapel: 'Bahasa Sunda', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_mulok', kode: 'MULOK', namaMapel: 'Muatan Lokal (Bahasa Daerah)', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },

  // Kelompok Madrasah (MA) & Keagamaan
  { id: 'sub_qh', kode: 'QH', namaMapel: "Al-Qur'an Hadis", jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_aa', kode: 'AA', namaMapel: 'Akidah Akhlak', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_fik', kode: 'FIK', namaMapel: 'Fikih', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
  { id: 'sub_ski', kode: 'SKI', namaMapel: 'Sejarah Kebudayaan Islam (SKI)', jenjang: 'Kelas 10, 11 & 12', defaultSoal: 40 },
];

function isSubjectMatchingJenjang(sub: Subject, selectedJenjang: string): boolean {
  if (selectedJenjang === 'SEMUA') return true;
  const subJenjang = sub.jenjang || 'Kelas 10, 11 & 12';
  if (subJenjang === 'Kelas 10, 11 & 12') return true;
  return subJenjang === selectedJenjang;
}

function buildFallbackClassStudents(kelasLabel: string, count: number): Student[] {
  const safeCount = Math.min(60, Math.max(2, count || 30));
  const cleanKelas = kelasLabel === 'SEMUA' ? 'Kelas 10' : kelasLabel;
  return Array.from({ length: safeCount }, (_, i) => {
    const pres = String(i + 1).padStart(2, '0');
    return {
      id: `ljk_${cleanKelas.replace(/\s+/g, '_')}_${pres}`,
      presensi: pres,
      nama: `Peserta ${cleanKelas} - No. ${pres}`,
      kelas: cleanKelas,
    };
  });
}

function sortStudentsList(list: Student[]): Student[] {
  return [...list].sort((a, b) => {
    const k = a.kelas.localeCompare(b.kelas);
    return k !== 0 ? k : a.presensi.localeCompare(b.presensi);
  });
}

function sortResultsList(list: ScanResult[]): ScanResult[] {
  return [...list].sort((a, b) => {
    const k = a.kelas.localeCompare(b.kelas);
    return k !== 0 ? k : a.presensi.localeCompare(b.presensi);
  });
}

function getRosterDocId(kelas: string): string {
  return `roster_${kelas.trim().replace(/[^a-zA-Z0-9]/g, '_')}`.slice(0, 120);
}

function getClassResultBundleId(examId: string, kelas: string): string {
  return `rekap_${examId}_${kelas.trim().replace(/[^a-zA-Z0-9]/g, '_')}`.slice(0, 120);
}

const DEFAULT_STARTER_EXAM: Exam = {
  id: 'ex_matematika_kelas_10',
  namaUjian: 'PAS Semester Ganjil',
  mapel: 'Matematika',
  kelas: 'Kelas 10',
  jumlahSoal: 25,
  kapasitasLjk: DEFAULT_LJK_CAPACITY,
  kunciJawaban: Array.from({ length: 25 }, (_, i) => {
    const opts = ['A', 'B', 'C', 'D', 'E'];
    return [
      String(i + 1),
      {
        type: 'PG' as const,
        answers: [opts[i % 5]],
        weight: 2,
      },
    ];
  }).reduce<Record<string, QuestionKey>>((acc, [k, v]) => {
    acc[k as string] = v as QuestionKey;
    return acc;
  }, {}),
};

function sanitizeExamForCloud(ex: Exam, ownerId: string) {
  const cleanId = (ex.id || `ex_${Date.now().toString(36)}`)
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 120);
  const cleanNamaUjian = (ex.namaUjian || 'Penilaian Sekolah').trim().slice(0, 120) || 'Penilaian Sekolah';
  const cleanMapel = (ex.mapel || 'Mata Pelajaran').trim().slice(0, 100) || 'Mata Pelajaran';
  const cleanKelas = (ex.kelas || 'Kelas 10').trim().slice(0, 50) || 'Kelas 10';
  const clampedSoal = Math.min(50, Math.max(1, Number(ex.jumlahSoal) || 1));
  const clampedCap = Math.min(50, Math.max(10, Number(ex.kapasitasLjk) || DEFAULT_LJK_CAPACITY));

  const safeKunci: Record<string, QuestionKey> = {};
  const rawEntries = Object.entries(ex.kunciJawaban || {}).slice(0, 50);
  for (const [qNo, qVal] of rawEntries) {
    if (qVal && Array.isArray(qVal.answers) && qVal.answers.length > 0) {
      safeKunci[String(qNo)] = {
        type: qVal.type === 'PGK' || qVal.answers.length > 1 ? 'PGK' : 'PG',
        answers: qVal.answers,
        weight: Math.max(0.05, Number(qVal.weight) || 2),
      };
    }
  }
  if (Object.keys(safeKunci).length === 0) {
    safeKunci['1'] = { type: 'PG', answers: ['A'], weight: 2 };
  }

  return {
    id: cleanId,
    payload: {
      schoolId: SCHOOL_ID,
      ownerId,
      namaUjian: cleanNamaUjian,
      mapel: cleanMapel,
      kelas: cleanKelas,
      jumlahSoal: clampedSoal,
      kapasitasLjk: clampedCap,
      kunciJawaban: safeKunci,
      createdAt: serverTimestamp(),
    },
  };
}

function normalizeExamMatchText(val?: string | null): string {
  return (val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function doesResultMatchExam(
  res: { examId?: string; mapel?: string; kelas?: string },
  exam: Exam,
  bundle?: { examId?: string; mapel?: string; kelas?: string }
): boolean {
  const examId = (exam.id || '').trim();
  const resExamId = (res.examId || bundle?.examId || '').trim();
  const exMapel = normalizeExamMatchText(exam.mapel);
  const exKelas = normalizeExamMatchText(exam.kelas);
  const targetMapel = normalizeExamMatchText(res.mapel || bundle?.mapel);
  const targetKelas = normalizeExamMatchText(res.kelas || bundle?.kelas);

  if (examId && resExamId && resExamId === examId) {
    return true;
  }
  if (exMapel && targetMapel && targetMapel === exMapel) {
    if (exKelas && targetKelas) {
      return targetKelas === exKelas;
    }
    return true;
  }
  return false;
}

function findBestMatchingExamForResult(
  res: ScanResult,
  examList: Exam[]
): Exam | null {
  if (examList.length === 0) return null;
  const targetMapel = normalizeExamMatchText(res.mapel);
  const targetKelas = normalizeExamMatchText(res.kelas);

  // 1. Cocokkan examId sekaligus kelas yang sama (paling akurat)
  if (res.examId) {
    const byIdAndKelas = examList.find(
      (e) =>
        e.id === res.examId &&
        (!targetKelas || normalizeExamMatchText(e.kelas) === targetKelas)
    );
    if (byIdAndKelas) return byIdAndKelas;
  }

  // 2. Cocokkan pasangan (mapel + kelas) untuk menangani hasil scan dengan examId lama / beda format
  if (targetMapel && targetKelas) {
    const byMapelAndKelas = examList.find(
      (e) =>
        normalizeExamMatchText(e.mapel) === targetMapel &&
        normalizeExamMatchText(e.kelas) === targetKelas
    );
    if (byMapelAndKelas) return byMapelAndKelas;
  }

  // 3. Fallback: cocokkan examId saja (untuk paket ujian lintas rombel)
  if (res.examId) {
    const byId = examList.find((e) => e.id === res.examId);
    if (byId) return byId;
  }

  return null;
}

function loadCachedExams(): Exam[] {
  try {
    const raw = localStorage.getItem('evalscan_local_exams');
    if (raw) {
      const parsed = JSON.parse(raw) as Exam[];
      if (Array.isArray(parsed) && parsed.length > 0) return sortExamsChronologically(parsed);
    }
    const vaultRaw = localStorage.getItem('evalscan_exams_safety_vault');
    if (vaultRaw) {
      const vaultParsed = JSON.parse(vaultRaw) as Exam[];
      if (Array.isArray(vaultParsed) && vaultParsed.length > 0) {
        return sortExamsChronologically(vaultParsed);
      }
    }
  } catch {
    // Abaikan error storage
  }
  return [];
}

function saveCachedExams(list: Exam[], allowEmptyVault = false) {
  try {
    const sorted = sortExamsChronologically(list);
    localStorage.setItem('evalscan_local_exams', JSON.stringify(sorted));
    if (sorted.length > 0 || allowEmptyVault) {
      localStorage.setItem('evalscan_exams_safety_vault', JSON.stringify(sorted));
    }
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

function loadPendingCloudExams(): Map<string, Exam> {
  const map = new Map<string, Exam>();
  try {
    const raw = localStorage.getItem('evalscan_pending_cloud_exams');
    if (raw) {
      const parsed = JSON.parse(raw) as Exam[];
      if (Array.isArray(parsed)) {
        for (const ex of parsed) {
          if (ex && ex.id && ex.mapel && ex.kelas && ex.kunciJawaban) {
            map.set(ex.id, ex);
          }
        }
      }
    }
  } catch {
    // Abaikan error storage
  }
  return map;
}

function savePendingCloudExams(map: Map<string, Exam>) {
  try {
    localStorage.setItem(
      'evalscan_pending_cloud_exams',
      JSON.stringify(Array.from(map.values()))
    );
  } catch {
    // Abaikan error storage
  }
}

interface ClassRosterDoc {
  schoolId: string;
  ownerId: string;
  kelas: string;
  siswaMap: Record<string, Student>;
}

type StoredStudentResult = Omit<ScanResult, 'previewImage'>;

interface ClassResultBundleDoc {
  schoolId: string;
  ownerId: string;
  examId: string;
  kelas: string;
  mapel: string;
  hasilMap: Record<string, StoredStudentResult>;
}

function loadCachedRosterBundles(): Map<string, ClassRosterDoc> {
  const map = new Map<string, ClassRosterDoc>();
  try {
    const raw = localStorage.getItem('evalscan_local_roster_bundles');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, ClassRosterDoc>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v && v.kelas) {
          map.set(k, v);
        }
      }
    }
  } catch {
    // Abaikan error storage
  }
  return map;
}

function saveCachedRosterBundles(map: Map<string, ClassRosterDoc>) {
  try {
    const obj: Record<string, ClassRosterDoc> = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    localStorage.setItem('evalscan_local_roster_bundles', JSON.stringify(obj));
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

function loadCachedResultBundles(): Map<string, ClassResultBundleDoc> {
  const map = new Map<string, ClassResultBundleDoc>();
  try {
    const raw = localStorage.getItem('evalscan_local_result_bundles');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, ClassResultBundleDoc>;
      for (const [k, v] of Object.entries(parsed)) {
        if (v && v.kelas) map.set(k, v);
      }
    }
  } catch {
    // Abaikan error storage
  }
  return map;
}

function saveCachedResultBundles(map: Map<string, ClassResultBundleDoc>) {
  try {
    const obj: Record<string, ClassResultBundleDoc> = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    localStorage.setItem('evalscan_local_result_bundles', JSON.stringify(obj));
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

function loadCachedSubjects(): Subject[] {
  try {
    const raw = localStorage.getItem('evalscan_local_subjects');
    if (raw) {
      const parsed = JSON.parse(raw) as Subject[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Abaikan error storage
  }
  return [];
}

function saveCachedSubjects(list: Subject[]) {
  try {
    localStorage.setItem('evalscan_local_subjects', JSON.stringify(list));
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

export default function App() {
  // Mode awal adalah Mode Guru (Tanpa Login) dengan 3 Menu Inti + Fullscreen Scanner Terpisah
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return sessionStorage.getItem('evalscan_admin_auth') === 'true';
  });
  const [roleMode, setRoleMode] = useState<'guru' | 'operator'>(() => {
    return sessionStorage.getItem('evalscan_admin_auth') === 'true' ? 'operator' : 'guru';
  });
  const [tab, setTab] = useState<'ujian' | 'rekap' | 'master'>(() => {
    return sessionStorage.getItem('evalscan_admin_auth') === 'true' ? 'master' : 'ujian';
  });

  // Fullscreen Scanner Overlay (Terpisah dari navbar & halaman rekap)
  const [scannerFullscreenOpen, setScannerFullscreenOpen] = useState(false);
  const [mapIdentityModalTrigger, setMapIdentityModalTrigger] = useState(0);
  const [batchLjkModalTrigger, setBatchLjkModalTrigger] = useState(0);

  // Modal Login Admin (sahidin30@gmail.com / 123456)
  const [showAdminLoginModal, setShowAdminLoginModal] = useState(false);
  const [adminEmailInput, setAdminEmailInput] = useState('');
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [adminLoginError, setAdminLoginError] = useState('');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Data Real-Time dengan Firestore Persistent IndexedDB Cache + Instant Local Fallback untuk Vercel/HP
  const [students, setStudents] = useState<Student[]>(() => {
    const map = new Map<string, Student>();
    for (const bundle of loadCachedRosterBundles().values()) {
      for (const st of Object.values(bundle.siswaMap || {})) {
        if (st && st.id) map.set(st.id, st);
      }
    }
    return sortStudentsList(Array.from(map.values()));
  });
  const [dbSubjects, setDbSubjects] = useState<Subject[]>(() => loadCachedSubjects());
  const [exams, setExams] = useState<Exam[]>(() => loadCachedExams());
  const [selectedExamId, setSelectedExamId] = useState<string>(() => {
    const initial = loadCachedExams();
    return initial[0]?.id || DEFAULT_STARTER_EXAM.id;
  });
  const [results, setResults] = useState<ScanResult[]>(() => {
    const map = new Map<string, ScanResult>();
    for (const bundle of loadCachedResultBundles().values()) {
      for (const item of Object.values(bundle.hasilMap || {})) {
        if (item && item.id) {
          map.set(item.id, { ...item, previewImage: '' });
        }
      }
    }
    return sortResultsList(Array.from(map.values()));
  });
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  useEffect(() => {
    saveCachedSubjects(dbSubjects);
  }, [dbSubjects]);

  // Gabungkan Mapel Nasional dengan Mapel di Database
  const allSubjects: Subject[] = React.useMemo(() => {
    const map = new Map<string, Subject>();
    INDONESIAN_SUBJECTS.forEach((s) => map.set(s.id, s));
    dbSubjects.forEach((s) => {
      if (s.defaultSoal === 0) {
        map.delete(s.id);
      } else {
        const fallbackJenjang = map.get(s.id)?.jenjang || 'Kelas 10, 11 & 12';
        map.set(s.id, { ...s, jenjang: s.jenjang || fallbackJenjang });
      }
    });
    return Array.from(map.values());
  }, [dbSubjects]);

  // Admin Master Mapel Input & Edit State
  const [newKodeMapel, setNewKodeMapel] = useState('');
  const [newNamaMapel, setNewNamaMapel] = useState('');
  const [newJenjangMapel, setNewJenjangMapel] = useState<string>('Kelas 10, 11 & 12');
  const [filterJenjangAdmin, setFilterJenjangAdmin] = useState<string>('SEMUA');
  const [searchMapel, setSearchMapel] = useState('');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editKodeMapel, setEditKodeMapel] = useState('');
  const [editNamaMapel, setEditNamaMapel] = useState('');
  const [editJenjangMapel, setEditJenjangMapel] = useState<string>('Kelas 10, 11 & 12');

  // Admin Master Student Input
  const [newPresensi, setNewPresensi] = useState('');
  const [newNama, setNewNama] = useState('');
  const [newKelas, setNewKelas] = useState('Kelas 10');
  const [filterKelasSiswa, setFilterKelasSiswa] = useState('SEMUA');

  // Guru Form Ujian & Kunci + Cetak LJK per Kelas
  const [namaUjian, setNamaUjian] = useState('ASAS Ganjil 2026/2027');
  const [jenjangGuruFilter, setJenjangGuruFilter] = useState<string>('Kelas 10');
  const [mapelGuru, setMapelGuru] = useState('Matematika');
  const [isCustomGuruMapel, setIsCustomGuruMapel] = useState(false);
  const [customGuruMapelText, setCustomGuruMapelText] = useState('');
  const [kelasGuru, setKelasGuru] = useState('Kelas 10');
  const [selectedKelasList, setSelectedKelasList] = useState<string[]>(['Kelas 10']);
  const [isCustomGuruKelas, setIsCustomGuruKelas] = useState(false);
  const [customGuruKelasText, setCustomGuruKelasText] = useState('');
  const [jumlahSoal, setJumlahSoal] = useState(40);
  const [jumlahSoalPGK, setJumlahSoalPGK] = useState(5);
  const [bobotPG, setBobotPG] = useState(2);
  const [bobotPGK, setBobotPGK] = useState(6);
  const [kunciText, setKunciText] = useState('');
  const [guruPrintJumlahSiswa, setGuruPrintJumlahSiswa] = useState<number>(30);

  // Scan Kamera HP: Filter Kelas Saat Scan
  const [scanKelasFilter, setScanKelasFilter] = useState<string>('Kelas 10');

  // Rekap & Detail Hasil LJK (Default 'SEMUA' agar seluruh kelas hasil scan langsung terlihat)
  const [searchRekap, setSearchRekap] = useState('');
  const [filterKelasRekap, setFilterKelasRekap] = useState('SEMUA');
  const [filterMapelRekap, setFilterMapelRekap] = useState('SEMUA');
  const [inspectedResult, setInspectedResult] = useState<ScanResult | null>(null);

  const activeOwnerId = user ? user.uid : 'public_school';

  // Ref penyimpanan Bundel Per Kelas (1 Dokumen = 1 Kelas Siswa & 1 Dokumen = 1 Kelas x 1 Mapel Hasil Scan)
  const rosterBundlesRef = useRef<Map<string, ClassRosterDoc>>(loadCachedRosterBundles());
  const resultBundlesRef = useRef<Map<string, ClassResultBundleDoc>>(loadCachedResultBundles());
  const previewImagesRef = useRef<Map<string, string>>(new Map());
  const pendingBundleIdsRef = useRef<Set<string>>(new Set());
  const inFlightBundleIdsRef = useRef<Set<string>>(new Set());
  const flushTimerRef = useRef<number | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  const rebuildStudentsFromBundles = useCallback(() => {
    saveCachedRosterBundles(rosterBundlesRef.current);
    const map = new Map<string, Student>();
    for (const bundle of rosterBundlesRef.current.values()) {
      for (const st of Object.values(bundle.siswaMap || {})) {
        if (st && st.id) {
          map.set(st.id, st);
        }
      }
    }
    setStudents(sortStudentsList(Array.from(map.values())));
  }, []);

  const rebuildResultsFromBundles = useCallback(() => {
    saveCachedResultBundles(resultBundlesRef.current);
    const map = new Map<string, ScanResult>();
    for (const bundle of resultBundlesRef.current.values()) {
      for (const item of Object.values(bundle.hasilMap || {})) {
        if (item && item.id) {
          map.set(item.id, {
            ...item,
            previewImage: previewImagesRef.current.get(item.id) || '',
          });
        }
      }
    }
    setResults(sortResultsList(Array.from(map.values())));
  }, []);

  // Fungsi Flush Antrean Bundel Hasil Scan Kelas ke Cloud Firestore (Hemat 97% Kuota Write)
  const flushPendingResultBundles = useCallback(async () => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const dirtyIds = Array.from(pendingBundleIdsRef.current);
    if (dirtyIds.length === 0) return;

    for (const bId of dirtyIds) {
      pendingBundleIdsRef.current.delete(bId);
      inFlightBundleIdsRef.current.add(bId);
    }
    setPendingSyncCount(pendingBundleIdsRef.current.size);

    try {
      const CHUNK = 400;
      for (let i = 0; i < dirtyIds.length; i += CHUNK) {
        const chunkIds = dirtyIds.slice(i, i + CHUNK);
        const batch = writeBatch(db);
        let hasWrites = false;
        for (const bId of chunkIds) {
          const bundle = resultBundlesRef.current.get(bId);
          if (bundle) {
            batch.set(doc(db, 'class_results', bId), {
              schoolId: SCHOOL_ID,
              ownerId: activeOwnerId,
              examId: bundle.examId,
              kelas: bundle.kelas,
              mapel: bundle.mapel,
              hasilMap: bundle.hasilMap,
              updatedAt: serverTimestamp(),
            });
            hasWrites = true;
          }
        }
        if (hasWrites) {
          await batch.commit();
        }
      }
    } catch (error) {
      // Kembalikan ke antrean pending bila gagal agar snapshot lama dari server tidak menimpa nilai baru
      for (const bId of dirtyIds) {
        pendingBundleIdsRef.current.add(bId);
      }
      setPendingSyncCount(pendingBundleIdsRef.current.size);
      handleFirestoreError(error, OperationType.WRITE, 'class_results');
    } finally {
      for (const bId of dirtyIds) {
        inFlightBundleIdsRef.current.delete(bId);
      }
    }
  }, [activeOwnerId]);

  // Hitung ulang seluruh nilai siswa yang terkait dengan paket ujian yang bobot/kuncinya berubah
  // dan simpan permanen hasil hitung ulang ke localStorage & Cloud Firestore
  const recalculateAndSyncResultsForExams = useCallback(
    async (updatedExams: Exam[]): Promise<{ touchedBundles: number; recalculatedStudents: number }> => {
      if (updatedExams.length === 0) {
        return { touchedBundles: 0, recalculatedStudents: 0 };
      }

      let touchedBundles = 0;
      let recalculatedStudents = 0;

      for (const [bId, bundle] of resultBundlesRef.current.entries()) {
        if (!bundle.hasilMap) continue;
        let bundleModified = false;
        const nextHasilMap: Record<string, StoredStudentResult> = {};

        for (const [pKey, res] of Object.entries(bundle.hasilMap)) {
          const matchedExam = updatedExams.find((ex) =>
            doesResultMatchExam(res, ex, bundle)
          );
          if (
            matchedExam &&
            res.detailJawaban &&
            Object.keys(res.detailJawaban).length > 0
          ) {
            const recalc = recalculateResultWithManualAnswers(
              { ...res, previewImage: '' },
              res.detailJawaban,
              matchedExam
            );
            const { previewImage: _omit, ...stored } = recalc;
            void _omit;
            nextHasilMap[pKey] = {
              ...stored,
              // Pertahankan examId bundel jika lintas kelas, namun pakai examId baru jika kelasnya sama
              examId:
                normalizeExamMatchText(res.kelas || bundle.kelas) ===
                normalizeExamMatchText(matchedExam.kelas)
                  ? matchedExam.id
                  : res.examId || matchedExam.id,
            };
            bundleModified = true;
            recalculatedStudents++;
          } else {
            nextHasilMap[pKey] = res;
          }
        }

        if (bundleModified) {
          bundle.hasilMap = nextHasilMap;
          pendingBundleIdsRef.current.add(bId);
          touchedBundles++;
        }
      }

      if (touchedBundles > 0) {
        rebuildResultsFromBundles();
        setPendingSyncCount(pendingBundleIdsRef.current.size);
        await flushPendingResultBundles();
      }

      return { touchedBundles, recalculatedStudents };
    },
    [rebuildResultsFromBundles, flushPendingResultBundles]
  );

  // Pastikan antrean tersimpan otomatis saat berpindah tab atau menutup scanner
  useEffect(() => {
    if (pendingBundleIdsRef.current.size > 0) {
      flushPendingResultBundles();
    }
  }, [tab, scannerFullscreenOpen, flushPendingResultBundles]);

  function showNotification(text: string, type: 'success' | 'warning' = 'success') {
    setBanner({ text, type });
    setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }

  function handleExportExamsBackup() {
    const source = exams.length > 0 ? exams : loadCachedExams();
    if (source.length === 0) {
      showNotification('Belum ada paket ujian untuk di-backup.', 'warning');
      return;
    }
    const payload = {
      app: 'EvalScan LJK',
      exportedAt: new Date().toISOString(),
      exams: source,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_Paket_Ujian_EvalScan_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotification(`Backup ${source.length} paket ujian berhasil diunduh (.json)!`);
  }

  async function handleImportExamsBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { exams?: Exam[] } | Exam[];
      const rawList = Array.isArray(parsed) ? parsed : parsed?.exams;
      if (!Array.isArray(rawList) || rawList.length === 0) {
        showNotification('File backup tidak berisi paket ujian yang valid.', 'warning');
        return;
      }
      const validList = rawList.filter(
        (ex) => ex && ex.mapel && ex.kelas && ex.kunciJawaban && Object.keys(ex.kunciJawaban).length > 0
      );
      if (validList.length === 0) {
        showNotification('Tidak ada paket ujian valid ditemukan di file backup.', 'warning');
        return;
      }

      const normalizedList: Exam[] = [];
      const CHUNK = 200;
      for (let i = 0; i < validList.length; i += CHUNK) {
        const chunk = validList.slice(i, i + CHUNK);
        const batch = writeBatch(db);
        for (const ex of chunk) {
          const { id: cleanId, payload } = sanitizeExamForCloud(ex, activeOwnerId);
          batch.set(doc(db, 'exams', cleanId), payload);
          normalizedList.push({
            id: cleanId,
            namaUjian: payload.namaUjian,
            mapel: payload.mapel,
            kelas: payload.kelas,
            jumlahSoal: payload.jumlahSoal,
            kapasitasLjk: payload.kapasitasLjk,
            kunciJawaban: payload.kunciJawaban,
          });
        }
        await batch.commit();
      }

      setExams((prev) => {
        const map = new Map<string, Exam>(prev.map((item) => [item.id, item]));
        for (const item of normalizedList) {
          map.set(item.id, item);
          pendingCloudExamsRef.current.delete(item.id);
        }
        savePendingCloudExams(pendingCloudExamsRef.current);
        const next = sortExamsChronologically(Array.from(map.values()));
        saveCachedExams(next);
        return next;
      });
      setSelectedExamId(normalizedList[0].id);
      const { recalculatedStudents } = await recalculateAndSyncResultsForExams(normalizedList);
      showNotification(
        `Berhasil memulihkan ${normalizedList.length} paket ujian ke Cloud Firebase & semua perangkat${
          recalculatedStudents > 0
            ? ` (${recalculatedStudents} nilai siswa otomatis menyesuaikan bobot)!`
            : '!'
        }`
      );
    } catch {
      showNotification('Gagal membaca file backup (.json). Pastikan format file benar.', 'warning');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  }

  async function handleForceSyncExamsToCloud() {
    setLoading(true);
    try {
      const localList = exams.length > 0 ? exams : loadCachedExams();
      const serverSnap = await getDocs(
        query(collection(db, 'exams'), where('schoolId', '==', SCHOOL_ID))
      );
      const serverExams: Exam[] = serverSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Exam, 'id'>),
      }));
      const serverIds = new Set(serverExams.map((e) => e.id));
      const missingInCloud = localList.filter(
        (ex) => ex && ex.id && ex.mapel && ex.kelas && ex.kunciJawaban && !serverIds.has(ex.id)
      );

      if (missingInCloud.length > 0) {
        const CHUNK = 200;
        for (let i = 0; i < missingInCloud.length; i += CHUNK) {
          const chunk = missingInCloud.slice(i, i + CHUNK);
          const batch = writeBatch(db);
          for (const ex of chunk) {
            const { id: cleanId, payload } = sanitizeExamForCloud(ex, activeOwnerId);
            batch.set(doc(db, 'exams', cleanId), payload);
          }
          await batch.commit();
        }
        const merged = [...serverExams, ...missingInCloud];
        setExams(merged);
        saveCachedExams(merged);
        showNotification(
          `Berhasil menyinkronkan ${missingInCloud.length} paket ujian ke Cloud Firebase!`
        );
      } else if (serverExams.length > 0) {
        setExams(serverExams);
        saveCachedExams(serverExams);
        showNotification(`Sinkronisasi selesai: ${serverExams.length} paket ujian aktif di Cloud Firebase.`);
      } else {
        showNotification(
          'Saat ini belum ada paket ujian di Cloud Firebase maupun cache perangkat ini. Silakan buat paket baru atau impor file Backup (.json).',
          'warning'
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'exams');
      showNotification('Gagal menyinkronkan ke Cloud Firebase. Periksa koneksi internet.', 'warning');
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateAsasGanjil62Packages() {
    setLoading(true);
    try {
      const presetExams = buildAsasGanjil62Exams();
      const existingById = new Set(exams.map((e) => e.id));
      const existingByPair = new Set(
        exams.map(
          (e) =>
            `${(e.kelas || '').trim().toLowerCase()}::${(e.mapel || '').trim().toLowerCase()}`
        )
      );
      const toCreate = presetExams.filter((ex) => {
        const pairKey = `${ex.kelas.trim().toLowerCase()}::${ex.mapel.trim().toLowerCase()}`;
        return !existingById.has(ex.id) && !existingByPair.has(pairKey);
      });

      if (toCreate.length === 0) {
        showNotification('Seluruh 62 paket bank soal ASAS Ganjil 2026/2027 sudah lengkap tersedia!');
        return;
      }

      for (const ex of toCreate) {
        pendingCloudExamsRef.current.set(ex.id, ex);
        explicitlyDeletedExamIdsRef.current.delete(ex.id);
      }
      savePendingCloudExams(pendingCloudExamsRef.current);

      const batch = writeBatch(db);
      for (const ex of toCreate) {
        const { id: cleanId, payload } = sanitizeExamForCloud(ex, activeOwnerId);
        batch.set(doc(db, 'exams', cleanId), payload);
      }
      await batch.commit();

      for (const ex of toCreate) {
        pendingCloudExamsRef.current.delete(ex.id);
      }
      savePendingCloudExams(pendingCloudExamsRef.current);

      const merged = sortExamsChronologically([...exams, ...toCreate]);
      setExams(merged);
      saveCachedExams(merged);
      if ((!selectedExamId || !merged.some((e) => e.id === selectedExamId)) && merged[0]) {
        setSelectedExamId(merged[0].id);
      }
      showNotification(
        `Berhasil menambahkan ${toCreate.length} paket bank soal ASAS Ganjil 2026/2027 ke Cloud Firebase tanpa menimpa soal yang sudah ada! Total kini ${merged.length} paket.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'exams');
      showNotification(
        'Sebagian paket tersimpan di perangkat dan akan otomatis disinkronkan saat koneksi ke Cloud stabil.',
        'warning'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Ref pencegah auto-recovery berulang & pelindung paket soal agar tidak pernah hilang
  const didAutoSyncRostersRef = useRef(false);
  const didHydrateLegacyStudentsRef = useRef(false);
  const didAutoSyncExamsRef = useRef(false);
  const isRecoveringExamsRef = useRef(false);
  const didAutoSyncResultsRef = useRef(false);
  const pendingCloudExamsRef = useRef<Map<string, Exam>>(loadPendingCloudExams());
  const explicitlyDeletedExamIdsRef = useRef<Set<string>>(new Set());

  // Real-time Firestore listeners dengan Bundel Kelas (/class_rosters, /subjects, /exams, /class_results)
  // AMAN: Tidak pernah menghapus data otomatis saat dibuka di browser/Gmail baru!
  useEffect(() => {
    if (!authReady) return;

    const rostersQuery = query(
      collection(db, 'class_rosters'),
      where('schoolId', '==', SCHOOL_ID)
    );
    const unsubRosters = onSnapshot(
      rostersQuery,
      { includeMetadataChanges: true },
      (snap) => {
        for (const change of snap.docChanges()) {
          if (change.type === 'removed') {
            rosterBundlesRef.current.delete(change.doc.id);
          } else {
            const data = change.doc.data() as ClassRosterDoc;
            rosterBundlesRef.current.set(change.doc.id, {
              schoolId: data.schoolId || SCHOOL_ID,
              ownerId: data.ownerId || 'public_school',
              kelas: data.kelas,
              siswaMap: data.siswaMap || {},
            });
          }
        }
        rebuildStudentsFromBundles();

        // Sinkronisasi & Pemulihan Otomatis saat snapshot server pertama diterima
        if (!snap.metadata.fromCache && !didAutoSyncRostersRef.current) {
          didAutoSyncRostersRef.current = true;
          const serverIds = new Set(snap.docs.map((d) => d.id));

          // 1. Jika perangkat ini punya roster kelas di cache lokal yang belum ada di Cloud, unggah ulang
          const cachedLocalRosters = loadCachedRosterBundles();
          const missingLocalRosters: Array<[string, ClassRosterDoc]> = [];
          for (const [rId, bundle] of cachedLocalRosters.entries()) {
            const cleanRId = rId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
            const count = Object.keys(bundle.siswaMap || {}).length;
            if (!serverIds.has(cleanRId) && bundle.kelas && count > 0) {
              missingLocalRosters.push([cleanRId, bundle]);
              rosterBundlesRef.current.set(cleanRId, bundle);
            }
          }
          if (missingLocalRosters.length > 0) {
            rebuildStudentsFromBundles();
            const batch = writeBatch(db);
            for (const [rId, bundle] of missingLocalRosters) {
              const trimmedMap: Record<string, Student> = {};
              for (const [k, st] of Object.entries(bundle.siswaMap || {}).slice(0, 120)) {
                trimmedMap[k] = st;
              }
              batch.set(doc(db, 'class_rosters', rId), {
                schoolId: SCHOOL_ID,
                ownerId: activeOwnerId,
                kelas: bundle.kelas.trim().slice(0, 50),
                siswaMap: trimmedMap,
                updatedAt: serverTimestamp(),
              });
            }
            batch.commit().catch((err) =>
              handleFirestoreError(err, OperationType.WRITE, 'class_rosters')
            );
          }

          // 2. Pulihkan otomatis kelas yang hilang dari koleksi /students ke /class_rosters (Kelas 10, 11, 12)
          if (rosterBundlesRef.current.size < 10 && !didHydrateLegacyStudentsRef.current) {
            didHydrateLegacyStudentsRef.current = true;
            getDocs(
              query(collection(db, 'students'), where('schoolId', '==', SCHOOL_ID))
            )
              .then((legacySnap) => {
                if (legacySnap.empty) return;
                const grouped = new Map<string, Record<string, Student>>();
                for (const d of legacySnap.docs) {
                  const s = d.data() as Omit<Student, 'id'>;
                  const cleanKls = (s.kelas || '').trim().slice(0, 50);
                  const cleanNama = (s.nama || '').trim().slice(0, 120);
                  const cleanPres = (s.presensi || '01').trim().padStart(2, '0').slice(0, 20);
                  if (!cleanKls || !cleanNama) continue;
                  const existingMap = grouped.get(cleanKls) || {};
                  if (Object.keys(existingMap).length < 120) {
                    existingMap[cleanPres] = {
                      id: d.id,
                      presensi: cleanPres,
                      nama: cleanNama,
                      kelas: cleanKls,
                    };
                    grouped.set(cleanKls, existingMap);
                  }
                }

                const toWrite: Array<[string, ClassRosterDoc]> = [];
                for (const [kls, siswaMap] of grouped.entries()) {
                  const rId = getRosterDocId(kls);
                  const existingBundle = rosterBundlesRef.current.get(rId);
                  const existingCount = Object.keys(existingBundle?.siswaMap || {}).length;
                  if (!existingBundle || Object.keys(siswaMap).length > existingCount) {
                    const mergedDoc: ClassRosterDoc = {
                      schoolId: SCHOOL_ID,
                      ownerId: activeOwnerId,
                      kelas: kls,
                      siswaMap,
                    };
                    rosterBundlesRef.current.set(rId, mergedDoc);
                    toWrite.push([rId, mergedDoc]);
                  }
                }

                if (toWrite.length > 0) {
                  rebuildStudentsFromBundles();
                  const batch = writeBatch(db);
                  for (const [rId, rDoc] of toWrite) {
                    batch.set(doc(db, 'class_rosters', rId), {
                      schoolId: SCHOOL_ID,
                      ownerId: activeOwnerId,
                      kelas: rDoc.kelas,
                      siswaMap: rDoc.siswaMap,
                      updatedAt: serverTimestamp(),
                    });
                  }
                  batch.commit().catch((err) =>
                    handleFirestoreError(err, OperationType.WRITE, 'class_rosters')
                  );
                }
              })
              .catch((err) =>
                handleFirestoreError(err, OperationType.LIST, 'students')
              );
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'class_rosters')
    );

    const subjectsQuery = query(
      collection(db, 'subjects'),
      where('schoolId', '==', SCHOOL_ID)
    );
    const unsubSubjects = onSnapshot(
      subjectsQuery,
      { includeMetadataChanges: false },
      (snap) => {
        setDbSubjects((prev) => {
          const map = new Map<string, Subject>(prev.map((item) => [item.id, item]));
          for (const change of snap.docChanges()) {
            if (change.type === 'removed') {
              map.delete(change.doc.id);
            } else {
              map.set(change.doc.id, {
                id: change.doc.id,
                ...(change.doc.data() as Omit<Subject, 'id'>),
              });
            }
          }
          return Array.from(map.values());
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'subjects')
    );

    const examsQuery = query(
      collection(db, 'exams'),
      where('schoolId', '==', SCHOOL_ID)
    );
    const unsubExams = onSnapshot(
      examsQuery,
      { includeMetadataChanges: true },
      (snap) => {
        const serverExams: Exam[] = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Exam, 'id'>),
          }))
          .filter((ex) => !explicitlyDeletedExamIdsRef.current.has(ex.id));

        const serverIdSet = new Set(serverExams.map((e) => e.id));

        // Bersihkan antrean pending jika server sudah mengonfirmasi dokumennya
        if (!snap.metadata.fromCache && pendingCloudExamsRef.current.size > 0) {
          let pendingChanged = false;
          for (const pendingId of Array.from(pendingCloudExamsRef.current.keys())) {
            if (serverIdSet.has(pendingId)) {
              pendingCloudExamsRef.current.delete(pendingId);
              pendingChanged = true;
            }
          }
          if (pendingChanged) {
            savePendingCloudExams(pendingCloudExamsRef.current);
          }
        }

        // Jika masih ada paket soal yang dibuat lokal/offline dan belum masuk ke server,
        // tetap pertahankan di layar dan unggah ulang otomatis ke Cloud Firebase!
        const pendingMissingInServer = Array.from(pendingCloudExamsRef.current.values()).filter(
          (ex) => !serverIdSet.has(ex.id) && !explicitlyDeletedExamIdsRef.current.has(ex.id)
        );

        if (!snap.metadata.fromCache && pendingMissingInServer.length > 0 && !isRecoveringExamsRef.current) {
          isRecoveringExamsRef.current = true;
          const mergedWithPending = sortExamsChronologically([
            ...serverExams,
            ...pendingMissingInServer,
          ]);
          setExams(mergedWithPending);
          saveCachedExams(mergedWithPending);
          (async () => {
            try {
              const CHUNK = 200;
              for (let i = 0; i < pendingMissingInServer.length; i += CHUNK) {
                const chunk = pendingMissingInServer.slice(i, i + CHUNK);
                const batch = writeBatch(db);
                for (const ex of chunk) {
                  const { id: cleanId, payload } = sanitizeExamForCloud(ex, activeOwnerId);
                  batch.set(doc(db, 'exams', cleanId), payload);
                }
                await batch.commit();
                for (const ex of chunk) {
                  pendingCloudExamsRef.current.delete(ex.id);
                }
                savePendingCloudExams(pendingCloudExamsRef.current);
              }
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, 'exams');
            } finally {
              isRecoveringExamsRef.current = false;
            }
          })();
          return;
        }

        // Jika snapshot server pertama kosong (atau kehilangan mayoritas paket)
        // namun browser ini masih menyimpan cache paket ujian lokal, pulihkan otomatis paket yang hilang ke Cloud Firebase!
        if (!snap.metadata.fromCache && !didAutoSyncExamsRef.current) {
          didAutoSyncExamsRef.current = true;
          const cachedLocal = loadCachedExams().filter(
            (ex) =>
              ex &&
              ex.id &&
              ex.mapel &&
              ex.kelas &&
              ex.kunciJawaban &&
              !explicitlyDeletedExamIdsRef.current.has(ex.id)
          );
          const missingInCloud = cachedLocal.filter((ex) => !serverIdSet.has(ex.id));
          const shouldRecoverMissing =
            missingInCloud.length > 0 &&
            (serverExams.length === 0 || (cachedLocal.length >= 5 && serverExams.length <= 2));

          if (shouldRecoverMissing) {
            isRecoveringExamsRef.current = true;
            const mergedExams = sortExamsChronologically([...serverExams, ...missingInCloud]);
            setExams(mergedExams);
            saveCachedExams(mergedExams);
            setSelectedExamId((curr) =>
              mergedExams.some((e) => e.id === curr) ? curr : mergedExams[0]?.id || ''
            );

            (async () => {
              try {
                const CHUNK = 200;
                for (let i = 0; i < missingInCloud.length; i += CHUNK) {
                  const chunk = missingInCloud.slice(i, i + CHUNK);
                  const batch = writeBatch(db);
                  for (const ex of chunk) {
                    const { id: cleanId, payload } = sanitizeExamForCloud(ex, activeOwnerId);
                    batch.set(doc(db, 'exams', cleanId), payload);
                  }
                  await batch.commit();
                }
                showNotification(
                  `Berhasil menyinkronkan ulang ${missingInCloud.length} paket ujian ke Cloud Firebase!`
                );
              } catch (err) {
                handleFirestoreError(err, OperationType.WRITE, 'exams');
              } finally {
                isRecoveringExamsRef.current = false;
              }
            })();
            return;
          }
        }

        // Jangan timpa state saat pemulihan paket ujian ke Cloud masih berlangsung
        if (isRecoveringExamsRef.current && serverExams.length === 0) {
          return;
        }

        // Jika server belum selesai sync (fromCache) dan kosong, pertahankan cache lokal sementara
        if (snap.metadata.fromCache && serverExams.length === 0) {
          return;
        }

        const finalMerged = sortExamsChronologically([
          ...serverExams,
          ...pendingMissingInServer,
        ]);
        setExams(finalMerged);
        saveCachedExams(finalMerged);
        setSelectedExamId((curr) =>
          finalMerged.some((e) => e.id === curr) ? curr : finalMerged[0]?.id || ''
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'exams')
    );

    const classResultsQuery = query(
      collection(db, 'class_results'),
      where('schoolId', '==', SCHOOL_ID)
    );
    const unsubClassResults = onSnapshot(
      classResultsQuery,
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.metadata.fromCache && !didAutoSyncResultsRef.current) {
          didAutoSyncResultsRef.current = true;
          if (snap.docs.length === 0) {
            const cachedResults = loadCachedResultBundles();
            if (cachedResults.size > 0) {
              const batch = writeBatch(db);
              let count = 0;
              for (const [bId, bundle] of cachedResults.entries()) {
                const cleanBId = bId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
                if (!bundle.examId || !bundle.kelas || !bundle.mapel) continue;
                resultBundlesRef.current.set(cleanBId, bundle);
                const trimmedHasil: Record<string, StoredStudentResult> = {};
                for (const [k, v] of Object.entries(bundle.hasilMap || {}).slice(0, 120)) {
                  trimmedHasil[k] = v;
                }
                batch.set(doc(db, 'class_results', cleanBId), {
                  schoolId: SCHOOL_ID,
                  ownerId: activeOwnerId,
                  examId: bundle.examId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120),
                  kelas: bundle.kelas.trim().slice(0, 50),
                  mapel: bundle.mapel.trim().slice(0, 100),
                  hasilMap: trimmedHasil,
                  updatedAt: serverTimestamp(),
                });
                count++;
              }
              if (count > 0) {
                rebuildResultsFromBundles();
                batch.commit().catch((err) =>
                  handleFirestoreError(err, OperationType.WRITE, 'class_results')
                );
                return;
              }
            }
          }
        }

        if (snap.metadata.fromCache && snap.docs.length === 0) {
          return;
        }

        for (const change of snap.docChanges()) {
          if (change.type === 'removed') {
            resultBundlesRef.current.delete(change.doc.id);
          } else {
            const serverBundle = change.doc.data() as ClassResultBundleDoc;
            const localBundle = resultBundlesRef.current.get(change.doc.id);
            const hasLocalUncommitted =
              pendingBundleIdsRef.current.has(change.doc.id) ||
              inFlightBundleIdsRef.current.has(change.doc.id);
            const mergedHasilMap =
              hasLocalUncommitted && localBundle
                ? { ...(serverBundle.hasilMap || {}), ...localBundle.hasilMap }
                : serverBundle.hasilMap || {};
            resultBundlesRef.current.set(change.doc.id, {
              schoolId: serverBundle.schoolId || SCHOOL_ID,
              ownerId: serverBundle.ownerId || 'public_school',
              examId: serverBundle.examId,
              kelas: serverBundle.kelas,
              mapel: serverBundle.mapel,
              hasilMap: mergedHasilMap,
            });
          }
        }
        rebuildResultsFromBundles();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'class_results')
    );

    return () => {
      unsubRosters();
      unsubSubjects();
      unsubExams();
      unsubClassResults();
    };
  }, [authReady, activeOwnerId, rebuildStudentsFromBundles, rebuildResultsFromBundles]);

  const selectedExam: Exam | null =
    exams.find((e) => e.id === selectedExamId) || exams[0] || null;
  const scannerActiveExam: Exam = selectedExam || DEFAULT_STARTER_EXAM;
  const uniqueClasses = Array.from(new Set(students.map((s) => s.kelas))).sort();

  const allClassOptions = React.useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (s.kelas) set.add(s.kelas);
    });
    exams.forEach((e) => {
      if (e.kelas) set.add(e.kelas);
    });
    results.forEach((r) => {
      if (r.kelas) set.add(r.kelas);
    });
    if (set.size === 0) {
      return ['Kelas 10'];
    }
    return Array.from(set).sort();
  }, [students, exams, results]);

  const guruSubjectsByJenjang = React.useMemo(
    () => allSubjects.filter((s) => isSubjectMatchingJenjang(s, jenjangGuruFilter)),
    [allSubjects, jenjangGuruFilter]
  );

  useEffect(() => {
    if (guruSubjectsByJenjang.length > 0) {
      if (!guruSubjectsByJenjang.some((s) => s.namaMapel === mapelGuru)) {
        setMapelGuru(guruSubjectsByJenjang[0].namaMapel);
      }
    }
  }, [guruSubjectsByJenjang, mapelGuru]);

  useEffect(() => {
    if (selectedExam?.kelas) {
      setScanKelasFilter(selectedExam.kelas);
    }
  }, [selectedExam?.id, selectedExam?.kelas]);

  // LOGIN ADMIN (sahidin30@gmail.com / 123456)
  function handleAdminLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = adminEmailInput.trim().toLowerCase();
    const cleanPass = adminPasswordInput.trim();

    if (cleanEmail === ADMIN_EMAIL && cleanPass === ADMIN_PASSWORD) {
      setIsAdminLoggedIn(true);
      sessionStorage.setItem('evalscan_admin_auth', 'true');
      setRoleMode('operator');
      setTab('master');
      setShowAdminLoginModal(false);
      setAdminPasswordInput('');
      setAdminLoginError('');
      showNotification('Login Admin berhasil! Anda kini berada di halaman Master Data.');
    } else {
      setAdminLoginError('Email atau password Admin salah. Gunakan email Admin yang terdaftar.');
    }
  }

  function handleAdminLogout() {
    setIsAdminLoggedIn(false);
    sessionStorage.removeItem('evalscan_admin_auth');
    setRoleMode('guru');
    setTab('ujian');
    showNotification('Keluar dari Mode Admin. Kembali ke Mode Guru (Tanpa Login).');
  }

  function handleRequestAdminMode() {
    if (isAdminLoggedIn) {
      setRoleMode('operator');
      setTab('master');
    } else {
      setAdminLoginError('');
      setShowAdminLoginModal(true);
    }
  }

  async function saveNewSubjectRecord(
    namaMapelInput: string,
    kodeInput?: string,
    jenjangInput?: string
  ) {
    const cleanNama = namaMapelInput.trim().slice(0, 100);
    if (!cleanNama) return null;

    const existing = allSubjects.find(
      (s) => s.namaMapel.toLowerCase() === cleanNama.toLowerCase()
    );
    if (existing && !kodeInput) {
      return existing.namaMapel;
    }

    const cleanKode = (
      kodeInput?.trim() ||
      cleanNama
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 6) ||
      cleanNama.slice(0, 4)
    )
      .toUpperCase()
      .slice(0, 20);
    const cleanJenjang = (
      jenjangInput && jenjangInput !== 'SEMUA' ? jenjangInput : 'Kelas 10, 11 & 12'
    ).slice(0, 40);

    const subId =
      existing?.id ||
      `sub_custom_${cleanKode.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36)}`;

    const newSubObj: Subject = {
      id: subId,
      kode: cleanKode,
      namaMapel: cleanNama,
      jenjang: cleanJenjang,
      defaultSoal: 40,
    };

    setDbSubjects((prev) => {
      const filtered = prev.filter((item) => item.id !== subId);
      return [...filtered, newSubObj];
    });

    setDoc(doc(db, 'subjects', subId), {
      schoolId: SCHOOL_ID,
      ownerId: activeOwnerId,
      kode: cleanKode,
      namaMapel: cleanNama,
      jenjang: cleanJenjang,
      defaultSoal: 40,
      createdAt: serverTimestamp(),
    }).catch((error) => {
      handleFirestoreError(error, OperationType.CREATE, 'subjects');
    });

    return cleanNama;
  }

  async function handleAddSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newNamaMapel.trim()) {
      showNotification('Masukkan nama mata pelajaran baru.', 'warning');
      return;
    }
    setLoading(true);
    try {
      const savedName = await saveNewSubjectRecord(
        newNamaMapel,
        newKodeMapel || newNamaMapel.slice(0, 4),
        newJenjangMapel
      );
      if (savedName) {
        setMapelGuru(savedName);
        setNewKodeMapel('');
        setNewNamaMapel('');
        showNotification(
          `Mata pelajaran "${savedName}" (${newJenjangMapel}) berhasil ditambahkan!`
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'subjects');
    } finally {
      setLoading(false);
    }
  }

  function handleStartEditSubject(sub: Subject) {
    setEditingSubjectId(sub.id);
    setEditKodeMapel(sub.kode);
    setEditNamaMapel(sub.namaMapel);
    setEditJenjangMapel(sub.jenjang || 'Kelas 10, 11 & 12');
  }

  async function handleSaveEditSubject(sub: Subject) {
    const cleanNama = editNamaMapel.trim().slice(0, 100);
    const cleanKode = (editKodeMapel.trim() || sub.kode).toUpperCase().slice(0, 20);
    const cleanJenjang = (editJenjangMapel || 'Kelas 10, 11 & 12').slice(0, 40);
    if (!cleanNama) {
      showNotification('Nama mata pelajaran tidak boleh kosong.', 'warning');
      return;
    }

    setLoading(true);
    try {
      await setDoc(doc(db, 'subjects', sub.id), {
        schoolId: SCHOOL_ID,
        ownerId: activeOwnerId,
        kode: cleanKode,
        namaMapel: cleanNama,
        jenjang: cleanJenjang,
        defaultSoal: 40,
        createdAt: serverTimestamp(),
      });

      const updatedSub: Subject = {
        id: sub.id,
        kode: cleanKode,
        namaMapel: cleanNama,
        jenjang: cleanJenjang,
        defaultSoal: 40,
      };
      setDbSubjects((prev) => [...prev.filter((item) => item.id !== sub.id), updatedSub]);

      if (mapelGuru === sub.namaMapel) setMapelGuru(cleanNama);
      setEditingSubjectId(null);
      showNotification(
        `Mata pelajaran berhasil diperbarui menjadi "${cleanNama} (${cleanKode}) — ${cleanJenjang}".`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `subjects/${sub.id}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteSubject(sub: Subject) {
    const isBuiltIn = INDONESIAN_SUBJECTS.some((b) => b.id === sub.id);
    setLoading(true);
    try {
      if (isBuiltIn) {
        await setDoc(doc(db, 'subjects', sub.id), {
          schoolId: SCHOOL_ID,
          ownerId: activeOwnerId,
          kode: sub.kode,
          namaMapel: sub.namaMapel,
          jenjang: sub.jenjang || 'Kelas 10, 11 & 12',
          defaultSoal: 0,
          createdAt: serverTimestamp(),
        });
        setDbSubjects((prev) => [
          ...prev.filter((item) => item.id !== sub.id),
          { ...sub, defaultSoal: 0 },
        ]);
      } else {
        await deleteDoc(doc(db, 'subjects', sub.id));
        setDbSubjects((prev) => prev.filter((item) => item.id !== sub.id));
      }
      if (editingSubjectId === sub.id) {
        setEditingSubjectId(null);
      }
      showNotification(`Mata pelajaran "${sub.namaMapel}" telah dihapus dari daftar.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `subjects/${sub.id}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleRestoreDefaultSubjects() {
    const deletedDocs = dbSubjects.filter((s) => s.defaultSoal === 0);
    if (deletedDocs.length === 0) {
      showNotification('Seluruh mata pelajaran nasional sudah aktif.');
      return;
    }
    setLoading(true);
    try {
      const batch = writeBatch(db);
      for (const d of deletedDocs) {
        batch.delete(doc(db, 'subjects', d.id));
      }
      await batch.commit();
      const deletedIds = new Set(deletedDocs.map((d) => d.id));
      setDbSubjects((prev) => prev.filter((item) => !deletedIds.has(item.id)));
      showNotification(`${deletedDocs.length} mata pelajaran nasional berhasil dipulihkan.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'subjects');
    } finally {
      setLoading(false);
    }
  }

  // ADMIN: Import Siswa dari Excel (1 Dokumen = 1 Kelas Penuh via /class_rosters)
  async function handleImportStudents(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const parsed = await parseStudentsExcel(file);
      if (parsed.length === 0) {
        showNotification('File Excel kosong atau format kolom tidak sesuai.', 'warning');
        return;
      }

      const touchedRosterIds = new Set<string>();
      let importedCount = 0;

      for (const s of parsed) {
        const cleanPresensi = s.presensi.trim().padStart(2, '0').slice(0, 20);
        const cleanNama = s.nama.trim().slice(0, 120);
        const cleanKelas = s.kelas.trim().slice(0, 50);
        const rosterId = getRosterDocId(cleanKelas);
        const deterministicId = `stu_${cleanKelas.replace(/[^a-zA-Z0-9]/g, '_')}_${cleanPresensi.replace(/[^a-zA-Z0-9]/g, '_')}`;

        const existingBundle = rosterBundlesRef.current.get(rosterId) || {
          schoolId: SCHOOL_ID,
          ownerId: activeOwnerId,
          kelas: cleanKelas,
          siswaMap: {},
        };

        if (Object.keys(existingBundle.siswaMap).length < 115) {
          existingBundle.siswaMap[cleanPresensi] = {
            id: deterministicId,
            presensi: cleanPresensi,
            nama: cleanNama,
            kelas: cleanKelas,
          };
          rosterBundlesRef.current.set(rosterId, existingBundle);
          touchedRosterIds.add(rosterId);
          importedCount++;
        }
      }

      const batch = writeBatch(db);
      for (const rId of touchedRosterIds) {
        const bundle = rosterBundlesRef.current.get(rId);
        if (bundle) {
          batch.set(doc(db, 'class_rosters', rId), {
            schoolId: SCHOOL_ID,
            ownerId: activeOwnerId,
            kelas: bundle.kelas,
            siswaMap: bundle.siswaMap,
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      rebuildStudentsFromBundles();
      showNotification(
        `${importedCount} siswa dari ${touchedRosterIds.size} kelas berhasil diimpor hanya dengan ${touchedRosterIds.size} dokumen kelas (Hemat 97% Kuota)!`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'class_rosters');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  }

  async function handleAddStudentManual(e: React.FormEvent) {
    e.preventDefault();
    if (!newNama.trim() || !newKelas.trim()) {
      showNotification('Mohon lengkapi nama dan kelas siswa.', 'warning');
      return;
    }
    const cleanKelas = newKelas.trim().slice(0, 50);
    const rosterId = getRosterDocId(cleanKelas);
    const existingBundle = rosterBundlesRef.current.get(rosterId) || {
      schoolId: SCHOOL_ID,
      ownerId: activeOwnerId,
      kelas: cleanKelas,
      siswaMap: {},
    };

    const classStudentCount = Object.keys(existingBundle.siswaMap).length;
    const cleanPresensi = (newPresensi.trim() || String(classStudentCount + 1))
      .padStart(2, '0')
      .slice(0, 20);
    const cleanNama = newNama.trim().slice(0, 120);
    const deterministicId = `stu_${cleanKelas.replace(/[^a-zA-Z0-9]/g, '_')}_${cleanPresensi.replace(/[^a-zA-Z0-9]/g, '_')}`;

    const updatedSiswaMap: Record<string, Student> = {
      ...existingBundle.siswaMap,
      [cleanPresensi]: {
        id: deterministicId,
        presensi: cleanPresensi,
        nama: cleanNama,
        kelas: cleanKelas,
      },
    };

    setLoading(true);
    try {
      await setDoc(doc(db, 'class_rosters', rosterId), {
        schoolId: SCHOOL_ID,
        ownerId: activeOwnerId,
        kelas: cleanKelas,
        siswaMap: updatedSiswaMap,
        updatedAt: serverTimestamp(),
      });

      rosterBundlesRef.current.set(rosterId, {
        schoolId: SCHOOL_ID,
        ownerId: activeOwnerId,
        kelas: cleanKelas,
        siswaMap: updatedSiswaMap,
      });
      rebuildStudentsFromBundles();
      setNewPresensi('');
      setNewNama('');
      showNotification(`Siswa ${cleanNama} (${cleanKelas}) berhasil disimpan ke bundel kelas.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `class_rosters/${rosterId}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteStudent(id: string) {
    const target = students.find((s) => s.id === id);
    if (!target) return;
    const rosterId = getRosterDocId(target.kelas);
    const bundle = rosterBundlesRef.current.get(rosterId);
    if (!bundle) return;

    const updatedSiswaMap = { ...bundle.siswaMap };
    delete updatedSiswaMap[target.presensi];

    try {
      if (Object.keys(updatedSiswaMap).length === 0) {
        await deleteDoc(doc(db, 'class_rosters', rosterId));
        rosterBundlesRef.current.delete(rosterId);
      } else {
        await setDoc(doc(db, 'class_rosters', rosterId), {
          schoolId: SCHOOL_ID,
          ownerId: activeOwnerId,
          kelas: bundle.kelas,
          siswaMap: updatedSiswaMap,
          updatedAt: serverTimestamp(),
        });
        rosterBundlesRef.current.set(rosterId, {
          ...bundle,
          siswaMap: updatedSiswaMap,
        });
      }
      rebuildStudentsFromBundles();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `class_rosters/${rosterId}`);
    }
  }

  async function handleDeleteClassStudents(targetKelas: string) {
    const cleanKelas = targetKelas.trim();
    if (!cleanKelas) return;
    const rosterId = getRosterDocId(cleanKelas);
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'class_rosters', rosterId));
      rosterBundlesRef.current.delete(rosterId);
      rebuildStudentsFromBundles();
      setFilterKelasSiswa('SEMUA');
      showNotification(`Seluruh data siswa kelas "${cleanKelas}" telah dihapus.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `class_rosters/${rosterId}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleClearAllStudents() {
    if (rosterBundlesRef.current.size === 0) return;
    setLoading(true);
    try {
      const batch = writeBatch(db);
      for (const rId of rosterBundlesRef.current.keys()) {
        batch.delete(doc(db, 'class_rosters', rId));
      }
      await batch.commit();
      rosterBundlesRef.current.clear();
      setStudents([]);
      setFilterKelasSiswa('SEMUA');
      showNotification('Seluruh daftar siswa kelas telah dikosongkan.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'class_rosters');
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadKeyExcel(
    e: React.ChangeEvent<HTMLInputElement>,
    targetExam?: Exam
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      let parsedExcel: Awaited<ReturnType<typeof parseAnswerKeyExcel>>;
      try {
        parsedExcel = await parseAnswerKeyExcel(file, bobotPG, bobotPGK);
      } catch (parseErr) {
        const msg =
          parseErr instanceof Error
            ? parseErr.message
            : 'File Excel kunci jawaban tidak dapat dibaca. Pastikan format file .xlsx/.xls/.csv valid.';
        showNotification(msg, 'warning');
        return;
      }

      const {
        kunciMap,
        jumlahSoal: total,
        detectedMapel,
        detectedKelas,
        detectedNamaUjian,
      } = parsedExcel;
      if (total < 1 || total > 40) {
        showNotification('Jumlah soal pada Excel harus antara 1 sampai 40 soal.', 'warning');
        return;
      }

      // Jika guru mengunggah Excel langsung dari dalam Modal Paket Ujian tertentu, perbarui langsung paket ujian tersebut
      if (targetExam) {
        const updatedTarget: Exam = {
          ...targetExam,
          jumlahSoal: total,
          kapasitasLjk: DEFAULT_LJK_CAPACITY,
          kunciJawaban: kunciMap,
        };
        await handleUpdateExamKeys(updatedTarget);
        const allKeyItems = Object.values(kunciMap);
        const uploadedPgkCount = allKeyItems.filter(
          (k) => k.type === 'PGK' || k.answers.length > 1
        ).length;
        const sampleMc = allKeyItems.find((k) => k.type !== 'PGK' && k.answers.length <= 1);
        const samplePgk = allKeyItems.find((k) => k.type === 'PGK' || k.answers.length > 1);
        setJumlahSoal(total);
        setJumlahSoalPGK(uploadedPgkCount);
        if (sampleMc?.weight) setBobotPG(sampleMc.weight);
        if (samplePgk?.weight) setBobotPGK(samplePgk.weight);
        const orderedKeys = Array.from({ length: total }, (_, idx) => {
          const k = kunciMap[String(idx + 1)];
          return k ? k.answers.join('') : 'A';
        });
        setKunciText(orderedKeys.join(' '));
        return;
      }

      let activeMapel = detectedMapel || mapelGuru;
      if (detectedMapel) {
        const saved = await saveNewSubjectRecord(
          detectedMapel,
          undefined,
          detectedKelas || jenjangGuruFilter
        );
        if (saved) {
          activeMapel = saved;
          setMapelGuru(saved);
        }
      } else if (isCustomGuruMapel) {
        if (!customGuruMapelText.trim()) {
          showNotification('Mohon ketik nama mata pelajaran terlebih dahulu.', 'warning');
          return;
        }
        const saved = await saveNewSubjectRecord(
          customGuruMapelText,
          undefined,
          jenjangGuruFilter
        );
        if (saved) {
          activeMapel = saved;
          setMapelGuru(saved);
          setIsCustomGuruMapel(false);
          setCustomGuruMapelText('');
        }
      }

      // Kumpulkan seluruh kelas yang dicentang guru (bisa >1 kelas sekaligus)
      const customTypedClasses = customGuruKelasText
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const excelDetectedClasses = (detectedKelas || '')
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      let rawClassList: string[] = [];
      if (selectedKelasList.length > 1) {
        rawClassList = [...selectedKelasList, ...customTypedClasses];
      } else if (excelDetectedClasses.length > 0) {
        rawClassList = [...excelDetectedClasses, ...customTypedClasses];
      } else {
        rawClassList = [
          ...selectedKelasList,
          ...customTypedClasses,
          kelasGuru.trim(),
        ].filter(Boolean);
      }

      const seenLower = new Set<string>();
      const targetClasses: string[] = [];
      for (const k of rawClassList) {
        const cleanK = k.slice(0, 50).trim();
        if (!cleanK) continue;
        const low = cleanK.toLowerCase();
        if (!seenLower.has(low)) {
          seenLower.add(low);
          targetClasses.push(cleanK);
        }
      }
      if (targetClasses.length === 0) {
        targetClasses.push(
          (jenjangGuruFilter !== 'SEMUA'
            ? jenjangGuruFilter
            : uniqueClasses[0] || 'Kelas 10'
          ).slice(0, 50)
        );
      }

      const cleanNamaUjian = (
        detectedNamaUjian ||
        namaUjian.trim() ||
        'Penilaian Sekolah'
      ).slice(0, 120);
      const cleanMapel = (activeMapel || 'Mata Pelajaran').trim().slice(0, 100);

      const createdExams: Exam[] = [];
      const createdIds = new Set<string>();
      const examBatch = writeBatch(db);

      for (const targetKelas of targetClasses) {
        const examDocId = buildExamDocId(cleanMapel, targetKelas);
        const rawExamObj: Exam = {
          id: examDocId,
          namaUjian: cleanNamaUjian,
          mapel: cleanMapel,
          kelas: targetKelas,
          jumlahSoal: total,
          kapasitasLjk: DEFAULT_LJK_CAPACITY,
          kunciJawaban: kunciMap,
        };
        const { id: cleanId, payload } = sanitizeExamForCloud(rawExamObj, activeOwnerId);
        const newExamObj: Exam = {
          id: cleanId,
          namaUjian: payload.namaUjian,
          mapel: payload.mapel,
          kelas: payload.kelas,
          jumlahSoal: payload.jumlahSoal,
          kapasitasLjk: payload.kapasitasLjk,
          kunciJawaban: payload.kunciJawaban,
        };
        createdExams.push(newExamObj);
        createdIds.add(cleanId);
        pendingCloudExamsRef.current.set(cleanId, newExamObj);
        explicitlyDeletedExamIdsRef.current.delete(cleanId);

        examBatch.set(doc(db, 'exams', cleanId), payload);
      }

      savePendingCloudExams(pendingCloudExamsRef.current);
      setExams((prev) => {
        const next = sortExamsChronologically([
          ...createdExams,
          ...prev.filter((item) => !createdIds.has(item.id)),
        ]);
        saveCachedExams(next);
        return next;
      });
      setSelectedExamId(createdExams[0].id);
      setKelasGuru(targetClasses[0]);
      setSelectedKelasList(targetClasses);
      setNamaUjian(cleanNamaUjian);
      setJumlahSoal(total);
      const allKeyItems = Object.values(kunciMap);
      const uploadedPgkCount = allKeyItems.filter(
        (k) => k.type === 'PGK' || k.answers.length > 1
      ).length;
      const sampleMc = allKeyItems.find((k) => k.type !== 'PGK' && k.answers.length <= 1);
      const samplePgk = allKeyItems.find((k) => k.type === 'PGK' || k.answers.length > 1);
      setJumlahSoalPGK(uploadedPgkCount);
      if (sampleMc?.weight) setBobotPG(sampleMc.weight);
      if (samplePgk?.weight) setBobotPGK(samplePgk.weight);

      const orderedKeys = Array.from({ length: total }, (_, idx) => {
        const k = kunciMap[String(idx + 1)];
        return k ? k.answers.join('') : 'A';
      });
      setKunciText(orderedKeys.join(' '));
      setIsCustomGuruKelas(false);
      setCustomGuruKelasText('');

      const { recalculatedStudents } = await recalculateAndSyncResultsForExams(createdExams);

      try {
        await examBatch.commit();
        for (const ex of createdExams) {
          pendingCloudExamsRef.current.delete(ex.id);
        }
        savePendingCloudExams(pendingCloudExamsRef.current);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'exams');
      }

      const totalMaxWeight = Number(
        allKeyItems.reduce((sum, k) => sum + (k.weight || 0), 0).toFixed(1)
      );
      const recalcSuffix =
        recalculatedStudents > 0
          ? ` · ${recalculatedStudents} nilai siswa otomatis menyesuaikan!`
          : '!';
      showNotification(
        targetClasses.length > 1
          ? `Kunci jawaban LJK ${cleanMapel} otomatis dibuat untuk ${targetClasses.length} kelas sekaligus (${targetClasses.join(', ')}) · Total Skor ${totalMaxWeight}%${recalcSuffix}`
          : `Kunci jawaban LJK ${cleanMapel} (${targetClasses[0]} · ${total - uploadedPgkCount} PG Biasa + ${uploadedPgkCount} PG Kompleks · Total Skor ${totalMaxWeight}%) tersimpan${recalcSuffix}`
      );
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat menyimpan kunci jawaban.';
      showNotification(msg, 'warning');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  }

  async function handleUpdateExamKeys(updatedExam: Exam) {
    const clampedSoal = Math.min(40, Math.max(1, Number(updatedExam.jumlahSoal) || 1));
    const { id: cleanId, payload } = sanitizeExamForCloud(
      {
        ...updatedExam,
        jumlahSoal: clampedSoal,
        kapasitasLjk: updatedExam.kapasitasLjk || DEFAULT_LJK_CAPACITY,
      },
      activeOwnerId
    );
    const cloudSafeExam: Exam = {
      id: cleanId,
      namaUjian: payload.namaUjian,
      mapel: payload.mapel,
      kelas: payload.kelas,
      jumlahSoal: payload.jumlahSoal,
      kapasitasLjk: payload.kapasitasLjk,
      kunciJawaban: payload.kunciJawaban,
    };

    pendingCloudExamsRef.current.set(cleanId, cloudSafeExam);
    explicitlyDeletedExamIdsRef.current.delete(cleanId);
    savePendingCloudExams(pendingCloudExamsRef.current);

    setExams((prev) => {
      const exists = prev.some((item) => item.id === cleanId);
      const next = sortExamsChronologically(
        exists
          ? prev.map((item) => (item.id === cleanId ? cloudSafeExam : item))
          : [cloudSafeExam, ...prev]
      );
      saveCachedExams(next);
      return next;
    });

    const { recalculatedStudents } = await recalculateAndSyncResultsForExams([cloudSafeExam]);

    try {
      await setDoc(doc(db, 'exams', cleanId), payload);
      pendingCloudExamsRef.current.delete(cleanId);
      savePendingCloudExams(pendingCloudExamsRef.current);
      showNotification(
        `Perubahan kunci & bobot ${cloudSafeExam.mapel} (${cloudSafeExam.kelas}) berhasil disimpan permanen ke Cloud Firebase${
          recalculatedStudents > 0
            ? ` & ${recalculatedStudents} nilai siswa otomatis menyesuaikan!`
            : '!'
        }`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `exams/${cleanId}`);
      showNotification(
        `Perubahan kunci & bobot ${cloudSafeExam.mapel} tersimpan aman di perangkat${
          recalculatedStudents > 0
            ? ` (${recalculatedStudents} nilai siswa sudah menyesuaikan)`
            : ''
        } dan akan tersinkron ke Cloud saat koneksi stabil.`,
        'warning'
      );
    }
  }

  async function handleUpdateScanResult(updated: ScanResult) {
    const targetExamId = updated.examId || selectedExam?.id || DEFAULT_STARTER_EXAM.id;
    const targetMapel = (updated.mapel || selectedExam?.mapel || 'Mapel').slice(0, 100);
    const targetKelas = (updated.kelas || selectedExam?.kelas || 'Kelas 10').slice(0, 50);
    const cleanPresensi = (updated.presensi || '01').trim().padStart(2, '0').slice(0, 20);
    const cleanStudentId = (updated.studentId || `stu_${cleanPresensi}`)
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 128);
    const resultDocId =
      updated.id ||
      `res_${targetExamId}_${targetKelas.replace(/[^a-zA-Z0-9]/g, '_')}_${cleanPresensi.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const bundleId = getClassResultBundleId(targetExamId, targetKelas);

    const storedEntry: StoredStudentResult = {
      id: resultDocId,
      examId: targetExamId,
      studentId: cleanStudentId,
      presensi: cleanPresensi,
      nama: (updated.nama || 'Siswa').trim().slice(0, 120),
      kelas: targetKelas,
      mapel: targetMapel,
      benar: updated.benar,
      salah: updated.salah,
      kosong: updated.kosong,
      skor: updated.skor,
      statusRagu: updated.statusRagu,
      detailJawaban: updated.detailJawaban,
    };

    const existingBundle = resultBundlesRef.current.get(bundleId) || {
      schoolId: SCHOOL_ID,
      ownerId: activeOwnerId,
      examId: targetExamId,
      kelas: targetKelas,
      mapel: targetMapel,
      hasilMap: {},
    };

    resultBundlesRef.current.set(bundleId, {
      ...existingBundle,
      ownerId: activeOwnerId,
      examId: targetExamId,
      kelas: targetKelas,
      mapel: targetMapel,
      hasilMap: {
        ...existingBundle.hasilMap,
        [cleanPresensi]: storedEntry,
      },
    });

    rebuildResultsFromBundles();
    setInspectedResult({
      ...storedEntry,
      previewImage: updated.previewImage || previewImagesRef.current.get(resultDocId) || '',
    });

    pendingBundleIdsRef.current.add(bundleId);
    setPendingSyncCount(pendingBundleIdsRef.current.size);
    await flushPendingResultBundles();
    showNotification(
      `Jawaban ${storedEntry.nama} (${targetKelas}) diperbarui · Nilai Akhir: ${storedEntry.skor}!`
    );
  }

  async function handleSaveExamManual() {
    let activeMapel = mapelGuru;
    if (isCustomGuruMapel) {
      if (!customGuruMapelText.trim()) {
        showNotification('Mohon ketik nama mata pelajaran terlebih dahulu.', 'warning');
        return;
      }
      const saved = await saveNewSubjectRecord(
        customGuruMapelText,
        undefined,
        jenjangGuruFilter
      );
      if (saved) {
        activeMapel = saved;
        setMapelGuru(saved);
        setIsCustomGuruMapel(false);
        setCustomGuruMapelText('');
      }
    }

    // Kumpulkan semua kelas yang dicentang (selectedKelasList) maupun yang diketik manual
    const customTypedList = customGuruKelasText
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const rawCandidates = isCustomGuruKelas && customTypedList.length > 0
      ? [...selectedKelasList, ...customTypedList]
      : [...selectedKelasList, ...customTypedList];

    const seenLower = new Set<string>();
    const targetClasses: string[] = [];
    for (const k of rawCandidates) {
      const cleanK = k.slice(0, 50).trim();
      if (!cleanK) continue;
      const low = cleanK.toLowerCase();
      if (!seenLower.has(low)) {
        seenLower.add(low);
        targetClasses.push(cleanK);
      }
    }
    if (targetClasses.length === 0) {
      const fallbackKls = (
        kelasGuru.trim() ||
        (jenjangGuruFilter !== 'SEMUA' ? jenjangGuruFilter : uniqueClasses[0] || 'Kelas 10')
      ).slice(0, 50);
      if (fallbackKls) targetClasses.push(fallbackKls);
    }

    if (targetClasses.length === 0) {
      showNotification('Mohon centang atau isi minimal 1 Kelas terlebih dahulu.', 'warning');
      return;
    }

    const clampedSoal = Math.min(40, Math.max(1, Number(jumlahSoal) || 1));
    const clampedPgkCount = Math.min(
      clampedSoal,
      Math.max(0, Math.round(Number(jumlahSoalPGK) || 0))
    );
    const tokens = kunciText.toUpperCase().split(/[\s,]+/).filter(Boolean);
    const kunciMap: Record<string, QuestionKey> = {};

    const parsedAnswersList: string[][] = [];
    const isPgkFlags: boolean[] = [];

    for (let i = 0; i < clampedSoal; i++) {
      const raw = (tokens[i] || '').replace(/[^A-E]/g, '');
      const answers = Array.from(new Set(raw.split('')));
      parsedAnswersList.push(answers);
      isPgkFlags.push(answers.length > 1);
    }

    // Jika guru mengisi form Jumlah Soal PGK > jumlah kunci multi-huruf yang diketik,
    // tandai sisa soal PGK pada nomor-nomor akhir ujian agar jumlah soal PGK & total bobot 100 tetap akurat
    let currentPgkCount = isPgkFlags.filter(Boolean).length;
    if (currentPgkCount < clampedPgkCount) {
      for (let i = clampedSoal - 1; i >= 0 && currentPgkCount < clampedPgkCount; i--) {
        if (!isPgkFlags[i]) {
          isPgkFlags[i] = true;
          if (parsedAnswersList[i].length === 0) {
            parsedAnswersList[i] = ['A', 'C'];
          }
          currentPgkCount++;
        }
      }
    }

    const safeWeightMC = Math.max(0.05, Number(bobotPG) || 2);
    const safeWeightPGK = Math.max(0.05, Number(bobotPGK) || 6);

    for (let i = 0; i < clampedSoal; i++) {
      const isPgk = isPgkFlags[i];
      const ans =
        parsedAnswersList[i].length > 0
          ? parsedAnswersList[i]
          : isPgk
          ? ['A', 'C']
          : ['A'];
      kunciMap[String(i + 1)] = {
        type: isPgk ? 'PGK' : 'PG',
        answers: ans,
        weight: isPgk ? safeWeightPGK : safeWeightMC,
      };
    }

    const cleanNamaUjian = (namaUjian.trim() || 'Penilaian Sekolah').slice(0, 120);
    const cleanMapel = activeMapel.trim().slice(0, 100);

    const createdExams: Exam[] = [];
    const createdIds = new Set<string>();
    const examBatch = writeBatch(db);

    for (const targetKelas of targetClasses) {
      const examDocId = buildExamDocId(cleanMapel, targetKelas);
      const rawExamObj: Exam = {
        id: examDocId,
        namaUjian: cleanNamaUjian,
        mapel: cleanMapel,
        kelas: targetKelas,
        jumlahSoal: clampedSoal,
        kapasitasLjk: DEFAULT_LJK_CAPACITY,
        kunciJawaban: kunciMap,
      };
      const { id: cleanId, payload } = sanitizeExamForCloud(rawExamObj, activeOwnerId);
      const newExamObj: Exam = {
        id: cleanId,
        namaUjian: payload.namaUjian,
        mapel: payload.mapel,
        kelas: payload.kelas,
        jumlahSoal: payload.jumlahSoal,
        kapasitasLjk: payload.kapasitasLjk,
        kunciJawaban: payload.kunciJawaban,
      };
      createdExams.push(newExamObj);
      createdIds.add(cleanId);
      pendingCloudExamsRef.current.set(cleanId, newExamObj);
      explicitlyDeletedExamIdsRef.current.delete(cleanId);

      examBatch.set(doc(db, 'exams', cleanId), payload);
    }

    savePendingCloudExams(pendingCloudExamsRef.current);
    setExams((prev) => {
      const next = sortExamsChronologically([
        ...createdExams,
        ...prev.filter((item) => !createdIds.has(item.id)),
      ]);
      saveCachedExams(next);
      return next;
    });
    setSelectedExamId(createdExams[0].id);
    setKelasGuru(targetClasses[0]);
    setSelectedKelasList(targetClasses);
    setIsCustomGuruKelas(false);
    setCustomGuruKelasText('');

    const { recalculatedStudents } = await recalculateAndSyncResultsForExams(createdExams);

    try {
      await examBatch.commit();
      for (const ex of createdExams) {
        pendingCloudExamsRef.current.delete(ex.id);
      }
      savePendingCloudExams(pendingCloudExamsRef.current);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'exams');
      showNotification(
        `Paket ${cleanMapel} tersimpan aman di perangkat${
          recalculatedStudents > 0
            ? ` (${recalculatedStudents} nilai siswa sudah menyesuaikan)`
            : ''
        } dan akan tersinkron ke Cloud saat koneksi internet stabil.`,
        'warning'
      );
      return;
    }

    const finalPgkCount = isPgkFlags.filter(Boolean).length;
    const finalMcCount = clampedSoal - finalPgkCount;
    const pctMc = Number((finalMcCount * safeWeightMC).toFixed(1));
    const pctPgk = Number((finalPgkCount * safeWeightPGK).toFixed(1));
    const totalPct = Number((pctMc + pctPgk).toFixed(1));
    const recalcSuffix =
      recalculatedStudents > 0
        ? ` & ${recalculatedStudents} nilai siswa otomatis menyesuaikan!`
        : '!';
    showNotification(
      targetClasses.length > 1
        ? `Paket ujian ${cleanMapel} tersimpan permanen ke Cloud untuk ${targetClasses.length} kelas (${targetClasses.join(', ')}) · ${finalMcCount} PG Biasa [${pctMc}%] + ${finalPgkCount} PG Kompleks [${pctPgk}%] = ${totalPct}%${recalcSuffix}`
        : `Kunci & bobot ${cleanMapel} (${targetClasses[0]} · ${finalMcCount} PG Biasa [${pctMc}%] + ${finalPgkCount} PG Kompleks [${pctPgk}%] = ${totalPct}%) tersimpan permanen ke Cloud${recalcSuffix}`
    );
  }

  async function handleCloneExamToClasses(sourceExam: Exam, targetClassList: string[]) {
    const cleanTargets = Array.from(
      new Set(targetClassList.map((k) => k.trim().slice(0, 50)).filter(Boolean))
    );
    if (cleanTargets.length === 0) return;

    const createdExams: Exam[] = [];
    const createdIds = new Set<string>();
    const batch = writeBatch(db);

    for (const targetKelas of cleanTargets) {
      const examDocId = buildExamDocId(sourceExam.mapel, targetKelas);
      const rawCloned: Exam = {
        ...sourceExam,
        id: examDocId,
        kelas: targetKelas,
      };
      const { id: cleanId, payload } = sanitizeExamForCloud(rawCloned, activeOwnerId);
      const cloned: Exam = {
        id: cleanId,
        namaUjian: payload.namaUjian,
        mapel: payload.mapel,
        kelas: payload.kelas,
        jumlahSoal: payload.jumlahSoal,
        kapasitasLjk: payload.kapasitasLjk,
        kunciJawaban: payload.kunciJawaban,
      };
      createdExams.push(cloned);
      createdIds.add(cleanId);
      pendingCloudExamsRef.current.set(cleanId, cloned);
      explicitlyDeletedExamIdsRef.current.delete(cleanId);

      batch.set(doc(db, 'exams', cleanId), payload);
    }

    savePendingCloudExams(pendingCloudExamsRef.current);
    setExams((prev) => {
      const next = sortExamsChronologically([
        ...createdExams,
        ...prev.filter((item) => !createdIds.has(item.id)),
      ]);
      saveCachedExams(next);
      return next;
    });

    const { recalculatedStudents } = await recalculateAndSyncResultsForExams(createdExams);

    try {
      await batch.commit();
      for (const ex of createdExams) {
        pendingCloudExamsRef.current.delete(ex.id);
      }
      savePendingCloudExams(pendingCloudExamsRef.current);
      showNotification(
        `Paket ujian ${sourceExam.mapel} berhasil disalin permanen ke ${cleanTargets.length} kelas (${cleanTargets.join(', ')})${
          recalculatedStudents > 0
            ? ` & ${recalculatedStudents} nilai siswa otomatis menyesuaikan!`
            : '!'
        }`
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'exams');
    }
  }

  async function handleDeleteExam(id: string) {
    const targetExam = exams.find((e) => e.id === id);
    explicitlyDeletedExamIdsRef.current.add(id);
    pendingCloudExamsRef.current.delete(id);
    savePendingCloudExams(pendingCloudExamsRef.current);
    try {
      localStorage.setItem('evalscan_starter_deleted', 'true');
    } catch {
      // Abaikan error storage
    }

    setExams((prev) => {
      const filtered = prev.filter((e) => e.id !== id);
      saveCachedExams(filtered, true);
      if (selectedExamId === id) {
        setSelectedExamId(filtered[0]?.id || '');
      }
      return filtered;
    });

    // Hapus juga bundel rekap nilai yang terkait dengan paket ujian ini agar bersih
    const relatedBundleIds: string[] = [];
    for (const [bId, bundle] of resultBundlesRef.current.entries()) {
      if (bundle.examId === id) {
        relatedBundleIds.push(bId);
        resultBundlesRef.current.delete(bId);
        pendingBundleIdsRef.current.delete(bId);
      }
    }
    if (relatedBundleIds.length > 0) {
      rebuildResultsFromBundles();
    }

    try {
      await deleteDoc(doc(db, 'exams', id));
      for (const bId of relatedBundleIds) {
        deleteDoc(doc(db, 'class_results', bId)).catch(() => {});
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `exams/${id}`);
    }

    showNotification(
      `Data ujian "${targetExam?.namaUjian || 'Ujian'} - ${targetExam?.mapel || ''}" (${targetExam?.kelas || ''}) beserta rekap nilainya berhasil dihapus.`
    );
  }

  async function handleClearAllExams() {
    try {
      localStorage.setItem('evalscan_starter_deleted', 'true');
    } catch {
      // Abaikan error storage
    }

    const examIdsToDelete = exams.map((e) => e.id);
    for (const exId of examIdsToDelete) {
      explicitlyDeletedExamIdsRef.current.add(exId);
    }
    pendingCloudExamsRef.current.clear();
    savePendingCloudExams(pendingCloudExamsRef.current);
    setExams([]);
    saveCachedExams([], true);
    setSelectedExamId('');

    // Bersihkan juga bundel hasil ujian terkait
    const bundleIdsToDelete = Array.from(resultBundlesRef.current.keys());
    resultBundlesRef.current.clear();
    pendingBundleIdsRef.current.clear();
    rebuildResultsFromBundles();

    setLoading(true);
    try {
      const batch = writeBatch(db);
      for (const exId of examIdsToDelete) {
        batch.delete(doc(db, 'exams', exId));
      }
      for (const bId of bundleIdsToDelete) {
        batch.delete(doc(db, 'class_results', bId));
      }
      await batch.commit();
      showNotification('Seluruh data PAS / Paket Ujian dan rekap nilai terkait berhasil dihapus.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'exams');
    } finally {
      setLoading(false);
    }
  }

  async function handleClearAllResults() {
    const bundleIdsToDelete = Array.from(resultBundlesRef.current.keys());
    resultBundlesRef.current.clear();
    pendingBundleIdsRef.current.clear();
    previewImagesRef.current.clear();
    rebuildResultsFromBundles();
    setInspectedResult(null);

    if (bundleIdsToDelete.length === 0) {
      showNotification('Rekap nilai sudah kosong.');
      return;
    }

    setLoading(true);
    try {
      const batch = writeBatch(db);
      for (const bId of bundleIdsToDelete) {
        batch.delete(doc(db, 'class_results', bId));
      }
      await batch.commit();
      showNotification('Seluruh rekap nilai hasil scan LJK telah berhasil dihapus.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'class_results');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteResult(id?: string) {
    if (!id) return;
    const target = results.find((r) => r.id === id);
    if (!target) return;

    const bundleId = getClassResultBundleId(target.examId || '', target.kelas);
    const bundle = resultBundlesRef.current.get(bundleId);
    if (!bundle) return;

    const updatedHasilMap = { ...bundle.hasilMap };
    delete updatedHasilMap[target.presensi];

    try {
      if (Object.keys(updatedHasilMap).length === 0) {
        await deleteDoc(doc(db, 'class_results', bundleId));
        resultBundlesRef.current.delete(bundleId);
      } else {
        await setDoc(doc(db, 'class_results', bundleId), {
          schoolId: SCHOOL_ID,
          ownerId: activeOwnerId,
          examId: bundle.examId,
          kelas: bundle.kelas,
          mapel: bundle.mapel,
          hasilMap: updatedHasilMap,
          updatedAt: serverTimestamp(),
        });
        resultBundlesRef.current.set(bundleId, {
          ...bundle,
          hasilMap: updatedHasilMap,
        });
      }
      rebuildResultsFromBundles();
      if (inspectedResult?.id === id) {
        setInspectedResult(null);
      }
      showNotification('Data hasil LJK siswa telah dihapus dari bundel rekap kelas.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `class_results/${bundleId}`);
    }
  }

  const filteredStudents =
    filterKelasSiswa === 'SEMUA'
      ? students
      : students.filter((s) => s.kelas === filterKelasSiswa);

  const filteredSubjectsCatalog = allSubjects.filter((s) => {
    const matchJenjang = isSubjectMatchingJenjang(s, filterJenjangAdmin);
    const matchSearch =
      s.namaMapel.toLowerCase().includes(searchMapel.toLowerCase()) ||
      s.kode.toLowerCase().includes(searchMapel.toLowerCase()) ||
      (s.jenjang || '').toLowerCase().includes(searchMapel.toLowerCase());
    return matchJenjang && matchSearch;
  });

  // Hitung ulang nilai secara live (0 ms) terhadap bobot & kunci bank soal terbaru.
  // Menjamin perubahan bobot di bank soal (lokal maupun sinkronisasi antar perangkat) langsung menyesuaikan semua nilai.
  const liveResults = React.useMemo(() => {
    if (results.length === 0 || exams.length === 0) return results;
    return results.map((res) => {
      const matchedExam = findBestMatchingExamForResult(res, exams);
      if (
        !matchedExam ||
        !res.detailJawaban ||
        Object.keys(res.detailJawaban).length === 0
      ) {
        return res;
      }
      const recalc = recalculateResultWithManualAnswers(
        res,
        res.detailJawaban,
        matchedExam
      );
      if (
        recalc.skor === res.skor &&
        recalc.benar === res.benar &&
        recalc.salah === res.salah &&
        recalc.kosong === res.kosong &&
        recalc.statusRagu === res.statusRagu
      ) {
        return res;
      }
      return {
        ...res,
        benar: recalc.benar,
        salah: recalc.salah,
        kosong: recalc.kosong,
        skor: recalc.skor,
        statusRagu: recalc.statusRagu,
      };
    });
  }, [results, exams]);

  const liveInspectedResult = React.useMemo(() => {
    if (!inspectedResult) return null;
    return (
      liveResults.find(
        (r) =>
          (inspectedResult.id && r.id === inspectedResult.id) ||
          (r.presensi === inspectedResult.presensi &&
            r.kelas === inspectedResult.kelas &&
            r.mapel === inspectedResult.mapel)
      ) || inspectedResult
    );
  }, [inspectedResult, liveResults]);

  const filteredResults = liveResults.filter((r) => {
    const matchKelas = filterKelasRekap === 'SEMUA' || r.kelas === filterKelasRekap;
    const matchMapel =
      filterMapelRekap === 'SEMUA'
        ? true
        : r.examId === filterMapelRekap || r.mapel === filterMapelRekap;
    const matchSearch =
      r.nama.toLowerCase().includes(searchRekap.toLowerCase()) ||
      r.presensi.toLowerCase().includes(searchRekap.toLowerCase()) ||
      r.kelas.toLowerCase().includes(searchRekap.toLowerCase()) ||
      (r.mapel || '').toLowerCase().includes(searchRekap.toLowerCase());
    return matchKelas && matchMapel && matchSearch;
  });

  const classSummaryBreakdown = React.useMemo(() => {
    return allClassOptions.map((kls) => {
      const classRows = liveResults.filter(
        (r) =>
          r.kelas === kls &&
          (filterMapelRekap === 'SEMUA' ||
            r.examId === filterMapelRekap ||
            r.mapel === filterMapelRekap)
      );
      const count = classRows.length;
      const avg =
        count > 0
          ? Number((classRows.reduce((a, c) => a + c.skor, 0) / count).toFixed(1))
          : 0;
      const max = count > 0 ? Math.max(...classRows.map((c) => c.skor)) : 0;
      const min = count > 0 ? Math.min(...classRows.map((c) => c.skor)) : 0;
      const pass = classRows.filter((c) => c.skor >= 75).length;
      const passPct = count > 0 ? Math.round((pass / count) * 100) : 0;
      return {
        kelas: kls,
        count,
        avg,
        max,
        min,
        pass,
        passPct,
        rows: classRows,
      };
    });
  }, [allClassOptions, liveResults, filterMapelRekap]);

  const avgScore =
    filteredResults.length > 0
      ? Number(
          (
            filteredResults.reduce((acc, curr) => acc + curr.skor, 0) /
            filteredResults.length
          ).toFixed(1)
        )
      : 0;
  const maxScore =
    filteredResults.length > 0
      ? Math.max(...filteredResults.map((r) => r.skor))
      : 0;
  const minScore =
    filteredResults.length > 0
      ? Math.min(...filteredResults.map((r) => r.skor))
      : 0;
  const passCount = filteredResults.filter((r) => r.skor >= 75).length;
  const passRate =
    filteredResults.length > 0
      ? Math.round((passCount / filteredResults.length) * 100)
      : 0;

  const inspectedExam =
    (liveInspectedResult && findBestMatchingExamForResult(liveInspectedResult, exams)) ||
    (filterMapelRekap !== 'SEMUA' && exams.find((e) => e.id === filterMapelRekap)) ||
    selectedExam;

  function openFullscreenScannerForExam(targetExam?: Exam | null, targetKelas?: string) {
    const activeEx = targetExam || selectedExam || DEFAULT_STARTER_EXAM;
    if (!exams.some((e) => e.id === activeEx.id)) {
      setExams((prev) => {
        const next = [activeEx, ...prev];
        saveCachedExams(next);
        return next;
      });
    }
    setSelectedExamId(activeEx.id);
    setScanKelasFilter(targetKelas || activeEx.kelas || 'Kelas 10');
    setScannerFullscreenOpen(true);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      {/* Top Bar Contract: 3 Zones (Brand, Single-Line Clear Nav Links, Admin Action) */}
      <div className="w-full bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-30">
        <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 lg:gap-8 px-4 sm:px-6 h-15 sm:h-16">
          {/* Zone 1: Tombol Kembali cepat di HP saat di Rekap/Master + Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            {tab !== 'ujian' && (
              <button
                type="button"
                onClick={() => {
                  setRoleMode('guru');
                  setTab('ujian');
                }}
                className="md:hidden px-2.5 py-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 rounded-xl text-xs font-semibold inline-flex items-center gap-1 min-h-[40px] cursor-pointer shrink-0"
                aria-label="Kembali ke Paket Ujian"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Kembali</span>
              </button>
            )}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setRoleMode('guru');
                setTab('ujian');
              }}
              className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
            >
              EvalScan LJK
            </a>
          </div>

          {/* Zone 2: Menu Navigasi Utama — Semua menu terlihat utuh dalam 1 baris rapi */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center justify-center gap-4 lg:gap-7 text-[13px] lg:text-sm font-medium text-slate-600 min-w-0"
          >
            <button
              type="button"
              onClick={() => {
                setRoleMode('guru');
                setTab('ujian');
              }}
              className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                tab === 'ujian'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Paket Ujian
            </button>

            <button
              type="button"
              onClick={() => {
                setRoleMode('guru');
                setTab('ujian');
                setMapIdentityModalTrigger((prev) => prev + 1);
              }}
              className="py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 border-transparent hover:border-slate-300 hover:text-slate-900 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t"
              title="Download PDF Identitas Map Soal untuk ditempel pada amplop soal"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Map Soal</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRoleMode('guru');
                setTab('ujian');
                setBatchLjkModalTrigger((prev) => prev + 1);
              }}
              className="py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 border-transparent hover:border-slate-300 hover:text-slate-900 inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t"
              title="Download semua LJK bank soal dalam PDF (bisa pilih per paket atau semua)"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Cetak LJK</span>
            </button>

            <button
              type="button"
              onClick={() => openFullscreenScannerForExam(selectedExam, scanKelasFilter)}
              className="py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 border-transparent hover:border-blue-600 text-blue-600 hover:text-blue-700 font-semibold inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t"
            >
              <ScanLine className="w-3.5 h-3.5 shrink-0" />
              <span>Scan LJK</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('rekap')}
              className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                tab === 'rekap'
                  ? 'border-blue-600 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              Rekap Nilai
            </button>

            {isAdminLoggedIn && (
              <button
                type="button"
                onClick={() => {
                  setRoleMode('operator');
                  setTab('master');
                }}
                className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-t ${
                  tab === 'master'
                    ? 'border-slate-900 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                Master Data
              </button>
            )}
          </nav>

          {/* Zone 3: Aksi Akun Admin (Tunggal & Jelas) */}
          <div className="flex items-center gap-2 shrink-0">
            {pendingSyncCount > 0 && (
              <span className="text-[11px] font-mono text-slate-400 hidden lg:inline whitespace-nowrap">
                Menyimpan...
              </span>
            )}
            {isAdminLoggedIn ? (
              <button
                type="button"
                onClick={handleAdminLogout}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 active:scale-95 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer min-h-[40px] sm:min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Keluar Admin</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRequestAdminMode}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 active:scale-95 rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer min-h-[40px] sm:min-h-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Admin</span>
              </button>
            )}
          </div>
        </header>
      </div>

      {/* Modal Login Admin (sahidin30@gmail.com / 123456) */}
      {showAdminLoginModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-slate-900" />
                <h2 className="text-base font-bold text-slate-900">
                  Login Administrator / Operator
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminLoginModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Mode Guru dapat digunakan langsung tanpa login. Silakan masuk sebagai Admin untuk mengelola daftar mata pelajaran beserta jenjang (Kelas 10, 11, 12), menghapus data PAS, dan mengelola database induk siswa.
            </p>

            {adminLoginError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{adminLoginError}</span>
              </div>
            )}

            <form onSubmit={handleAdminLoginSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Admin
                </label>
                <input
                  type="email"
                  required
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="sahidin30@gmail.com"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Admin
                </label>
                <input
                  type="password"
                  required
                  value={adminPasswordInput}
                  onChange={(e) => setAdminPasswordInput(e.target.value)}
                  placeholder="Masukkan password..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdminLoginModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Masuk Master Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 md:py-6 space-y-5">

        {/* Notification Toast Banner */}
        {banner && (
          <div
            className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
              banner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span className="truncate">{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-semibold underline opacity-75 hover:opacity-100 shrink-0"
            >
              Tutup
            </button>
          </div>
        )}

        {/* MENU 1: BERANDA PAKET UJIAN, KUNCI SOAL & CETAK LJK */}
        {tab === 'ujian' && (
          <ExamPage
            exams={exams}
            selectedExam={selectedExam}
            onSelectExamId={setSelectedExamId}
            students={students}
            resultsCountByExamAndClass={(examId, kls) => {
              const targetEx = exams.find((e) => e.id === examId);
              return liveResults.filter((r) =>
                targetEx
                  ? doesResultMatchExam(r, { ...targetEx, kelas: kls })
                  : r.examId === examId && r.kelas === kls
              ).length;
            }}
            allClassOptions={allClassOptions}
            guruSubjectsByJenjang={guruSubjectsByJenjang}
            jenjangGuruFilter={jenjangGuruFilter}
            onChangeJenjangGuruFilter={setJenjangGuruFilter}
            mapelGuru={mapelGuru}
            onChangeMapelGuru={setMapelGuru}
            isCustomGuruMapel={isCustomGuruMapel}
            onToggleCustomGuruMapel={() => setIsCustomGuruMapel((p) => !p)}
            customGuruMapelText={customGuruMapelText}
            onChangeCustomGuruMapelText={setCustomGuruMapelText}
            kelasGuru={kelasGuru}
            onChangeKelasGuru={setKelasGuru}
            selectedKelasList={selectedKelasList}
            onChangeSelectedKelasList={setSelectedKelasList}
            isCustomGuruKelas={isCustomGuruKelas}
            onToggleCustomGuruKelas={() => setIsCustomGuruKelas((p) => !p)}
            customGuruKelasText={customGuruKelasText}
            onChangeCustomGuruKelasText={setCustomGuruKelasText}
            namaUjian={namaUjian}
            onChangeNamaUjian={setNamaUjian}
            jumlahSoal={jumlahSoal}
            onChangeJumlahSoal={setJumlahSoal}
            jumlahSoalPGK={jumlahSoalPGK}
            onChangeJumlahSoalPGK={setJumlahSoalPGK}
            bobotPG={bobotPG}
            onChangeBobotPG={setBobotPG}
            bobotPGK={bobotPGK}
            onChangeBobotPGK={setBobotPGK}
            kunciText={kunciText}
            onChangeKunciText={setKunciText}
            guruPrintJumlahSiswa={guruPrintJumlahSiswa}
            onChangeGuruPrintJumlahSiswa={setGuruPrintJumlahSiswa}
            loading={loading}
            onUploadKeyExcel={handleUploadKeyExcel}
            onSaveExamManual={handleSaveExamManual}
            onUpdateExamKeys={handleUpdateExamKeys}
            onCloneExamToClasses={handleCloneExamToClasses}
            onDeleteExam={handleDeleteExam}
            onDownloadKeyTemplate={downloadAnswerKeyTemplateExcel}
            onImportStudents={handleImportStudents}
            onDownloadStudentTemplate={downloadStudentTemplateExcel}
            onStartFullscreenScan={(ex, kls) => openFullscreenScannerForExam(ex, kls)}
            buildFallbackClassStudents={buildFallbackClassStudents}
            showNotification={showNotification}
            openMapIdentityTrigger={mapIdentityModalTrigger}
            openBatchLjkTrigger={batchLjkModalTrigger}
            onExportExamsBackup={handleExportExamsBackup}
            onImportExamsBackup={handleImportExamsBackup}
            onForceSyncExamsToCloud={handleForceSyncExamsToCloud}
            onGenerateAsasPreset62={handleGenerateAsasGanjil62Packages}
          />
        )}

        {/* MENU 2: REKAP & ANALISIS NILAI (TERPISAH DARI LAYAR KAMERA) */}
        {tab === 'rekap' && (
          <RecapPage
            exams={exams}
            selectedExam={selectedExam}
            results={liveResults}
            filteredResults={filteredResults}
            filterKelasRekap={filterKelasRekap}
            onChangeFilterKelasRekap={setFilterKelasRekap}
            filterMapelRekap={filterMapelRekap}
            onChangeFilterMapelRekap={setFilterMapelRekap}
            searchRekap={searchRekap}
            onChangeSearchRekap={setSearchRekap}
            allClassOptions={allClassOptions}
            classSummaryBreakdown={classSummaryBreakdown}
            avgScore={avgScore}
            maxScore={maxScore}
            minScore={minScore}
            passCount={passCount}
            passRate={passRate}
            inspectedResult={liveInspectedResult}
            onSelectInspectedResult={setInspectedResult}
            inspectedExam={inspectedExam}
            onUpdateScanResult={handleUpdateScanResult}
            onDeleteResult={handleDeleteResult}
            onClearAllResults={handleClearAllResults}
            onGoToExamPage={() => setTab('ujian')}
            onOpenFullscreenScan={(kls) => openFullscreenScannerForExam(selectedExam, kls)}
            showNotification={showNotification}
          />
        )}

        {/* MENU 3: MASTER DATA (ADMIN: MAPEL JENJANG KELAS 10/11/12 & DAFTAR SISWA) */}
        {tab === 'master' && isAdminLoggedIn && (
          <MasterDataPage
            allSubjects={allSubjects}
            dbSubjects={dbSubjects}
            filteredSubjectsCatalog={filteredSubjectsCatalog}
            jenjangOptions={JENJANG_OPTIONS}
            filterJenjangAdmin={filterJenjangAdmin}
            onChangeFilterJenjangAdmin={setFilterJenjangAdmin}
            searchMapel={searchMapel}
            onChangeSearchMapel={setSearchMapel}
            newKodeMapel={newKodeMapel}
            onChangeNewKodeMapel={setNewKodeMapel}
            newNamaMapel={newNamaMapel}
            onChangeNewNamaMapel={setNewNamaMapel}
            newJenjangMapel={newJenjangMapel}
            onChangeNewJenjangMapel={setNewJenjangMapel}
            editingSubjectId={editingSubjectId}
            onSetEditingSubjectId={setEditingSubjectId}
            editKodeMapel={editKodeMapel}
            onChangeEditKodeMapel={setEditKodeMapel}
            editNamaMapel={editNamaMapel}
            onChangeEditNamaMapel={setEditNamaMapel}
            editJenjangMapel={editJenjangMapel}
            onChangeEditJenjangMapel={setEditJenjangMapel}
            onAddSubject={handleAddSubject}
            onStartEditSubject={handleStartEditSubject}
            onSaveEditSubject={handleSaveEditSubject}
            onDeleteSubject={handleDeleteSubject}
            onRestoreDefaultSubjects={handleRestoreDefaultSubjects}
            students={students}
            filteredStudents={filteredStudents}
            uniqueClasses={uniqueClasses}
            filterKelasSiswa={filterKelasSiswa}
            onChangeFilterKelasSiswa={setFilterKelasSiswa}
            newPresensi={newPresensi}
            onChangeNewPresensi={setNewPresensi}
            newNama={newNama}
            onChangeNewNama={setNewNama}
            newKelas={newKelas}
            onChangeNewKelas={setNewKelas}
            loading={loading}
            onImportStudents={handleImportStudents}
            onAddStudentManual={handleAddStudentManual}
            onDeleteStudent={handleDeleteStudent}
            onDeleteClassStudents={handleDeleteClassStudents}
            onClearAllStudents={handleClearAllStudents}
            onDownloadStudentTemplate={downloadStudentTemplateExcel}
            exams={exams}
            results={results}
            onDeleteExam={handleDeleteExam}
            onClearAllExams={handleClearAllExams}
            onClearAllResults={handleClearAllResults}
          />
        )}
      </main>

      {/* Fixed Bottom Thumb-Zone Navigation Bar for Mobile Screen (md:hidden, disembunyikan saat kamera fullscreen aktif) */}
      {!scannerFullscreenOpen && (
        <nav
          className={`fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid ${
            isAdminLoggedIn ? 'grid-cols-5' : 'grid-cols-4'
          } items-center gap-1 min-h-[64px] pb-[env(safe-area-inset-bottom)] md:hidden px-2 py-1.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]`}
        >
          <button
            type="button"
            onClick={() => setTab('ujian')}
            className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
              tab === 'ujian'
                ? 'bg-blue-50 text-blue-700 font-bold'
                : 'text-slate-600'
            }`}
          >
            <FileText className="w-5 h-5" />
            <span className="text-[10px] tracking-tight mt-0.5">Paket Ujian</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRoleMode('guru');
              setTab('ujian');
              setMapIdentityModalTrigger((prev) => prev + 1);
            }}
            className="flex flex-col items-center justify-center min-h-[48px] rounded-xl text-emerald-700 hover:bg-emerald-50 active:scale-95 font-bold transition-all cursor-pointer"
          >
            <Printer className="w-5 h-5" />
            <span className="text-[10px] tracking-tight mt-0.5">Map Soal</span>
          </button>

          <button
            type="button"
            onClick={() => openFullscreenScannerForExam(selectedExam, scanKelasFilter)}
            className="flex flex-col items-center justify-center min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold shadow-sm transition-all cursor-pointer"
          >
            <ScanLine className="w-5 h-5" />
            <span className="text-[10px] tracking-tight mt-0.5">Scan LJK</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('rekap')}
            className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
              tab === 'rekap'
                ? 'bg-blue-50 text-blue-700 font-bold'
                : 'text-slate-600'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="text-[10px] tracking-tight mt-0.5">Rekap Nilai</span>
          </button>

          {isAdminLoggedIn && (
            <button
              type="button"
              onClick={() => {
                setRoleMode('operator');
                setTab('master');
              }}
              className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-all active:scale-95 cursor-pointer ${
                tab === 'master'
                  ? 'bg-slate-100 text-slate-900 font-bold'
                  : 'text-slate-600'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="text-[10px] tracking-tight mt-0.5">Master</span>
            </button>
          )}
        </nav>
      )}

      {/* FULLSCREEN SCANNER OVERLAY ALA EVALBEE (TERPISAH DARI NAVBAR & REKAP) */}
      {scannerFullscreenOpen && (
        <CameraScanner
          exam={scannerActiveExam}
          exams={exams.length > 0 ? exams : [scannerActiveExam]}
          onSelectExamId={setSelectedExamId}
          activeKelas={scanKelasFilter}
          classOptions={allClassOptions}
          onChangeActiveKelas={(kls) => setScanKelasFilter(kls)}
          students={students}
          classResults={liveResults.filter(
            (r) =>
              r.kelas === (scanKelasFilter || scannerActiveExam.kelas) &&
              (r.examId === scannerActiveExam.id || r.mapel === scannerActiveExam.mapel)
          )}
          onCloseScanner={() => setScannerFullscreenOpen(false)}
          onResultSaved={async (res) => {
            const targetExamId = res.examId || scannerActiveExam.id;
            const targetMapel = (res.mapel || scannerActiveExam.mapel).slice(0, 100);
            const cleanStudentId = res.studentId
              .replace(/[^a-zA-Z0-9_\-]/g, '_')
              .slice(0, 128);
            const targetSavedKelas = (
              res.kelas ||
              scanKelasFilter ||
              scannerActiveExam.kelas
            ).slice(0, 50);
            const cleanPresensi = res.presensi.padStart(2, '0').slice(0, 20);
            const resultDocId = `res_${targetExamId}_${targetSavedKelas.replace(/[^a-zA-Z0-9]/g, '_')}_${cleanPresensi.replace(/[^a-zA-Z0-9]/g, '_')}`;
            const bundleId = getClassResultBundleId(targetExamId, targetSavedKelas);

            // 1. Tampilkan nilai siswa seketika di layar & simpan ke localStorage + siap di-download ke Excel (0 ms delay)
            const storedEntry: StoredStudentResult = {
              id: resultDocId,
              examId: targetExamId,
              studentId: cleanStudentId,
              presensi: cleanPresensi,
              nama: res.nama.slice(0, 120),
              kelas: targetSavedKelas,
              mapel: targetMapel,
              benar: res.benar,
              salah: res.salah,
              kosong: res.kosong,
              skor: res.skor,
              statusRagu: res.statusRagu,
              detailJawaban: res.detailJawaban,
            };

            if (res.previewImage) {
              previewImagesRef.current.set(resultDocId, res.previewImage);
            }

            const existingBundle = resultBundlesRef.current.get(bundleId) || {
              schoolId: SCHOOL_ID,
              ownerId: activeOwnerId,
              examId: targetExamId,
              kelas: targetSavedKelas,
              mapel: targetMapel,
              hasilMap: {},
            };

            resultBundlesRef.current.set(bundleId, {
              ...existingBundle,
              ownerId: activeOwnerId,
              examId: targetExamId,
              kelas: targetSavedKelas,
              mapel: targetMapel,
              hasilMap: {
                ...existingBundle.hasilMap,
                [cleanPresensi]: storedEntry,
              },
            });

            rebuildResultsFromBundles();
            setScanKelasFilter(targetSavedKelas);
            setFilterKelasRekap(targetSavedKelas);

            // 2. Masukkan ke Antrean Bundel Kelas-Mapel (Otomatis digabung dalam 1 Write per Kelas setelah jeda 1.5 detik)
            pendingBundleIdsRef.current.add(bundleId);
            setPendingSyncCount(pendingBundleIdsRef.current.size);
            if (flushTimerRef.current !== null) {
              window.clearTimeout(flushTimerRef.current);
            }
            flushTimerRef.current = window.setTimeout(() => {
              flushPendingResultBundles();
            }, 1500);

            showNotification(
              `Nilai LJK ${res.nama} (${targetSavedKelas} · ${targetMapel} · Skor: ${res.skor}) langsung tersimpan!`
            );
          }}
        />
      )}
    </div>
  );
}
