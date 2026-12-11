import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  Trash2,
  ScanLine,
  Download,
  Plus,
  X,
  KeyRound,
  CheckSquare,
  Users,
  SlidersHorizontal,
  Printer,
  Upload,
  RefreshCw,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import {
  generateTwoInOneLJKPdf,
  generateShadedExamLJKPdf,
  generateExamFolderIdentityPdf,
  generateBatchExamsLJKPdf,
  BatchLjkExamItem,
  BatchLjkProgress,
  ExamFolderIdentityItem,
  Student,
  Subject,
  Exam,
  QuestionKey,
} from '../lib/ljkGenerator';
import { OPTIONS } from '../lib/ljkLayout';
import { analyzeWeightCombinationsFor100 } from '../lib/excelHelper';
import {
  ASAS_GANJIL_62_SPECS,
  buildExamDocId,
  formatExamNameWithIsoDate,
  groupExamsByDate,
  resolveExamSchedule,
  sortExamsChronologically,
  stripScheduleDateFromExamName,
} from '../lib/asasGanjilPresets';

interface Props {
  exams: Exam[];
  selectedExam: Exam | null;
  onSelectExamId: (id: string) => void;
  students: Student[];
  resultsCountByExamAndClass: (examId: string, kelas: string) => number;
  allClassOptions: string[];
  guruSubjectsByJenjang: Subject[];
  jenjangGuruFilter: string;
  onChangeJenjangGuruFilter: (v: string) => void;
  mapelGuru: string;
  onChangeMapelGuru: (v: string) => void;
  isCustomGuruMapel: boolean;
  onToggleCustomGuruMapel: () => void;
  customGuruMapelText: string;
  onChangeCustomGuruMapelText: (v: string) => void;
  kelasGuru: string;
  onChangeKelasGuru: (v: string) => void;
  selectedKelasList: string[];
  onChangeSelectedKelasList: (v: string[]) => void;
  isCustomGuruKelas: boolean;
  onToggleCustomGuruKelas: () => void;
  customGuruKelasText: string;
  onChangeCustomGuruKelasText: (v: string) => void;
  namaUjian: string;
  onChangeNamaUjian: (v: string) => void;
  jumlahSoal: number;
  onChangeJumlahSoal: (v: number) => void;
  jumlahSoalPGK: number;
  onChangeJumlahSoalPGK: (v: number) => void;
  bobotPG: number;
  onChangeBobotPG: (v: number) => void;
  bobotPGK: number;
  onChangeBobotPGK: (v: number) => void;
  kunciText: string;
  onChangeKunciText: (v: string) => void;
  guruPrintJumlahSiswa: number;
  onChangeGuruPrintJumlahSiswa: (v: number) => void;
  loading: boolean;
  onUploadKeyExcel: (e: React.ChangeEvent<HTMLInputElement>, targetExam?: Exam) => Promise<void>;
  onSaveExamManual: () => Promise<void>;
  onUpdateExamKeys?: (updatedExam: Exam) => Promise<void>;
  onCloneExamToClasses?: (sourceExam: Exam, targetClasses: string[]) => Promise<void>;
  onDeleteExam: (id: string) => Promise<void>;
  onDownloadKeyTemplate: () => void;
  onImportStudents?: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onDownloadStudentTemplate?: () => void;
  onStartFullscreenScan: (exam: Exam, targetKelas: string) => void;
  buildFallbackClassStudents: (kelasLabel: string, count: number) => Student[];
  showNotification: (text: string, type?: 'success' | 'warning') => void;
  openMapIdentityTrigger?: number;
  openBatchLjkTrigger?: number;
  onExportExamsBackup?: () => void;
  onImportExamsBackup?: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onForceSyncExamsToCloud?: () => Promise<void>;
  onGenerateAsasPreset62?: () => Promise<void>;
}

export default function ExamPage({
  exams,
  selectedExam,
  onSelectExamId,
  students,
  resultsCountByExamAndClass,
  allClassOptions,
  guruSubjectsByJenjang,
  jenjangGuruFilter,
  onChangeJenjangGuruFilter,
  mapelGuru,
  onChangeMapelGuru,
  isCustomGuruMapel,
  onToggleCustomGuruMapel,
  customGuruMapelText,
  onChangeCustomGuruMapelText,
  kelasGuru,
  onChangeKelasGuru,
  selectedKelasList,
  onChangeSelectedKelasList,
  isCustomGuruKelas,
  onToggleCustomGuruKelas,
  customGuruKelasText,
  onChangeCustomGuruKelasText,
  namaUjian,
  onChangeNamaUjian,
  jumlahSoal,
  onChangeJumlahSoal,
  jumlahSoalPGK,
  onChangeJumlahSoalPGK,
  bobotPG,
  onChangeBobotPG,
  bobotPGK,
  onChangeBobotPGK,
  kunciText,
  onChangeKunciText,
  guruPrintJumlahSiswa,
  onChangeGuruPrintJumlahSiswa,
  loading,
  onUploadKeyExcel,
  onSaveExamManual,
  onUpdateExamKeys,
  onCloneExamToClasses,
  onDeleteExam,
  onDownloadKeyTemplate,
  onImportStudents,
  onDownloadStudentTemplate,
  onStartFullscreenScan,
  buildFallbackClassStudents,
  showNotification,
  openMapIdentityTrigger,
  openBatchLjkTrigger,
  onExportExamsBackup,
  onImportExamsBackup,
  onForceSyncExamsToCloud,
  onGenerateAsasPreset62,
}: Props) {
  // Modal membuat / mengedit paket ujian & upload kunci otomatis
  const [showKeyFormModal, setShowKeyFormModal] = useState(false);
  // Modal menu kelola & cetak LJK per paket ujian (agar halaman depan tetap bersih & tidak menumpuk)
  const [managedExam, setManagedExam] = useState<Exam | null>(null);
  const [manageTab, setManageTab] = useState<'cetak' | 'kunci'>('cetak');

  const [filterAngkatanCard, setFilterAngkatanCard] = useState<'SEMUA' | 'Kelas 10' | 'Kelas 11' | 'Kelas 12'>('SEMUA');
  const [filterKelasCard, setFilterKelasCard] = useState<string>('SEMUA');
  const [filterTanggalCard, setFilterTanggalCard] = useState<string>('SEMUA');
  const [selectedFormAngkatan, setSelectedFormAngkatan] = useState<'Kelas 10' | 'Kelas 11' | 'Kelas 12' | ''>('Kelas 10');
  const [selectedPrintAngkatan, setSelectedPrintAngkatan] = useState<'Kelas 10' | 'Kelas 11' | 'Kelas 12'>('Kelas 10');
  const [printClassOverrideByExam, setPrintClassOverrideByExam] = useState<Record<string, string>>({});
  const [printMultiClassesByExam, setPrintMultiClassesByExam] = useState<Record<string, string[]>>({});
  const [autoLock100, setAutoLock100] = useState<boolean>(true);
  const [confirmDeleteExam, setConfirmDeleteExam] = useState<Exam | null>(null);
  const [examDateInput, setExamDateInput] = useState<string>('2026-12-11');

  // State Edit Kunci Jawaban Langsung per Nomor Soal (Modal 1 & Modal 2)
  const [editingManagedKeyNo, setEditingManagedKeyNo] = useState<string | null>(null);
  const [editingWeightInput, setEditingWeightInput] = useState<string>('');
  const [draftManagedKeys, setDraftManagedKeys] = useState<Record<string, QuestionKey> | null>(null);
  const [hasUnsavedKeyEdits, setHasUnsavedKeyEdits] = useState<boolean>(false);
  const [savingKeyEdits, setSavingKeyEdits] = useState<boolean>(false);
  const [editingFormKeyNo, setEditingFormKeyNo] = useState<string | null>(null);

  // State Modal & Ceklis Download Identitas Semua Paket Ujian dalam PDF (untuk Map Soal)
  const [showMapIdentityModal, setShowMapIdentityModal] = useState<boolean>(false);
  const [checkedMapExamIds, setCheckedMapExamIds] = useState<string[]>([]);
  const [mapModalAngkatanFilter, setMapModalAngkatanFilter] = useState<'SEMUA' | 'Kelas 10' | 'Kelas 11' | 'Kelas 12'>('SEMUA');
  const [mapIdentityLayout, setMapIdentityLayout] = useState<'half_a4' | 'full_a4'>('half_a4');
  const [mapSchoolName, setMapSchoolName] = useState<string>(
    'PANITIA PENILAIAN AKHIR SEMESTER / SUMATIF SEKOLAH'
  );
  const [mapTahunAjaran, setMapTahunAjaran] = useState<string>('TAHUN PELAJARAN 2025/2026');
  const [mapSpareSheets, setMapSpareSheets] = useState<number>(2);
  const [mapHariTanggal, setMapHariTanggal] = useState<string>('');
  const [mapWaktuLabel, setMapWaktuLabel] = useState<string>('');
  const [mapRuangLabel, setMapRuangLabel] = useState<string>('');

  // State Modal Download Semua LJK Bank Soal (Bisa pilih per klik atau semua bank soal)
  const [showBatchLjkModal, setShowBatchLjkModal] = useState<boolean>(false);
  const [checkedBatchLjkExamIds, setCheckedBatchLjkExamIds] = useState<string[]>([]);
  const [batchLjkAngkatanFilter, setBatchLjkAngkatanFilter] = useState<'SEMUA' | 'Kelas 10' | 'Kelas 11' | 'Kelas 12'>('SEMUA');
  const [batchLjkDateFilter, setBatchLjkDateFilter] = useState<string>('SEMUA');
  const [batchLjkMode, setBatchLjkMode] = useState<'blank' | 'shaded'>('blank');
  const [batchLjkPackMode, setBatchLjkPackMode] = useState<'single_pdf' | 'split_by_date'>('single_pdf');
  const [batchLjkGenerating, setBatchLjkGenerating] = useState<boolean>(false);
  const [batchLjkProgress, setBatchLjkProgress] = useState<BatchLjkProgress | null>(null);

  const ANGKATAN_OPTIONS: Array<'Kelas 10' | 'Kelas 11' | 'Kelas 12'> = [
    'Kelas 10',
    'Kelas 11',
    'Kelas 12',
  ];

  function detectAngkatanFromKelas(kls: string): 'Kelas 10' | 'Kelas 11' | 'Kelas 12' {
    const upper = (kls || '').toUpperCase();
    if (/\b(12|XII)\b/.test(upper)) return 'Kelas 12';
    if (/\b(11|XI)\b/.test(upper)) return 'Kelas 11';
    return 'Kelas 10';
  }

  const registeredStudentClasses = React.useMemo(() => {
    return Array.from(new Set(students.map((s) => s.kelas.trim()).filter(Boolean))).sort();
  }, [students]);

  const selectableClassOptions = React.useMemo(() => {
    return Array.from(
      new Set([
        ...allClassOptions,
        ...registeredStudentClasses,
        ...selectedKelasList,
      ].map((c) => c.trim()).filter(Boolean))
    );
  }, [allClassOptions, registeredStudentClasses, selectedKelasList]);

  const classesByAngkatan = React.useMemo(() => {
    const grouped: Record<'Kelas 10' | 'Kelas 11' | 'Kelas 12', string[]> = {
      'Kelas 10': [],
      'Kelas 11': [],
      'Kelas 12': [],
    };
    selectableClassOptions.forEach((kls) => {
      const ang = detectAngkatanFromKelas(kls);
      if (!grouped[ang].includes(kls)) {
        grouped[ang].push(kls);
      }
    });
    if (grouped['Kelas 10'].length === 0) grouped['Kelas 10'].push('Kelas 10');
    if (grouped['Kelas 11'].length === 0) grouped['Kelas 11'].push('Kelas 11');
    if (grouped['Kelas 12'].length === 0) grouped['Kelas 12'].push('Kelas 12');
    return grouped;
  }, [selectableClassOptions]);

  const classesForActiveFormAngkatan = React.useMemo(() => {
    if (!selectedFormAngkatan) return [];
    return classesByAngkatan[selectedFormAngkatan] || [];
  }, [classesByAngkatan, selectedFormAngkatan]);

  const effectiveSelectedKelasList = React.useMemo(() => {
    const customParsed = isCustomGuruKelas
      ? customGuruKelasText
          .split(/[,;]+/)
          .map((c) => c.trim())
          .filter(Boolean)
      : [];
    const combined = Array.from(new Set([...selectedKelasList, ...customParsed].filter(Boolean)));
    if (combined.length > 0) return combined;
    return [kelasGuru || selectableClassOptions[0] || 'Kelas 10'];
  }, [selectedKelasList, isCustomGuruKelas, customGuruKelasText, kelasGuru, selectableClassOptions]);

  function handleSelectFormAngkatan(ang: 'Kelas 10' | 'Kelas 11' | 'Kelas 12') {
    setSelectedFormAngkatan(ang);
    onChangeJenjangGuruFilter(ang);
    const listInAngkatan = classesByAngkatan[ang] || [ang];
    const alreadyCheckedInAngkatan = selectedKelasList.filter(
      (c) => detectAngkatanFromKelas(c) === ang
    );
    const nextSelected =
      alreadyCheckedInAngkatan.length > 0
        ? alreadyCheckedInAngkatan
        : [listInAngkatan[0] || ang];
    onChangeSelectedKelasList(nextSelected);
    if (nextSelected[0]) {
      onChangeKelasGuru(nextSelected[0]);
    }
  }

  function toggleKelasCheckbox(kls: string) {
    const exists = selectedKelasList.includes(kls);
    let next: string[];
    if (exists) {
      if (selectedKelasList.length <= 1) {
        next = [kls];
      } else {
        next = selectedKelasList.filter((item) => item !== kls);
      }
    } else {
      next = [...selectedKelasList, kls];
    }
    onChangeSelectedKelasList(next);
    if (next[0]) {
      onChangeKelasGuru(next[0]);
      const sample = kls || next[0];
      const ang = detectAngkatanFromKelas(sample);
      onChangeJenjangGuruFilter(ang);
    }
  }

  function handleAddCustomClassesToSelection() {
    const parsed = customGuruKelasText
      .split(/[,;]+/)
      .map((c) => c.trim())
      .filter(Boolean);
    if (parsed.length === 0) return;
    const detectedAng = detectAngkatanFromKelas(parsed[0]);
    setSelectedFormAngkatan(detectedAng);
    onChangeJenjangGuruFilter(detectedAng);
    const next = Array.from(new Set([...selectedKelasList, ...parsed]));
    onChangeSelectedKelasList(next);
    onChangeKelasGuru(parsed[0]);
    onChangeCustomGuruKelasText('');
    if (isCustomGuruKelas) {
      onToggleCustomGuruKelas();
    }
  }

  const cardClassesForSelectedAngkatan = React.useMemo(() => {
    if (filterAngkatanCard === 'SEMUA') return [];
    return allClassOptions.filter((kls) => detectAngkatanFromKelas(kls) === filterAngkatanCard);
  }, [allClassOptions, filterAngkatanCard]);

  const sortedAllExams = React.useMemo(() => sortExamsChronologically(exams), [exams]);

  const allDateGroups = React.useMemo(
    () => groupExamsByDate(sortedAllExams),
    [sortedAllExams]
  );

  const missingAsasCount = React.useMemo(() => {
    const existingById = new Set(exams.map((e) => e.id));
    const existingByPair = new Set(
      exams.map(
        (e) =>
          `${(e.kelas || '').trim().toLowerCase()}::${(e.mapel || '').trim().toLowerCase()}`
      )
    );
    return ASAS_GANJIL_62_SPECS.filter((spec) => {
      const id = buildExamDocId(spec.mapel, spec.kelas);
      const pairKey = `${spec.kelas.trim().toLowerCase()}::${spec.mapel.trim().toLowerCase()}`;
      return !existingById.has(id) && !existingByPair.has(pairKey);
    }).length;
  }, [exams]);

  const visibleExams = React.useMemo(() => {
    return sortedAllExams.filter((e) => {
      if (filterAngkatanCard !== 'SEMUA' && detectAngkatanFromKelas(e.kelas) !== filterAngkatanCard) {
        return false;
      }
      if (filterKelasCard !== 'SEMUA' && e.kelas !== filterKelasCard) {
        return false;
      }
      if (filterTanggalCard !== 'SEMUA' && resolveExamSchedule(e).dateKey !== filterTanggalCard) {
        return false;
      }
      return true;
    });
  }, [sortedAllExams, filterAngkatanCard, filterKelasCard, filterTanggalCard]);

  const visibleDateGroups = React.useMemo(
    () => groupExamsByDate(visibleExams),
    [visibleExams]
  );

  function resolveStudentsForSingleClass(requestedKelasRaw: string, allowGradeFallback = false): {
    targetKelasLabel: string;
    targetStudents: Student[];
    hasRegisteredRoster: boolean;
  } {
    const requestedKelas = (requestedKelasRaw || 'Kelas 10').trim();
    const exactMatch = students.filter(
      (s) => s.kelas.trim().toLowerCase() === requestedKelas.toLowerCase()
    );
    if (exactMatch.length > 0) {
      return {
        targetKelasLabel: exactMatch[0].kelas,
        targetStudents: exactMatch.map((s) => ({
          ...s,
          nama: s.nama.trim(),
          kelas: s.kelas.trim(),
        })),
        hasRegisteredRoster: true,
      };
    }

    if (allowGradeFallback) {
      const gradeNumberMatch = requestedKelas.match(/\b(10|11|12|X|XI|XII)\b/i);
      if (gradeNumberMatch) {
        const gradeToken = gradeNumberMatch[1].toUpperCase();
        const matchingRombelStudents = students.filter((s) =>
          s.kelas.toUpperCase().includes(gradeToken)
        );
        if (matchingRombelStudents.length > 0) {
          const firstRombel = matchingRombelStudents[0].kelas;
          const rombelList = matchingRombelStudents.filter((s) => s.kelas === firstRombel);
          return {
            targetKelasLabel: firstRombel,
            targetStudents: rombelList,
            hasRegisteredRoster: true,
          };
        }
      }
    }

    return {
      targetKelasLabel: requestedKelas,
      targetStudents: buildFallbackClassStudents(requestedKelas, guruPrintJumlahSiswa),
      hasRegisteredRoster: false,
    };
  }

  function resolveStudentsForExamPrint(ex: Exam): {
    targetKelasLabel: string;
    targetStudents: Student[];
    hasRegisteredRoster: boolean;
  } {
    const overrideKelas = printClassOverrideByExam[ex.id];
    const requestedKelas = (overrideKelas || ex.kelas || 'Kelas 10').trim();
    return resolveStudentsForSingleClass(requestedKelas, !overrideKelas);
  }

  function resolveStudentsForMultiClasses(ex: Exam, classList: string[]): {
    targetKelasLabel: string;
    targetStudents: Student[];
    hasRegisteredRoster: boolean;
    selectedClasses: string[];
  } {
    const cleanClasses = Array.from(new Set(classList.map((c) => c.trim()).filter(Boolean)));
    if (cleanClasses.length === 0) {
      const single = resolveStudentsForExamPrint(ex);
      return { ...single, selectedClasses: [single.targetKelasLabel] };
    }
    if (cleanClasses.length === 1) {
      const single = resolveStudentsForSingleClass(cleanClasses[0], false);
      return { ...single, selectedClasses: [single.targetKelasLabel] };
    }
    const combinedStudents: Student[] = [];
    let anyRegistered = false;
    for (const kls of cleanClasses) {
      const resolved = resolveStudentsForSingleClass(kls, false);
      if (resolved.hasRegisteredRoster) anyRegistered = true;
      combinedStudents.push(...resolved.targetStudents);
    }
    return {
      targetKelasLabel:
        cleanClasses.length <= 3
          ? cleanClasses.join(', ')
          : `${cleanClasses.length} Kelas (${cleanClasses.slice(0, 2).join(', ')}...)`,
      targetStudents: combinedStudents,
      hasRegisteredRoster: anyRegistered,
      selectedClasses: cleanClasses,
    };
  }

  function openEditExamModal(ex: Exam) {
    onSelectExamId(ex.id);
    const detectedAng = detectAngkatanFromKelas(ex.kelas);
    setSelectedFormAngkatan(detectedAng);
    onChangeJenjangGuruFilter(detectedAng);
    onChangeKelasGuru(ex.kelas);
    onChangeSelectedKelasList([ex.kelas]);
    if (isCustomGuruMapel) {
      onToggleCustomGuruMapel();
    }
    onChangeMapelGuru(ex.mapel);
    const sched = resolveExamSchedule(ex);
    setExamDateInput(sched.isoDate || '');
    onChangeNamaUjian(
      sched.isoDate ? formatExamNameWithIsoDate(ex.namaUjian, sched.isoDate) : ex.namaUjian
    );
    onChangeJumlahSoal(ex.jumlahSoal);

    const keyItems = Array.from({ length: ex.jumlahSoal }, (_, idx) => {
      return ex.kunciJawaban[String(idx + 1)];
    }).filter(Boolean);

    const pgkItems = keyItems.filter((k) => k.type === 'PGK' || k.answers.length > 1);
    const mcItems = keyItems.filter((k) => k.type !== 'PGK' && k.answers.length <= 1);
    onChangeJumlahSoalPGK(pgkItems.length);
    if (mcItems[0]?.weight) onChangeBobotPG(mcItems[0].weight);
    if (pgkItems[0]?.weight) onChangeBobotPGK(pgkItems[0].weight);

    const orderedKeys = Array.from({ length: ex.jumlahSoal }, (_, idx) => {
      const k = ex.kunciJawaban[String(idx + 1)];
      return k ? k.answers.join('') : 'A';
    });
    onChangeKunciText(orderedKeys.join(' '));
    setManagedExam(null);
    setShowKeyFormModal(true);
  }

  // Perhitungan Live Komposisi PG Biasa (MC) & PG Kompleks (PGK) Berbasis Persentase (Total = 100%)
  const safeTotalSoal = Math.min(40, Math.max(1, Math.round(Number(jumlahSoal) || 1)));
  const safeSoalPGK = Math.min(
    safeTotalSoal,
    Math.max(0, Math.round(Number(jumlahSoalPGK) || 0))
  );
  const safeSoalMC = safeTotalSoal - safeSoalPGK;

  const weightPresets100 = React.useMemo(
    () => analyzeWeightCombinationsFor100(safeTotalSoal, safeSoalPGK),
    [safeTotalSoal, safeSoalPGK]
  );

  const rawSubtotalMC = safeSoalMC * (Number(bobotPG) || 0);
  const rawSubtotalPGK = safeSoalPGK * (Number(bobotPGK) || 0);
  const rawTotalMax = rawSubtotalMC + rawSubtotalPGK;

  // Persentase Bobot Total PG Biasa (%) & PG Kompleks (%)
  const persenPG =
    safeSoalMC === 0
      ? 0
      : safeSoalPGK === 0
      ? 100
      : rawTotalMax > 0
      ? Number(((rawSubtotalMC / rawTotalMax) * 100).toFixed(1))
      : 70;
  const persenPGK =
    safeSoalPGK === 0
      ? 0
      : safeSoalMC === 0
      ? 100
      : Number((100 - persenPG).toFixed(1));

  const subtotalMC = Number(rawSubtotalMC.toFixed(1));
  const subtotalPGK = Number(rawSubtotalPGK.toFixed(1));
  const currentTotalMaxPoin = Number((rawSubtotalMC + rawSubtotalPGK).toFixed(1));
  const isExact100 = Math.abs(currentTotalMaxPoin - 100) <= 0.15;

  const bobotPerSoalMCDisplay = Number((Number(bobotPG) || 0).toFixed(2));
  const bobotPerSoalPGKDisplay = Number((Number(bobotPGK) || 0).toFixed(2));

  function applyPercentageSplit(nextPersenMC: number, totalQ: number, pgkQ: number) {
    const mcQ = totalQ - pgkQ;
    if (pgkQ <= 0) {
      onChangeBobotPG(Number((100 / Math.max(1, mcQ)).toFixed(4)));
      onChangeBobotPGK(0);
      return;
    }
    if (mcQ <= 0) {
      onChangeBobotPG(0);
      onChangeBobotPGK(Number((100 / Math.max(1, pgkQ)).toFixed(4)));
      return;
    }
    const clampedPctMC = Math.min(99, Math.max(1, Number(nextPersenMC) || 70));
    const clampedPctPGK = Number((100 - clampedPctMC).toFixed(2));
    onChangeBobotPG(Number((clampedPctMC / mcQ).toFixed(4)));
    onChangeBobotPGK(Number((clampedPctPGK / pgkQ).toFixed(4)));
  }

  function handleChangeTotalSoalWithAuto100(nextTotalRaw: number) {
    const clampedTotal = Math.min(40, Math.max(1, Math.round(nextTotalRaw || 1)));
    const clampedPgk = Math.min(clampedTotal, safeSoalPGK);
    onChangeJumlahSoal(clampedTotal);
    if (clampedPgk !== safeSoalPGK) {
      onChangeJumlahSoalPGK(clampedPgk);
    }
    if (autoLock100) {
      const top = analyzeWeightCombinationsFor100(clampedTotal, clampedPgk)[0];
      if (top) {
        onChangeBobotPG(top.bobotMC);
        onChangeBobotPGK(top.bobotPGK);
      }
    }
  }

  function handleChangeSoalMcWithAuto100(nextMcRaw: number) {
    const clampedMc = Math.min(
      safeTotalSoal,
      Math.max(0, Math.round(nextMcRaw || 0))
    );
    const nextPgk = safeTotalSoal - clampedMc;
    handleChangeSoalPgkWithAuto100(nextPgk);
  }

  function handleChangeSoalPgkWithAuto100(nextPgkRaw: number) {
    const clampedPgk = Math.min(
      safeTotalSoal,
      Math.max(0, Math.round(nextPgkRaw || 0))
    );
    onChangeJumlahSoalPGK(clampedPgk);
    if (autoLock100) {
      const top = analyzeWeightCombinationsFor100(safeTotalSoal, clampedPgk)[0];
      if (top) {
        onChangeBobotPG(top.bobotMC);
        onChangeBobotPGK(top.bobotPGK);
      }
    }
  }

  function handleChangePersenMcInput(nextPctMcRaw: number) {
    applyPercentageSplit(nextPctMcRaw, safeTotalSoal, safeSoalPGK);
  }

  function handleChangePersenPgkInput(nextPctPgkRaw: number) {
    const clampedPctPgk = Math.min(99, Math.max(1, Number(nextPctPgkRaw) || 30));
    applyPercentageSplit(100 - clampedPctPgk, safeTotalSoal, safeSoalPGK);
  }

  function handleGenerateSampleKeyMatchingCounts() {
    const opts = ['A', 'B', 'C', 'D', 'E'];
    const pgkOpts = ['AC', 'BDE', 'ABD', 'CE', 'ACE', 'BC', 'AD', 'CDE'];
    const existingTokens = kunciText.toUpperCase().split(/[\s,]+/).filter(Boolean);
    const nextTokens: string[] = [];
    for (let i = 0; i < safeTotalSoal; i++) {
      const isTrailingPgk = i >= safeSoalMC;
      const curr = (existingTokens[i] || '').replace(/[^A-E]/g, '');
      if (isTrailingPgk) {
        nextTokens.push(curr.length > 1 ? curr : pgkOpts[(i - safeSoalMC) % pgkOpts.length]);
      } else {
        nextTokens.push(curr.length === 1 ? curr : opts[i % opts.length]);
      }
    }
    onChangeKunciText(nextTokens.join(' '));
  }

  function openManageExamModal(ex: Exam, initialTab: 'cetak' | 'kunci' = 'cetak') {
    onSelectExamId(ex.id);
    setSelectedPrintAngkatan(detectAngkatanFromKelas(ex.kelas));
    setManagedExam(ex);
    setManageTab(initialTab);
    setEditingManagedKeyNo(null);
    setDraftManagedKeys(null);
    setHasUnsavedKeyEdits(false);
  }

  // Pastikan managedExam selalu sinkron dengan state exams terbaru
  const activeManagedExam =
    (managedExam && exams.find((e) => e.id === managedExam.id)) || managedExam;

  // Helper edit langsung per nomor kunci jawaban di Modal 1
  const currentManagedKeyMap: Record<string, QuestionKey> = React.useMemo(() => {
    if (draftManagedKeys) return draftManagedKeys;
    return activeManagedExam?.kunciJawaban || {};
  }, [activeManagedExam?.kunciJawaban, draftManagedKeys]);

  function updateDraftKeyQuestion(
    qNo: string,
    updater: (curr: QuestionKey) => QuestionKey
  ) {
    if (!activeManagedExam) return;
    const baseMap: Record<string, QuestionKey> = draftManagedKeys
      ? { ...draftManagedKeys }
      : { ...activeManagedExam.kunciJawaban };
    const existing: QuestionKey = baseMap[qNo] || {
      type: 'PG',
      answers: ['A'],
      weight: 2,
    };
    baseMap[qNo] = updater(existing);
    setDraftManagedKeys(baseMap);
    setHasUnsavedKeyEdits(true);
  }

  function handleToggleManagedKeyOption(qNo: string, opt: string) {
    updateDraftKeyQuestion(qNo, (curr) => {
      const isPgk = curr.type === 'PGK' || curr.answers.length > 1;
      if (!isPgk) {
        return { ...curr, type: 'PG', answers: [opt] };
      }
      const exists = curr.answers.includes(opt);
      const nextAns = exists
        ? curr.answers.filter((a) => a !== opt)
        : [...curr.answers, opt].sort();
      return {
        ...curr,
        type: 'PGK',
        answers: nextAns.length > 0 ? nextAns : [opt],
      };
    });
  }

  function handleSwitchManagedKeyType(qNo: string, nextType: 'PG' | 'PGK') {
    updateDraftKeyQuestion(qNo, (curr) => {
      const nextAnswers =
        nextType === 'PG'
          ? [curr.answers[0] || 'A']
          : curr.answers.length > 1
          ? curr.answers
          : [curr.answers[0] || 'A', curr.answers[0] === 'A' ? 'B' : 'A'].sort();
      return {
        ...curr,
        type: nextType,
        answers: nextAnswers,
      };
    });
  }

  function handleAutoBalanceDraftKeysTo100() {
    if (!activeManagedExam) return;
    const baseMap: Record<string, QuestionKey> = draftManagedKeys
      ? { ...draftManagedKeys }
      : { ...activeManagedExam.kunciJawaban };
    const total = activeManagedExam.jumlahSoal;
    let pgkCount = 0;
    for (let i = 1; i <= total; i++) {
      const k = baseMap[String(i)];
      if (k && (k.type === 'PGK' || k.answers.length > 1)) pgkCount++;
    }
    const preset = analyzeWeightCombinationsFor100(total, pgkCount)[0];
    if (!preset) return;
    const nextMap: Record<string, QuestionKey> = {};
    for (let i = 1; i <= total; i++) {
      const qNo = String(i);
      const curr = baseMap[qNo] || { type: 'PG' as const, answers: ['A'], weight: preset.bobotMC };
      const isPgk = curr.type === 'PGK' || curr.answers.length > 1;
      nextMap[qNo] = {
        ...curr,
        type: isPgk ? 'PGK' : 'PG',
        weight: isPgk ? preset.bobotPGK : preset.bobotMC,
      };
    }
    setDraftManagedKeys(nextMap);
    setHasUnsavedKeyEdits(true);
    if (editingManagedKeyNo && nextMap[editingManagedKeyNo]) {
      setEditingWeightInput(String(nextMap[editingManagedKeyNo].weight));
    }
  }

  async function handleSaveManagedKeyEdits() {
    if (!activeManagedExam || !draftManagedKeys || !onUpdateExamKeys) return;
    setSavingKeyEdits(true);
    try {
      await onUpdateExamKeys({
        ...activeManagedExam,
        kunciJawaban: draftManagedKeys,
      });
      setDraftManagedKeys(null);
      setHasUnsavedKeyEdits(false);
      setEditingManagedKeyNo(null);
    } finally {
      setSavingKeyEdits(false);
    }
  }

  // Helper edit 1 nomor soal langsung di Modal 2 (sinkron otomatis ke kunciText)
  function handleTapFormKeyOption(qIndex: number, opt: string, forceMulti = false) {
    const tokens = kunciText.toUpperCase().split(/[\s,]+/).filter(Boolean);
    while (tokens.length < safeTotalSoal) {
      tokens.push('A');
    }
    const currRaw = (tokens[qIndex] || 'A').replace(/[^A-E]/g, '') || 'A';
    const currLetters = Array.from(new Set(currRaw.split('')));
    const isPgkSlot = forceMulti || currLetters.length > 1 || qIndex >= safeSoalMC;

    let nextStr = opt;
    if (isPgkSlot && (forceMulti || currLetters.length > 1)) {
      if (currLetters.includes(opt)) {
        const filtered = currLetters.filter((c) => c !== opt);
        nextStr = filtered.length > 0 ? filtered.join('') : opt;
      } else {
        nextStr = [...currLetters, opt].sort().join('');
      }
    }
    tokens[qIndex] = nextStr;
    onChangeKunciText(tokens.slice(0, safeTotalSoal).join(' '));
  }

  const filteredMapModalExams = React.useMemo(() => {
    return sortedAllExams.filter((e) => {
      if (
        mapModalAngkatanFilter !== 'SEMUA' &&
        detectAngkatanFromKelas(e.kelas) !== mapModalAngkatanFilter
      ) {
        return false;
      }
      return true;
    });
  }, [sortedAllExams, mapModalAngkatanFilter]);

  function toggleCheckMapExamId(examId: string) {
    setCheckedMapExamIds((prev) =>
      prev.includes(examId) ? prev.filter((id) => id !== examId) : [...prev, examId]
    );
  }

  function openMapIdentityModalWithDefaults() {
    const validExisting = checkedMapExamIds.filter((id) => exams.some((e) => e.id === id));
    if (validExisting.length === 0) {
      const defaultIds = (visibleExams.length > 0 ? visibleExams : exams).map((e) => e.id);
      setCheckedMapExamIds(defaultIds);
    } else {
      setCheckedMapExamIds(validExisting);
    }
    setMapModalAngkatanFilter(filterAngkatanCard);
    setShowMapIdentityModal(true);
  }

  React.useEffect(() => {
    if (openMapIdentityTrigger && openMapIdentityTrigger > 0) {
      openMapIdentityModalWithDefaults();
    }
  }, [openMapIdentityTrigger]);

  async function handleDownloadSelectedMapIdentitiesPdf() {
    const selectedExams = sortedAllExams.filter((e) => checkedMapExamIds.includes(e.id));
    if (selectedExams.length === 0) {
      showNotification(
        'Silakan centang minimal 1 paket ujian yang ingin dibuatkan PDF Identitas Map Soal.',
        'warning'
      );
      return;
    }

    const items: ExamFolderIdentityItem[] = selectedExams.map((ex) => {
      const resolved = resolveStudentsForExamPrint(ex);
      return {
        exam: ex,
        kelasLabel: resolved.targetKelasLabel,
        students: resolved.targetStudents,
      };
    });

    const ok = await generateExamFolderIdentityPdf({
      items,
      layoutMode: mapIdentityLayout,
      schoolName: mapSchoolName,
      tahunAjaran: mapTahunAjaran,
      spareSheets: mapSpareSheets,
      hariTanggal: mapHariTanggal,
      waktuLabel: mapWaktuLabel,
      ruangLabel: mapRuangLabel,
      onNotify: (msg) => showNotification(msg, 'warning'),
    });

    if (ok) {
      showNotification(
        `PDF Identitas Map Soal untuk ${items.length} Paket Ujian berhasil diunduh!`
      );
      setShowMapIdentityModal(false);
    }
  }

  // Filter & Helper Modal Download Semua LJK Bank Soal
  const filteredBatchLjkExams = React.useMemo(() => {
    return sortedAllExams.filter((e) => {
      if (
        batchLjkAngkatanFilter !== 'SEMUA' &&
        detectAngkatanFromKelas(e.kelas) !== batchLjkAngkatanFilter
      ) {
        return false;
      }
      if (
        batchLjkDateFilter !== 'SEMUA' &&
        resolveExamSchedule(e).dateKey !== batchLjkDateFilter
      ) {
        return false;
      }
      return true;
    });
  }, [sortedAllExams, batchLjkAngkatanFilter, batchLjkDateFilter]);

  const filteredBatchLjkDateGroups = React.useMemo(
    () => groupExamsByDate(filteredBatchLjkExams),
    [filteredBatchLjkExams]
  );

  const selectedBatchLjkStats = React.useMemo(() => {
    const selectedList = sortedAllExams.filter((e) => checkedBatchLjkExamIds.includes(e.id));
    let totalSheets = 0;
    let totalA4Pages = 0;
    const distinctDates = new Set<string>();
    for (const ex of selectedList) {
      const { targetStudents } = resolveStudentsForExamPrint(ex);
      totalSheets += targetStudents.length;
      totalA4Pages += Math.ceil(targetStudents.length / 2);
      distinctDates.add(resolveExamSchedule(ex).dateKey);
    }
    return {
      examsCount: selectedList.length,
      totalSheets,
      totalA4Pages,
      datesCount: distinctDates.size,
    };
  }, [sortedAllExams, checkedBatchLjkExamIds, students, printClassOverrideByExam, guruPrintJumlahSiswa]);

  function toggleBatchLjkExamId(examId: string) {
    setCheckedBatchLjkExamIds((prev) =>
      prev.includes(examId) ? prev.filter((id) => id !== examId) : [...prev, examId]
    );
  }

  function openBatchLjkModalWithDefaults(preferFromCheckedCards = false) {
    const validCardChecked = checkedMapExamIds.filter((id) =>
      sortedAllExams.some((e) => e.id === id)
    );
    const validExistingBatch = checkedBatchLjkExamIds.filter((id) =>
      sortedAllExams.some((e) => e.id === id)
    );

    if (preferFromCheckedCards && validCardChecked.length > 0) {
      setCheckedBatchLjkExamIds(validCardChecked);
    } else if (validExistingBatch.length > 0) {
      setCheckedBatchLjkExamIds(validExistingBatch);
    } else if (validCardChecked.length > 0) {
      setCheckedBatchLjkExamIds(validCardChecked);
    } else {
      setCheckedBatchLjkExamIds(
        (visibleExams.length > 0 ? visibleExams : sortedAllExams).map((e) => e.id)
      );
    }
    setBatchLjkAngkatanFilter(filterAngkatanCard);
    setBatchLjkDateFilter(filterTanggalCard);
    setShowBatchLjkModal(true);
  }

  React.useEffect(() => {
    if (openBatchLjkTrigger && openBatchLjkTrigger > 0) {
      openBatchLjkModalWithDefaults(false);
    }
  }, [openBatchLjkTrigger]);

  async function handleDownloadSelectedBatchLjkPdf(overrideExamList?: Exam[]) {
    if (batchLjkGenerating) return;
    const chosenExams =
      overrideExamList ||
      sortedAllExams.filter((e) => checkedBatchLjkExamIds.includes(e.id));

    if (chosenExams.length === 0) {
      showNotification(
        'Silakan pilih minimal 1 bank soal atau klik "Pilih Semua Bank Soal" untuk mengunduh LJK PDF.',
        'warning'
      );
      return;
    }

    const items: BatchLjkExamItem[] = chosenExams.map((ex) => {
      const resolved = resolveStudentsForExamPrint(ex);
      const sched = resolveExamSchedule(ex);
      return {
        exam: ex,
        kelasLabel: resolved.targetKelasLabel,
        students: resolved.targetStudents,
        dateKey: sched.dateKey,
        dateLabel: sched.shortLabel,
      };
    });

    setBatchLjkGenerating(true);
    setBatchLjkProgress({
      doneExams: 0,
      totalExams: items.length,
      doneSheets: 0,
      totalSheets: items.reduce((s, it) => s + it.students.length, 0),
      currentLabel: 'Menyiapkan dokumen LJK PDF...',
    });

    try {
      const res = await generateBatchExamsLJKPdf({
        items,
        mode: batchLjkMode,
        packMode: batchLjkPackMode,
        onProgress: (prog) => setBatchLjkProgress(prog),
        onNotify: (msg) => showNotification(msg, 'warning'),
      });
      if (res.ok) {
        showNotification(
          `Berhasil mengunduh ${res.filesCount} file PDF LJK untuk ${items.length} Bank Soal (${res.totalSheets} lembar LJK siap cetak)!`
        );
        setShowBatchLjkModal(false);
      }
    } catch {
      showNotification(
        'Gagal menyusun PDF LJK massal. Coba gunakan opsi "Pisah per Tanggal Ujian" jika jumlah bank soal sangat banyak.',
        'warning'
      );
    } finally {
      setBatchLjkGenerating(false);
      setBatchLjkProgress(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* HALAMAN AWAL: 2 Baris Terstruktur (Judul + Aksi Utama di Atas, Filter + Cetak/Administrasi di Bawah) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Baris 1: Judul Halaman & Aksi Utama */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                Bank Soal &amp; Jadwal Ujian
              </h1>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                · {visibleExams.length} Paket
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Diurutkan otomatis dari tanggal ujian paling awal · Tersimpan aman di Cloud Firebase
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedExam && (
              <button
                type="button"
                onClick={() => {
                  const { targetKelasLabel } = resolveStudentsForExamPrint(selectedExam);
                  onStartFullscreenScan(selectedExam, targetKelasLabel);
                }}
                className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
              >
                <ScanLine className="w-4 h-4 shrink-0" />
                <span>Scan LJK Sekarang</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedFormAngkatan('');
                const defaultDate = examDateInput || '2026-12-11';
                setExamDateInput(defaultDate);
                onChangeNamaUjian(formatExamNameWithIsoDate(namaUjian, defaultDate));
                setShowKeyFormModal(true);
              }}
              className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Paket Ujian Baru</span>
            </button>
          </div>
        </div>

        {/* Baris 2: Filter Jadwal/Kelas (Kiri) & Menu Cetak/Administrasi (Kanan) */}
        <div className="pt-3.5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Kelompok Filter */}
          <div className="flex flex-wrap items-center gap-2">
            {allDateGroups.length > 1 && (
              <select
                value={filterTanggalCard}
                onChange={(e) => setFilterTanggalCard(e.target.value)}
                aria-label="Filter Tanggal Ujian"
                className="h-9 border border-slate-200 bg-slate-50 hover:bg-white rounded-lg px-3 text-xs font-semibold text-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <option value="SEMUA">Semua Tanggal ({allDateGroups.length} Hari)</option>
                {allDateGroups.map((grp) => (
                  <option key={grp.dateKey} value={grp.dateKey}>
                    {grp.dayIndex ? `Hari ${grp.dayIndex} · ` : ''}
                    {grp.shortLabel} ({grp.exams.length} Paket)
                  </option>
                ))}
              </select>
            )}

            <select
              value={filterAngkatanCard}
              onChange={(e) => {
                const val = e.target.value as 'SEMUA' | 'Kelas 10' | 'Kelas 11' | 'Kelas 12';
                setFilterAngkatanCard(val);
                setFilterKelasCard('SEMUA');
              }}
              aria-label="Filter Angkatan"
              className="h-9 border border-slate-200 bg-slate-50 hover:bg-white rounded-lg px-3 text-xs font-semibold text-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="SEMUA">Semua Angkatan ({exams.length} Paket)</option>
              {ANGKATAN_OPTIONS.map((ang) => {
                const count = exams.filter((e) => detectAngkatanFromKelas(e.kelas) === ang).length;
                return (
                  <option key={ang} value={ang}>
                    Angkatan {ang} ({count} Paket)
                  </option>
                );
              })}
            </select>

            {filterAngkatanCard !== 'SEMUA' && cardClassesForSelectedAngkatan.length > 0 && (
              <select
                value={filterKelasCard}
                onChange={(e) => setFilterKelasCard(e.target.value)}
                aria-label="Filter Rombel Kelas"
                className="h-9 border border-blue-300 bg-blue-50/50 rounded-lg px-3 text-xs font-semibold text-blue-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <option value="SEMUA">
                  Semua Rombel {filterAngkatanCard} ({cardClassesForSelectedAngkatan.length} Kelas)
                </option>
                {cardClassesForSelectedAngkatan.map((kls) => (
                  <option key={kls} value={kls}>
                    {kls}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Kelompok Menu Cetak PDF & Cadangan Data */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openMapIdentityModalWithDefaults}
              className="h-9 px-3 bg-white hover:bg-emerald-50 text-slate-800 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              title="Download PDF Identitas Semua Paket Ujian yang dicentang untuk Map Soal"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                Identitas Map Soal (PDF)
                {checkedMapExamIds.length > 0 ? ` · ${checkedMapExamIds.length}` : ''}
              </span>
            </button>

            {exams.length > 0 && (
              <button
                type="button"
                onClick={() => openBatchLjkModalWithDefaults(true)}
                className="h-9 px-3 bg-white hover:bg-indigo-50 text-slate-800 hover:text-indigo-800 border border-slate-200 hover:border-indigo-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                title="Download semua LJK bank soal dalam PDF (bisa pilih dengan klik atau semua bank soal)"
              >
                <FileDown className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>
                  Download Semua LJK (PDF)
                  {checkedMapExamIds.length > 0 ? ` · ${checkedMapExamIds.length}` : ''}
                </span>
              </button>
            )}

            {onGenerateAsasPreset62 && missingAsasCount > 0 && (
              <button
                type="button"
                disabled={loading}
                onClick={onGenerateAsasPreset62}
                className="h-9 px-3 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 disabled:opacity-50 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Tambahkan paket bank soal ASAS Ganjil 2026/2027 yang belum ada tanpa menimpa soal yang sudah dibuat"
              >
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {loading
                    ? 'Menyimpan Paket...'
                    : missingAsasCount === 62
                    ? 'Buat 62 Paket ASAS'
                    : `Lengkapi ${missingAsasCount} Paket ASAS`}
                </span>
              </button>
            )}

            {onExportExamsBackup && exams.length > 0 && (
              <button
                type="button"
                onClick={onExportExamsBackup}
                className="h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Simpan cadangan semua paket ujian ke file (.json)"
              >
                <Download className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Backup</span>
              </button>
            )}

            {onImportExamsBackup && (
              <label
                className="h-9 px-3 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Pulihkan paket ujian dari file Backup (.json)"
              >
                <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>Pulihkan</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={onImportExamsBackup}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* DAFTAR KARTU PAKET UJIAN: Bersih, Ringan, Tidak Menumpuk */}
      {visibleExams.length === 0 ? (
        exams.length > 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl py-10 px-4 text-center space-y-3 shadow-xs">
            <p className="text-sm font-bold text-slate-800">
              Tidak ada bank soal pada filter tanggal / kelas ini
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Seluruh <strong>{exams.length} paket bank soal</strong> Anda tetap tersimpan aman di
              Cloud Firebase.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterTanggalCard('SEMUA');
                setFilterAngkatanCard('SEMUA');
                setFilterKelasCard('SEMUA');
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Tampilkan Semua Tanggal &amp; Kelas ({exams.length} Paket)
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl py-12 px-4 text-center space-y-3 shadow-xs">
            <p className="text-sm font-bold text-slate-800">
              Belum Ada Paket Ujian Tersimpan
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Klik tombol di bawah untuk langsung membuat 62 Paket Bank Soal ASAS Ganjil 2026/2027 (Kelas Lengkap), buat paket baru, atau pulihkan dari Backup (.json).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {onGenerateAsasPreset62 && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={onGenerateAsasPreset62}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <CheckSquare className="w-4 h-4" />
                  {loading ? 'Membuat 62 Paket...' : 'Buat Langsung 62 Paket ASAS 2026/2027'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectedFormAngkatan('');
                  const defaultDate = examDateInput || '2026-12-11';
                  setExamDateInput(defaultDate);
                  onChangeNamaUjian(formatExamNameWithIsoDate(namaUjian, defaultDate));
                  setShowKeyFormModal(true);
                }}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Buat Paket Ujian / Upload Kunci
              </button>

            {onForceSyncExamsToCloud && (
              <button
                type="button"
                disabled={loading}
                onClick={onForceSyncExamsToCloud}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Sinkronkan Cloud Firebase
              </button>
            )}

            {onImportExamsBackup && (
              <label className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Impor File Backup (.json)
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={onImportExamsBackup}
                  className="hidden"
                />
              </label>
            )}
            </div>
          </div>
        )
      ) : (
        <div className="space-y-3">
          {/* BAR MENU CEKLIS & DOWNLOAD IDENTITAS MAP SOAL (PDF) */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <label className="inline-flex items-center gap-2 font-bold text-emerald-950 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={
                    visibleExams.length > 0 &&
                    visibleExams.every((ex) => checkedMapExamIds.includes(ex.id))
                  }
                  onChange={() => {
                    const allVisibleChecked =
                      visibleExams.length > 0 &&
                      visibleExams.every((ex) => checkedMapExamIds.includes(ex.id));
                    if (allVisibleChecked) {
                      const visibleSet = new Set(visibleExams.map((e) => e.id));
                      setCheckedMapExamIds((prev) => prev.filter((id) => !visibleSet.has(id)));
                    } else {
                      const combined = Array.from(
                        new Set([...checkedMapExamIds, ...visibleExams.map((e) => e.id)])
                      );
                      setCheckedMapExamIds(combined);
                    }
                  }}
                  className="rounded text-emerald-600 w-4 h-4 cursor-pointer"
                />
                <span>Centang Semua Paket ({visibleExams.length})</span>
              </label>
              <span className="text-emerald-800">
                · Terpilih <strong className="font-mono">{checkedMapExamIds.length} Paket</strong> untuk dibuatkan Identitas Map Soal
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openMapIdentityModalWithDefaults}
                className="px-3 py-1.5 bg-white hover:bg-emerald-100/70 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Pilih Daftar Paket &amp; Ukuran</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (checkedMapExamIds.length === 0) {
                    openMapIdentityModalWithDefaults();
                  } else {
                    handleDownloadSelectedMapIdentitiesPdf();
                  }
                }}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Download PDF Identitas Map Soal
                  {checkedMapExamIds.length > 0 ? ` (${checkedMapExamIds.length} Paket)` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openBatchLjkModalWithDefaults(true)}
                className="px-3.5 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Download LJK Bank Soal (PDF)
                  {checkedMapExamIds.length > 0 ? ` (${checkedMapExamIds.length} Paket)` : ''}
                </span>
              </button>
            </div>
          </div>

          {/* DAFTAR BANK SOAL DIKELOMPOKKAN PER TANGGAL (URUTAN PALING AWAL DI ATAS) */}
          <div className="space-y-5">
            {visibleDateGroups.map((group) => {
              const allGroupChecked =
                group.exams.length > 0 &&
                group.exams.every((ex) => checkedMapExamIds.includes(ex.id));

              return (
                <section
                  key={group.dateKey}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs"
                >
                  {/* HEADER TANGGAL UJIAN */}
                  <div
                    className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                      group.hasDate
                        ? 'bg-slate-900 text-white border-slate-800'
                        : 'bg-slate-100 text-slate-800 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Calendar
                        className={`w-4 h-4 shrink-0 ${
                          group.hasDate ? 'text-blue-400' : 'text-slate-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm sm:text-base font-bold leading-tight">
                            {group.displayLabel}
                          </h2>
                          {group.dayIndex === 1 && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wide">
                              Hari Ke-1 · Ujian Paling Awal
                            </span>
                          )}
                          {group.dayIndex && group.dayIndex > 1 && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-200 border border-slate-700 text-[10px] font-semibold">
                              Hari Ke-{group.dayIndex}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <label
                        className={`inline-flex items-center gap-1.5 cursor-pointer select-none font-semibold ${
                          group.hasDate ? 'text-slate-200 hover:text-white' : 'text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={allGroupChecked}
                          onChange={() => {
                            const groupIds = group.exams.map((e) => e.id);
                            if (allGroupChecked) {
                              const set = new Set(groupIds);
                              setCheckedMapExamIds((prev) => prev.filter((id) => !set.has(id)));
                            } else {
                              setCheckedMapExamIds((prev) =>
                                Array.from(new Set([...prev, ...groupIds]))
                              );
                            }
                          }}
                          className="rounded text-emerald-500 w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Centang Hari Ini</span>
                      </label>
                      <span
                        className={`font-mono font-bold px-2.5 py-0.5 rounded-lg ${
                          group.hasDate
                            ? 'bg-slate-800 text-blue-300'
                            : 'bg-white text-slate-700 border border-slate-300'
                        }`}
                      >
                        {group.exams.length} Bank Soal
                      </span>
                    </div>
                  </div>

                  {/* BANK SOAL DI BAWAH TANGGAL TERSEBUT */}
                  <div className="p-3.5 sm:p-4 bg-slate-50/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {group.exams.map((ex) => {
                      const { targetKelasLabel, targetStudents, hasRegisteredRoster } =
                        resolveStudentsForExamPrint(ex);
                      const targetTotal = targetStudents.length;
                      const scannedCount =
                        resultsCountByExamAndClass(ex.id, targetKelasLabel) ||
                        resultsCountByExamAndClass(ex.id, ex.kelas);
                      const isSelected = selectedExam?.id === ex.id;
                      const keyEntries = Object.values(ex.kunciJawaban || {});
                      const pgkCount = keyEntries.filter(
                        (k) => k && (k.type === 'PGK' || (Array.isArray(k.answers) && k.answers.length > 1))
                      ).length;
                      const pgCount = Math.max(0, ex.jumlahSoal - pgkCount);

                      return (
                        <div
                          key={ex.id}
                          onClick={() => onSelectExamId(ex.id)}
                          className={`bg-white border rounded-xl p-3.5 flex flex-col justify-between gap-3.5 transition-all cursor-pointer shadow-2xs ${
                            isSelected
                              ? 'border-blue-600 ring-2 ring-blue-600/15'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checkedMapExamIds.includes(ex.id)}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={() => toggleCheckMapExamId(ex.id)}
                                  title="Centang paket ini untuk cetak PDF Identitas Map Soal"
                                  className="mt-1 rounded text-emerald-600 cursor-pointer shrink-0 w-4 h-4"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-blue-700 truncate">
                                    {targetKelasLabel}
                                  </div>
                                  <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug mt-0.5 line-clamp-2">
                                    {ex.mapel}
                                  </h3>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteExam(ex);
                                }}
                                title="Hapus paket ujian ini (dengan konfirmasi)"
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums pt-0.5">
                              <span>
                                {ex.jumlahSoal} Soal
                                {pgkCount > 0 ? ` (${pgCount} PG + ${pgkCount} PGK)` : ''}
                              </span>
                              <span>
                                Terkoreksi:{' '}
                                <strong className="text-slate-900">
                                  {scannedCount}/{targetTotal}
                                </strong>
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-500 truncate">
                              {hasRegisteredRoster
                                ? `✓ ${targetStudents.length} Siswa Lengkap (${targetKelasLabel})`
                                : `• ${targetStudents.length} LJK Presensi (${targetKelasLabel})`}
                            </div>
                          </div>

                          {/* 2 Tombol Rapi: Mulai Scan & Cetak/Kunci */}
                          <div className="pt-2.5 border-t border-slate-100 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onStartFullscreenScan(ex, targetKelasLabel);
                              }}
                              className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <ScanLine className="w-3.5 h-3.5 shrink-0" />
                              Mulai Scan
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openManageExamModal(ex, 'cetak');
                              }}
                              className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                              title="Menu Cetak LJK, Edit Kunci Jawaban & Pilih Kelas Siswa"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                              Cetak &amp; Kunci
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL 1: MENU KELOLA PAKET UJIAN (CETAK LJK, PILIH KELAS SISWA & PETA KUNCI JAWABAN) */}
      {activeManagedExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-blue-600 block">
                  {activeManagedExam.namaUjian} · {activeManagedExam.kelas}
                </span>
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {activeManagedExam.mapel} ({activeManagedExam.jumlahSoal} Soal)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManagedExam(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sub-Tab di dalam Modal: 1. Cetak LJK & Kelas Siswa | 2. Kunci Jawaban */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => setManageTab('cetak')}
                className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  manageTab === 'cetak'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak LJK &amp; Siswa
              </button>
              <button
                type="button"
                onClick={() => setManageTab('kunci')}
                className={`py-2 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  manageTab === 'kunci'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                Kunci Jawaban ({activeManagedExam.jumlahSoal})
              </button>
            </div>

            {manageTab === 'cetak' ? (
              (() => {
                const currentExamId = activeManagedExam.id;
                const defaultSingle = resolveStudentsForExamPrint(activeManagedExam);
                const allAvailablePrintClasses = Array.from(
                  new Set([
                    defaultSingle.targetKelasLabel,
                    activeManagedExam.kelas,
                    ...registeredStudentClasses,
                    ...allClassOptions,
                  ].filter(Boolean))
                );
                const availablePrintClassesInAngkatan = allAvailablePrintClasses.filter(
                  (kls) => detectAngkatanFromKelas(kls) === selectedPrintAngkatan
                );
                const visiblePrintClasses =
                  availablePrintClassesInAngkatan.length > 0
                    ? availablePrintClassesInAngkatan
                    : [selectedPrintAngkatan];

                const checkedPrintClasses =
                  printMultiClassesByExam[currentExamId] &&
                  printMultiClassesByExam[currentExamId].length > 0
                    ? printMultiClassesByExam[currentExamId]
                    : [defaultSingle.targetKelasLabel];

                const {
                  targetKelasLabel,
                  targetStudents,
                  hasRegisteredRoster,
                  selectedClasses,
                } = resolveStudentsForMultiClasses(activeManagedExam, checkedPrintClasses);

                function togglePrintClass(kls: string) {
                  const exists = checkedPrintClasses.includes(kls);
                  let next: string[];
                  if (exists) {
                    next =
                      checkedPrintClasses.length <= 1
                        ? [kls]
                        : checkedPrintClasses.filter((c) => c !== kls);
                  } else {
                    next = [...checkedPrintClasses, kls];
                  }
                  setPrintMultiClassesByExam((prev) => ({
                    ...prev,
                    [currentExamId]: next,
                  }));
                  if (next[0]) {
                    setPrintClassOverrideByExam((prev) => ({
                      ...prev,
                      [currentExamId]: next[0],
                    }));
                  }
                }

                return (
                  <div className="space-y-4">
                    {/* Pengaturan Multi-Kelas / Rombel (Pilih Angkatan Dulu -> Baru Muncul Kelasnya) */}
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-800 block">
                              1. Pilih Angkatan Kelas Terlebih Dahulu
                            </span>
                            <span className="text-slate-500">
                              Pilih angkatan agar daftar rombel kelas tertata rapi &amp; tidak menumpuk
                            </span>
                          </div>
                        </div>

                        {/* Tab Pilihan Angkatan (Kelas 10, Kelas 11, Kelas 12) */}
                        <div className="grid grid-cols-3 gap-1.5">
                          {ANGKATAN_OPTIONS.map((ang) => {
                            const isActiveAng = selectedPrintAngkatan === ang;
                            const countInAng = allAvailablePrintClasses.filter(
                              (c) => detectAngkatanFromKelas(c) === ang
                            ).length;
                            return (
                              <button
                                key={ang}
                                type="button"
                                onClick={() => {
                                  setSelectedPrintAngkatan(ang);
                                  const classesOfAng = allAvailablePrintClasses.filter(
                                    (c) => detectAngkatanFromKelas(c) === ang
                                  );
                                  const firstKls = classesOfAng[0] || ang;
                                  setPrintMultiClassesByExam((prev) => ({
                                    ...prev,
                                    [currentExamId]: [firstKls],
                                  }));
                                  setPrintClassOverrideByExam((prev) => ({
                                    ...prev,
                                    [currentExamId]: firstKls,
                                  }));
                                }}
                                className={`py-2 px-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                  isActiveAng
                                    ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                    : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                                }`}
                              >
                                <span className="font-bold block text-xs">
                                  Angkatan {ang}
                                </span>
                                <span
                                  className={`text-[10px] font-mono ${
                                    isActiveAng ? 'text-blue-100' : 'text-slate-500'
                                  }`}
                                >
                                  {countInAng || 1} Rombel Kelas
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Langkah 2: Daftar Kelas pada Angkatan Terpilih */}
                      <div className="pt-2 border-t border-slate-200/80 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-800 block">
                              2. Centang Rombel pada Angkatan {selectedPrintAngkatan}
                            </span>
                            <span className="text-slate-500">
                              {selectedClasses.length} Kelas dipilih ({targetKelasLabel}) ·{' '}
                              {hasRegisteredRoster
                                ? `${targetStudents.length} nama siswa terdaftar`
                                : `${targetStudents.length} nomor presensi`}
                            </span>
                          </div>

                          {visiblePrintClasses.length > 1 && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setPrintMultiClassesByExam((prev) => ({
                                    ...prev,
                                    [currentExamId]: visiblePrintClasses,
                                  }))
                                }
                                className="px-2 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                              >
                                Centang Semua {selectedPrintAngkatan} ({visiblePrintClasses.length})
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPrintMultiClassesByExam((prev) => ({
                                    ...prev,
                                    [currentExamId]: [visiblePrintClasses[0] || selectedPrintAngkatan],
                                  }))
                                }
                                className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                              >
                                Reset (1 Kelas)
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-1 bg-white border border-slate-200 rounded-lg">
                          {visiblePrintClasses.map((kls) => {
                            const isChecked = checkedPrintClasses.includes(kls);
                            const studentCount = students.filter(
                              (s) => s.kelas.trim().toLowerCase() === kls.toLowerCase()
                            ).length;
                            return (
                              <label
                                key={kls}
                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md border text-xs cursor-pointer transition-colors ${
                                  isChecked
                                    ? 'bg-blue-50 border-blue-400 text-blue-950 font-bold'
                                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => togglePrintClass(kls)}
                                    className="rounded text-blue-600 shrink-0"
                                  />
                                  <span className="truncate">{kls}</span>
                                </div>
                                <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                  {studentCount > 0 ? `${studentCount} Siswa` : `${guruPrintJumlahSiswa} LJK`}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      {/* Tombol 1-Klik Terapkan / Salin Kunci Jawaban ke Kelas Tercentang Lainnya */}
                      {onCloneExamToClasses && selectedClasses.length > 1 && (
                        <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-blue-900 font-medium">
                            Ingin kunci jawaban <strong>{activeManagedExam.mapel}</strong> otomatis dibuat juga untuk {selectedClasses.length} kelas yang dicentang?
                          </span>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() =>
                              onCloneExamToClasses(activeManagedExam, selectedClasses)
                            }
                            className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold cursor-pointer shrink-0"
                          >
                            + Buat Paket Ujian ke {selectedClasses.length} Kelas Ini
                          </button>
                        </div>
                      )}

                      {!hasRegisteredRoster && (
                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                          <span className="text-slate-600">
                            Jumlah Lembar per Kelas (Jika belum upload daftar siswa):
                          </span>
                          <input
                            type="number"
                            min={2}
                            max={60}
                            value={guruPrintJumlahSiswa}
                            onChange={(e) =>
                              onChangeGuruPrintJumlahSiswa(Number(e.target.value))
                            }
                            className="w-16 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono font-bold text-center"
                          />
                        </div>
                      )}

                      {onImportStudents && (
                        <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-slate-600 inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-blue-600" />
                            Ingin nama siswa &amp; kelas tercetak lengkap?
                          </span>
                          <div className="flex items-center gap-1.5">
                            {onDownloadStudentTemplate && (
                              <button
                                type="button"
                                onClick={onDownloadStudentTemplate}
                                className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                Template
                              </button>
                            )}
                            <label className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                              <FileSpreadsheet className="w-3 h-3" />
                              <span>Upload Excel Siswa</span>
                              <input
                                type="file"
                                accept=".xlsx,.xls"
                                onChange={onImportStudents}
                                disabled={loading}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2 Pilihan Cetak LJK PDF (Hitam Putih 2-in-1) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const examForPrint: Exam = {
                            ...activeManagedExam,
                            kelas: selectedClasses[0] || targetKelasLabel,
                          };
                          generateTwoInOneLJKPdf({
                            mapel: activeManagedExam.mapel,
                            kelasLabel: targetKelasLabel,
                            namaUjian: activeManagedExam.namaUjian,
                            students: targetStudents,
                            exam: examForPrint,
                            onNotify: (msg) => showNotification(msg, 'warning'),
                          }).then((ok) => {
                            if (ok) {
                              showNotification(
                                `PDF LJK Hitam Putih 2-in-1 ${activeManagedExam.mapel} (${selectedClasses.length} Kelas · ${targetStudents.length} Siswa) berhasil diunduh!`
                              );
                            }
                          });
                        }}
                        className="p-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-left space-y-1 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <FileDown className="w-4 h-4 shrink-0" />
                          <span>
                            Cetak LJK Kosong ({selectedClasses.length} Kelas · {targetStudents.length} Siswa)
                          </span>
                        </div>
                        <p className="text-[11px] text-emerald-100 leading-snug">
                          PDF Hitam Putih (1 A4 = 2 Siswa) lengkap Nama Siswa, Kelas &amp; QR
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const examForPrint: Exam = {
                            ...activeManagedExam,
                            kelas: selectedClasses[0] || targetKelasLabel,
                          };
                          generateShadedExamLJKPdf({
                            exam: examForPrint,
                            students: targetStudents,
                            onNotify: (msg) => showNotification(msg, 'warning'),
                          }).then((ok) => {
                            if (ok) {
                              showNotification(
                                `PDF LJK Berarsir Jawaban ${activeManagedExam.mapel} (${selectedClasses.length} Kelas · ${targetStudents.length} Siswa) berhasil diunduh!`
                              );
                            }
                          });
                        }}
                        className="p-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-left space-y-1 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <CheckSquare className="w-4 h-4 shrink-0" />
                          <span>
                            Cetak LJK Arsiran ({selectedClasses.length} Kelas · {targetStudents.length} Siswa)
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug">
                          PDF LJK dengan bulatan terarsir otomatis sesuai kunci jawaban
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const itemsForClasses: ExamFolderIdentityItem[] =
                            selectedClasses.map((kls) => {
                              const res = resolveStudentsForSingleClass(kls, false);
                              return {
                                exam: { ...activeManagedExam, kelas: res.targetKelasLabel },
                                kelasLabel: res.targetKelasLabel,
                                students: res.targetStudents,
                              };
                            });
                          generateExamFolderIdentityPdf({
                            items: itemsForClasses,
                            layoutMode: mapIdentityLayout,
                            schoolName: mapSchoolName,
                            tahunAjaran: mapTahunAjaran,
                            spareSheets: mapSpareSheets,
                            onNotify: (msg) => showNotification(msg, 'warning'),
                          }).then((ok) => {
                            if (ok) {
                              showNotification(
                                `PDF Identitas Map Soal ${activeManagedExam.mapel} (${itemsForClasses.length} Kelas) berhasil diunduh!`
                              );
                            }
                          });
                        }}
                        className="sm:col-span-2 p-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-950 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs font-bold">
                          <Printer className="w-4 h-4 text-blue-700 shrink-0" />
                          <span>
                            Download Identitas Map Soal Paket Ini ({selectedClasses.length} Kelas Tercentang · PDF)
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-blue-700 shrink-0">
                          Unduh PDF →
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              (() => {
                const managedKeyList = Array.from(
                  { length: activeManagedExam.jumlahSoal },
                  (_, idx) => currentManagedKeyMap[String(idx + 1)]
                ).filter(Boolean);
                const managedPgkList = managedKeyList.filter(
                  (k) => k.type === 'PGK' || k.answers.length > 1
                );
                const managedMcList = managedKeyList.filter(
                  (k) => k.type !== 'PGK' && k.answers.length <= 1
                );
                const managedMcWeight = Number((managedMcList[0]?.weight ?? 0).toFixed(2));
                const managedPgkWeight = Number((managedPgkList[0]?.weight ?? 0).toFixed(2));
                const managedMcSub = Number(
                  managedMcList.reduce((acc, k) => acc + (k.weight || 0), 0).toFixed(1)
                );
                const managedPgkSub = Number(
                  managedPgkList.reduce((acc, k) => acc + (k.weight || 0), 0).toFixed(1)
                );
                const managedTotalMax = Number((managedMcSub + managedPgkSub).toFixed(1));
                const managedMcPct =
                  managedTotalMax > 0
                    ? Number(((managedMcSub / managedTotalMax) * 100).toFixed(1))
                    : 0;
                const managedPgkPct =
                  managedTotalMax > 0
                    ? Number(((managedPgkSub / managedTotalMax) * 100).toFixed(1))
                    : 0;
                const editingKeyObj = editingManagedKeyNo
                  ? currentManagedKeyMap[editingManagedKeyNo]
                  : null;
                const editingIsPgk = Boolean(
                  editingKeyObj && (editingKeyObj.type === 'PGK' || editingKeyObj.answers.length > 1)
                );

                return (
                  <div className="space-y-3">
                    {/* Ringkasan Persentase Bobot Soal PG Biasa & PG Kompleks */}
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-bold text-slate-900 block">
                          Komposisi &amp; Persentase Bobot ({activeManagedExam.jumlahSoal} Soal)
                        </span>
                        <span className="text-slate-600 font-mono">
                          {managedMcList.length} PG Biasa ({managedMcPct}% · @{managedMcWeight}%/soal) +{' '}
                          {managedPgkList.length} PG Kompleks ({managedPgkPct}% · @{managedPgkWeight}%/soal) ={' '}
                          <strong className="text-emerald-700">
                            {managedTotalMax}% (Nilai Akhir 100)
                          </strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditExamModal(activeManagedExam)}
                        className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        Edit Lengkap / Bobot (%)
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-800">
                        Ketuk nomor soal di bawah untuk langsung edit kunci jawaban (MC / MA)
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onDownloadKeyTemplate}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Template Kunci (.xlsx)
                        </button>
                        <label className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>Upload Excel ke Paket Ini</span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={async (e) => {
                              await onUploadKeyExcel(e, activeManagedExam);
                              setDraftManagedKeys(null);
                              setHasUnsavedKeyEdits(false);
                              setEditingManagedKeyNo(null);
                            }}
                            disabled={loading}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Panel Edit Langsung 1 Nomor Kunci Jawaban */}
                    {editingManagedKeyNo && editingKeyObj && (
                      <div className="p-3 bg-blue-50 border border-blue-300 rounded-xl space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-blue-950">
                            Edit Kunci No.{editingManagedKeyNo.padStart(2, '0')} · Saat ini:{' '}
                            <span className="font-mono text-blue-700">
                              {editingKeyObj.answers.join('')} ({editingIsPgk ? 'PG Kompleks / MA' : 'PG Biasa / MC'})
                            </span>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleSwitchManagedKeyType(editingManagedKeyNo, 'PG')}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                !editingIsPgk
                                  ? 'bg-slate-900 text-white'
                                  : 'bg-white border border-slate-300 text-slate-700'
                              }`}
                            >
                              PG Biasa (MC)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSwitchManagedKeyType(editingManagedKeyNo, 'PGK')}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                editingIsPgk
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-white border border-slate-300 text-slate-700'
                              }`}
                            >
                              PG Kompleks (MA)
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-700">
                              {editingIsPgk ? 'Pilih >1 huruf:' : 'Pilih 1 huruf:'}
                            </span>
                            {OPTIONS.map((opt) => {
                              const isChosen = editingKeyObj.answers.includes(opt);
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() =>
                                    handleToggleManagedKeyOption(editingManagedKeyNo, opt)
                                  }
                                  className={`w-8 h-8 rounded-lg font-mono font-bold transition-colors cursor-pointer ${
                                    isChosen
                                      ? 'bg-blue-600 text-white shadow-xs'
                                      : 'bg-white hover:bg-blue-100 border border-slate-300 text-slate-800'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <label className="text-[11px] font-semibold text-slate-700">
                              Bobot:
                            </label>
                            <input
                              type="number"
                              step="any"
                              min={0.05}
                              max={100}
                              value={editingWeightInput}
                              onChange={(e) => {
                                const raw = e.target.value;
                                setEditingWeightInput(raw);
                                const parsed = parseFloat(raw.replace(',', '.'));
                                if (Number.isFinite(parsed) && parsed >= 0.05) {
                                  updateDraftKeyQuestion(editingManagedKeyNo, (curr) => ({
                                    ...curr,
                                    weight: Math.min(100, parsed),
                                  }));
                                }
                              }}
                              onBlur={() => {
                                const parsed = parseFloat(editingWeightInput.replace(',', '.'));
                                const clamped =
                                  Number.isFinite(parsed) && parsed >= 0.05
                                    ? Math.min(100, parsed)
                                    : editingKeyObj.weight;
                                setEditingWeightInput(String(clamped));
                                if (clamped !== editingKeyObj.weight) {
                                  updateDraftKeyQuestion(editingManagedKeyNo, (curr) => ({
                                    ...curr,
                                    weight: clamped,
                                  }));
                                }
                              }}
                              className="w-20 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono font-bold text-center"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingManagedKeyNo(null)}
                              className="px-2.5 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                            >
                              Selesai
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Bar Simpan Perubahan Kunci Jawaban jika sudah ada nomor yang diedit */}
                    {hasUnsavedKeyEdits && (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-emerald-950">
                          Ada perubahan kunci/bobot yang belum disimpan (nilai siswa akan otomatis menyesuaikan).
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleAutoBalanceDraftKeysTo100}
                            className="px-2.5 py-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            Auto-Pas 100%
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDraftManagedKeys(null);
                              setHasUnsavedKeyEdits(false);
                              setEditingManagedKeyNo(null);
                            }}
                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            disabled={savingKeyEdits}
                            onClick={handleSaveManagedKeyEdits}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            {savingKeyEdits ? 'Menyimpan...' : 'Simpan & Hitung Ulang Nilai'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5 text-xs font-mono tabular-nums max-h-60 overflow-y-auto p-1">
                      {Array.from({ length: activeManagedExam.jumlahSoal }, (_, i) => {
                        const qNo = String(i + 1);
                        const k = currentManagedKeyMap[qNo];
                        if (!k) return null;
                        const isPgk = k.type === 'PGK' || k.answers.length > 1;
                        const isEditing = editingManagedKeyNo === qNo;
                        return (
                          <button
                            key={qNo}
                            type="button"
                            onClick={() => {
                              if (editingManagedKeyNo === qNo) {
                                setEditingManagedKeyNo(null);
                              } else {
                                setEditingManagedKeyNo(qNo);
                                setEditingWeightInput(String(k.weight));
                              }
                            }}
                            title={`Klik untuk edit No.${qNo} (${isPgk ? 'MA/PGK' : 'MC/PG'}) · Kunci: ${k.answers.join('')} · Bobot: ${k.weight} poin`}
                            className={`px-2 py-1.5 rounded-lg border flex flex-col justify-between gap-0.5 text-left transition-all cursor-pointer ${
                              isEditing
                                ? 'ring-2 ring-blue-600 bg-blue-100 border-blue-600 text-blue-950'
                                : isPgk
                                ? 'bg-blue-50/70 hover:bg-blue-100/70 border-blue-300 text-blue-950'
                                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px] w-full">
                              <span className="text-slate-500">
                                {qNo.padStart(2, '0')}
                              </span>
                              <span
                                className={`text-[8px] font-bold ${
                                  isPgk ? 'text-blue-600' : 'text-slate-400'
                                }`}
                              >
                                {isPgk ? `MA·${k.weight}` : `MC·${k.weight}`}
                              </span>
                            </div>
                            <span className="font-bold truncate">{k.answers.join('')}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = activeManagedExam;
                  setManagedExam(null);
                  setConfirmDeleteExam(target);
                }}
                className="px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Paket Ini
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManagedExam(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const { targetKelasLabel } =
                      resolveStudentsForExamPrint(activeManagedExam);
                    setManagedExam(null);
                    onStartFullscreenScan(activeManagedExam, targetKelasLabel);
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  Mulai Scan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: BUAT / EDIT PAKET UJIAN & UPLOAD KUNCI JAWABAN OTOMATIS */}
      {showKeyFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Buat / Edit Paket Ujian &amp; Kunci Jawaban LJK
                </h3>
                <p className="text-xs text-slate-500">
                  Bisa centang lebih dari satu kelas sekaligus agar pembuatan paket ujian cepat &amp; mudah
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyFormModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Opsi A: Upload Excel Kunci Otomatis (Paling Atas agar Cepat & Ringkas) */}
            <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-emerald-950 block">
                    Cara Cepat — Upload Kunci Jawaban LJK Otomatis (.xlsx)
                  </span>
                  <span className="text-[11px] text-emerald-800">
                    Otomatis diterapkan ke <strong>{effectiveSelectedKelasList.length} kelas yang dicentang</strong> ({effectiveSelectedKelasList.join(', ')})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onDownloadKeyTemplate}
                  className="px-2.5 py-1.5 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Template Kunci (.xlsx)
                </button>
              </div>
              <label className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer transition-colors">
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>
                  Upload Excel Kunci Jawaban ke {effectiveSelectedKelasList.length} Kelas Terpilih (.xlsx)
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={async (e) => {
                    await onUploadKeyExcel(e);
                    setShowKeyFormModal(false);
                  }}
                  disabled={loading}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2 p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                {/* LANGKAH 1A: PILIH ANGKATAN DULU (Kelas 10 / Kelas 11 / Kelas 12) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="font-bold text-slate-900 block">
                        1. Pilih Angkatan Kelas Terlebih Dahulu
                      </label>
                      <span className="text-[11px] text-slate-500">
                        Klik angkatan (Kelas 10, 11, atau 12) agar daftar rombel kelas tidak menumpuk
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleCustomGuruKelas}
                      className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                    >
                      {isCustomGuruKelas ? 'Tutup Input Rombel' : '+ Tambah / Ketik Kelas'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {ANGKATAN_OPTIONS.map((ang) => {
                      const isActiveAngkatan = selectedFormAngkatan === ang;
                      const listInAng = classesByAngkatan[ang] || [];
                      const checkedInAngCount = selectedKelasList.filter(
                        (c) => detectAngkatanFromKelas(c) === ang
                      ).length;

                      return (
                        <button
                          key={ang}
                          type="button"
                          onClick={() => handleSelectFormAngkatan(ang)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            isActiveAngkatan
                              ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                              : 'bg-white hover:bg-blue-50/60 border-slate-200 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-xs">Angkatan {ang}</span>
                            {checkedInAngCount > 0 && (
                              <span
                                className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                                  isActiveAngkatan
                                    ? 'bg-blue-800 text-white'
                                    : 'bg-blue-100 text-blue-800'
                                }`}
                              >
                                {checkedInAngCount} dipilih
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-mono block mt-0.5 ${
                              isActiveAngkatan ? 'text-blue-100' : 'text-slate-500'
                            }`}
                          >
                            {listInAng.length} Rombel Kelas
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isCustomGuruKelas && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customGuruKelasText}
                      onChange={(e) => onChangeCustomGuruKelasText(e.target.value)}
                      placeholder="Ketik 1 atau beberapa kelas pisahkan koma (Mis: 10 A, 10 B, 10 C)"
                      className="flex-1 border border-blue-500 bg-white rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomClassesToSelection}
                      className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold cursor-pointer shrink-0"
                    >
                      + Tambahkan &amp; Centang
                    </button>
                  </div>
                )}

                {/* LANGKAH 1B: BARU MUNCUL DAFTAR ROMBEL / KELAS SESUAI ANGKATAN YANG DIPILIH */}
                {!selectedFormAngkatan ? (
                  <div className="p-3 bg-white border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500">
                    Silakan pilih salah satu <strong>Angkatan Kelas (Kelas 10 / Kelas 11 / Kelas 12)</strong> di atas terlebih dahulu untuk menampilkan daftar rombel kelasnya.
                  </div>
                ) : (
                  <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-800 block">
                          Daftar Rombel / Kelas — Angkatan {selectedFormAngkatan}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Tercentang:{' '}
                          <strong className="text-blue-700">
                            {effectiveSelectedKelasList.length} Kelas ({effectiveSelectedKelasList.join(', ')})
                          </strong>
                        </span>
                      </div>

                      {classesForActiveFormAngkatan.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onChangeSelectedKelasList(classesForActiveFormAngkatan);
                              if (classesForActiveFormAngkatan[0]) {
                                onChangeKelasGuru(classesForActiveFormAngkatan[0]);
                              }
                            }}
                            className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            Centang Semua {selectedFormAngkatan} ({classesForActiveFormAngkatan.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const first = classesForActiveFormAngkatan[0] || selectedFormAngkatan;
                              onChangeSelectedKelasList([first]);
                              onChangeKelasGuru(first);
                            }}
                            className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                          >
                            Reset (1 Kelas)
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-1 bg-white border border-slate-200 rounded-lg">
                      {classesForActiveFormAngkatan.map((kls) => {
                        const isChecked = selectedKelasList.includes(kls);
                        const countSiswa = students.filter(
                          (s) => s.kelas.trim().toLowerCase() === kls.toLowerCase()
                        ).length;

                        return (
                          <label
                            key={kls}
                            className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-blue-50 border-blue-500 text-blue-950 font-bold shadow-2xs'
                                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleKelasCheckbox(kls)}
                                className="rounded text-blue-600 shrink-0"
                              />
                              <span className="truncate">{kls}</span>
                            </div>
                            {countSiswa > 0 && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-600 shrink-0">
                                {countSiswa} Siswa
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  2. Filter Jenjang Mapel
                </label>
                <select
                  value={jenjangGuruFilter}
                  onChange={(e) => onChangeJenjangGuruFilter(e.target.value)}
                  className="w-full border border-slate-300 bg-white rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value="Kelas 10">Mapel Jenjang Kelas 10</option>
                  <option value="Kelas 11">Mapel Jenjang Kelas 11</option>
                  <option value="Kelas 12">Mapel Jenjang Kelas 12</option>
                  <option value="SEMUA">Semua Jenjang (10, 11, 12)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">
                    3. Mata Pelajaran ({guruSubjectsByJenjang.length})
                  </label>
                  <button
                    type="button"
                    onClick={onToggleCustomGuruMapel}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    {isCustomGuruMapel ? 'Pilih Daftar' : '+ Ketik Mapel Baru'}
                  </button>
                </div>
                {isCustomGuruMapel ? (
                  <input
                    type="text"
                    value={customGuruMapelText}
                    onChange={(e) => onChangeCustomGuruMapelText(e.target.value)}
                    placeholder="Ketik nama mata pelajaran..."
                    className="w-full border border-blue-500 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                  />
                ) : (
                  <select
                    value={mapelGuru}
                    onChange={(e) => onChangeMapelGuru(e.target.value)}
                    className="w-full border border-slate-300 bg-white rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    {mapelGuru &&
                      !guruSubjectsByJenjang.some(
                        (sub) => sub.namaMapel.toLowerCase() === mapelGuru.toLowerCase()
                      ) && (
                        <option value={mapelGuru}>{mapelGuru}</option>
                      )}
                    {guruSubjectsByJenjang.map((sub) => (
                      <option key={sub.id} value={sub.namaMapel}>
                        {sub.namaMapel}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  4A. Tanggal Pelaksanaan Ujian
                </label>
                <input
                  type="date"
                  value={examDateInput}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setExamDateInput(nextDate);
                    onChangeNamaUjian(formatExamNameWithIsoDate(namaUjian, nextDate));
                  }}
                  className="w-full border border-indigo-400 bg-indigo-50/40 rounded-lg px-3 py-2 text-xs font-bold text-slate-900"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  Otomatis mengelompokkan bank soal urut dari tanggal paling awal
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  4B. Nama Kegiatan Ujian / ASAS
                </label>
                <input
                  type="text"
                  value={stripScheduleDateFromExamName(namaUjian)}
                  onChange={(e) => {
                    const base = e.target.value;
                    onChangeNamaUjian(
                      examDateInput ? formatExamNameWithIsoDate(base, examDateInput) : base
                    );
                  }}
                  placeholder="ASAS Ganjil 2026/2027"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block truncate">
                  Label tersimpan: <strong>{namaUjian}</strong>
                </span>
              </div>
            </div>

            {/* PANEL FORM KOMPOSISI SOAL & PERSENTASE BOBOT (PG BIASA % + PG KOMPLEKS % = 100%) */}
            <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-blue-950 block">
                    5. Form Jumlah Soal &amp; Persentase Bobot (PG Biasa % + PG Kompleks % = 100%)
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Contoh: Total 40 Soal (35 PG Biasa + 5 PG Kompleks) → PG Biasa 70% (@2%/soal) + PG Kompleks 30% (@6%/soal) = 100%
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-blue-300 rounded-lg text-[11px] font-bold text-blue-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoLock100}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setAutoLock100(checked);
                      if (checked && weightPresets100[0]) {
                        onChangeBobotPG(weightPresets100[0].bobotMC);
                        onChangeBobotPGK(weightPresets100[0].bobotPGK);
                      }
                    }}
                    className="rounded text-blue-600"
                  />
                  <span>Otomatis Pilih % Paling Bulat</span>
                </label>
              </div>

              {/* Baris 1: Total Soal, Jumlah PG Biasa, Jumlah PG Kompleks */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Total Soal Aktif (1–40)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={jumlahSoal}
                    onChange={(e) => handleChangeTotalSoalWithAuto100(Number(e.target.value))}
                    className="w-full border border-blue-400 bg-white rounded-lg px-2.5 py-2 text-xs font-bold font-mono tabular-nums text-slate-900"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    {safeSoalMC} PG Biasa + {safeSoalPGK} PG Kompleks = {safeTotalSoal} Soal
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Jumlah Soal PG Biasa (MC)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={safeTotalSoal}
                    value={safeSoalMC}
                    onChange={(e) => handleChangeSoalMcWithAuto100(Number(e.target.value))}
                    className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-2 text-xs font-bold font-mono tabular-nums text-slate-900"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Pilihan Ganda 1 Jawaban Benar
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-blue-800 mb-1">
                    Jumlah Soal PG Kompleks (MA)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={safeTotalSoal}
                    value={safeSoalPGK}
                    onChange={(e) => handleChangeSoalPgkWithAuto100(Number(e.target.value))}
                    className="w-full border border-blue-500 bg-white rounded-lg px-2.5 py-2 text-xs font-bold font-mono tabular-nums text-blue-950"
                  />
                  <span className="text-[10px] text-blue-700 font-semibold mt-0.5 block">
                    Pilihan Ganda Kompleks (&gt;1 Jawaban)
                  </span>
                </div>
              </div>

              {/* Baris 2: Input Persentase Bobot PG Biasa (%) & Persentase Bobot PG Kompleks (%) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800">
                      Persentase Bobot PG Biasa (%)
                    </label>
                    <span className="text-[10px] font-mono font-bold text-slate-500">
                      {safeSoalMC} Soal PG Biasa
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={persenPG}
                      disabled={safeSoalMC === 0 || safeSoalPGK === 0}
                      onChange={(e) => handleChangePersenMcInput(Number(e.target.value))}
                      className="w-full border border-slate-300 bg-white disabled:bg-slate-100 rounded-lg pl-3 pr-8 py-2 text-sm font-bold font-mono tabular-nums text-slate-900"
                    />
                    <span className="absolute right-3 font-bold text-slate-500">%</span>
                  </div>
                  <span className="text-[11px] text-slate-600 font-mono block">
                    {safeSoalMC > 0
                      ? `${persenPG}% ÷ ${safeSoalMC} soal = ${bobotPerSoalMCDisplay}% (${bobotPerSoalMCDisplay} poin) / soal`
                      : 'Tidak ada soal PG Biasa (0%)'}
                  </span>
                </div>

                <div className="p-2.5 bg-white border border-blue-300 rounded-xl space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-blue-900">
                      Persentase Bobot PG Kompleks (%)
                    </label>
                    <span className="text-[10px] font-mono font-bold text-blue-700">
                      {safeSoalPGK} Soal PG Kompleks
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      value={persenPGK}
                      disabled={safeSoalPGK === 0 || safeSoalMC === 0}
                      onChange={(e) => handleChangePersenPgkInput(Number(e.target.value))}
                      className="w-full border border-blue-400 bg-white disabled:bg-slate-100 rounded-lg pl-3 pr-8 py-2 text-sm font-bold font-mono tabular-nums text-blue-950"
                    />
                    <span className="absolute right-3 font-bold text-blue-700">%</span>
                  </div>
                  <span className="text-[11px] text-blue-800 font-mono block">
                    {safeSoalPGK > 0
                      ? `${persenPGK}% ÷ ${safeSoalPGK} soal = ${bobotPerSoalPGKDisplay}% (${bobotPerSoalPGKDisplay} poin) / soal`
                      : 'Tidak ada soal PG Kompleks (0%)'}
                  </span>
                </div>
              </div>

              {/* Status Bar Hasil Akhir = 100% (Nilai Akhir 100) */}
              <div
                className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                  isExact100
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="font-mono text-[11px] sm:text-xs">
                  <span className="font-semibold">Analisis Total Bobot: </span>
                  <span>
                    PG Biasa <strong>{persenPG}%</strong> ({safeSoalMC}×{bobotPerSoalMCDisplay}%) + PG Kompleks <strong>{persenPGK}%</strong> ({safeSoalPGK}×{bobotPerSoalPGKDisplay}%) ={' '}
                  </span>
                  <strong className="text-sm font-bold">
                    {Number((persenPG + persenPGK).toFixed(1))}% (Nilai 100)
                  </strong>
                </div>

                <div className="flex items-center gap-1.5">
                  {isExact100 ? (
                    <span className="px-2 py-0.5 bg-emerald-600 text-white rounded-md text-[10px] font-bold">
                      ✓ PAS 100% (SKOR 100)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const best = weightPresets100[0];
                        if (best) {
                          onChangeBobotPG(best.bobotMC);
                          onChangeBobotPGK(best.bobotPGK);
                        }
                      }}
                      className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Pas-kan Jadi 100%
                    </button>
                  )}
                </div>
              </div>

              {/* Pilihan Rekomendasi Persentase Bobot Paling Gampang & Pas 100% */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-700 block">
                  Rekomendasi Persentase Bobot ({safeSoalMC} PG Biasa + {safeSoalPGK} PG Kompleks = 100% · Klik untuk Pakai):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {weightPresets100.map((preset) => {
                    const isActivePreset =
                      Math.abs(persenPG - preset.persenMC) < 0.25 &&
                      Math.abs(persenPGK - preset.persenPGK) < 0.25 &&
                      isExact100;

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onChangeBobotPG(preset.bobotMC);
                          onChangeBobotPGK(preset.bobotPGK);
                        }}
                        className={`p-2 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isActivePreset
                            ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                            : 'bg-white hover:bg-blue-50/80 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-xs">
                              {preset.label}
                            </span>
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                                isActivePreset
                                  ? 'bg-blue-800 text-blue-100'
                                  : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {preset.badge}
                            </span>
                          </div>
                          <p
                            className={`text-[10px] font-mono mt-0.5 truncate ${
                              isActivePreset ? 'text-blue-100' : 'text-slate-500'
                            }`}
                          >
                            {preset.description}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-bold shrink-0 ${
                            isActivePreset ? 'text-white' : 'text-blue-600'
                          }`}
                        >
                          {isActivePreset ? 'Dipakai ✓' : 'Pakai'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-800">
                  Ketik Kunci Manual ({safeTotalSoal} Soal: {safeSoalMC} PG Biasa + {safeSoalPGK} PG Kompleks · Pisahkan spasi)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateSampleKeyMatchingCounts}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    + Sesuaikan Format Kunci ({safeSoalMC} PG Biasa &amp; {safeSoalPGK} PG Kompleks)
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={kunciText}
                onChange={(e) => {
                  const val = e.target.value;
                  onChangeKunciText(val);
                  const tokens = val
                    .toUpperCase()
                    .split(/[\s,]+/)
                    .filter(Boolean)
                    .slice(0, safeTotalSoal);
                  const detectedMulti = tokens.filter(
                    (t) => Array.from(new Set(t.replace(/[^A-E]/g, '').split(''))).length > 1
                  ).length;
                  if (detectedMulti > 0 && detectedMulti !== safeSoalPGK) {
                    handleChangeSoalPgkWithAuto100(detectedMulti);
                  }
                }}
                placeholder="Misal: A C B D E ... AC BDE"
                className="w-full border border-slate-300 p-2.5 rounded-lg font-mono text-xs leading-relaxed resize-none"
              />
              <p className="text-[11px] text-slate-500">
                1 huruf (mis. <code className="font-mono font-bold">A</code>) = PG Biasa (@{bobotPerSoalMCDisplay}%/soal) · &gt;1 huruf (mis. <code className="font-mono font-bold">AC</code> / <code className="font-mono font-bold">BDE</code>) = PG Kompleks Humanis (@{bobotPerSoalPGKDisplay}%/soal, proporsional tanpa minus). Atau klik nomor di bawah untuk edit per soal:
              </p>

              {/* Editor Visual Per Nomor Soal (Klik Nomor untuk Ubah Kunci dengan Mudah) */}
              {(() => {
                const previewTokens = kunciText.toUpperCase().split(/[\s,]+/).filter(Boolean);
                const activeIdx = editingFormKeyNo ? parseInt(editingFormKeyNo, 10) - 1 : -1;
                const activeVal =
                  activeIdx >= 0
                    ? (previewTokens[activeIdx] || 'A').replace(/[^A-E]/g, '') || 'A'
                    : '';

                return (
                  <div className="space-y-2 pt-1">
                    {editingFormKeyNo && activeIdx >= 0 && (
                      <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-blue-950">
                          Edit No.{editingFormKeyNo.padStart(2, '0')} (Kunci: {activeVal})
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {OPTIONS.map((opt) => {
                            const isChosen = activeVal.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  handleTapFormKeyOption(
                                    activeIdx,
                                    opt,
                                    activeVal.length > 1 || activeIdx >= safeSoalMC
                                  )
                                }
                                className={`w-7 h-7 rounded-lg font-mono font-bold cursor-pointer ${
                                  isChosen
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white border border-slate-300 text-slate-800'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setEditingFormKeyNo(null)}
                            className="px-2 h-7 rounded-lg bg-slate-900 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            OK
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-5 sm:grid-cols-8 gap-1 text-[11px] font-mono max-h-32 overflow-y-auto p-1 bg-slate-50 border border-slate-200 rounded-xl">
                      {Array.from({ length: safeTotalSoal }, (_, idx) => {
                        const qNo = String(idx + 1);
                        const val = (previewTokens[idx] || 'A').replace(/[^A-E]/g, '') || 'A';
                        const isMulti = val.length > 1 || idx >= safeSoalMC;
                        const isSelected = editingFormKeyNo === qNo;
                        return (
                          <button
                            key={qNo}
                            type="button"
                            onClick={() =>
                              setEditingFormKeyNo((prev) => (prev === qNo ? null : qNo))
                            }
                            className={`px-1.5 py-1 rounded-md border flex items-center justify-between gap-1 cursor-pointer ${
                              isSelected
                                ? 'bg-blue-600 border-blue-600 text-white font-bold'
                                : isMulti
                                ? 'bg-blue-50 border-blue-200 text-blue-900'
                                : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            <span className="text-[9px] opacity-70">{qNo.padStart(2, '0')}</span>
                            <span className="font-bold truncate">{val}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowKeyFormModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={async () => {
                  await onSaveExamManual();
                  setShowKeyFormModal(false);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Simpan Paket Ujian ({effectiveSelectedKelasList.length} Kelas)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DOWNLOAD IDENTITAS SEMUA PAKET UJIAN DALAM PDF (UNTUK MAP SOAL) */}
      {showMapIdentityModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold text-emerald-700 block">
                  Cetak Label &amp; Sampul Map Naskah Ujian
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Download Identitas Paket Ujian untuk Map Soal (PDF)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Centang daftar paket ujian yang ingin dibuatkan lembar identitas di map soal / amplop LJK
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMapIdentityModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Langkah 1: Filter Angkatan & Tombol Centang Semua Paket Ujian */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900 block">
                    1. Pilih Angkatan &amp; Centang Daftar Paket Ujian ({checkedMapExamIds.length} dari {exams.length} Paket Tercentang)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Bisa centang sebagian atau semua paket ujian sekaligus dalam 1 file PDF siap cetak
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const idsToAdd = filteredMapModalExams.map((e) => e.id);
                      setCheckedMapExamIds((prev) =>
                        Array.from(new Set([...prev, ...idsToAdd]))
                      );
                    }}
                    className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    Centang Semua ({filteredMapModalExams.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const idsToRemove = new Set(filteredMapModalExams.map((e) => e.id));
                      setCheckedMapExamIds((prev) => prev.filter((id) => !idsToRemove.has(id)));
                    }}
                    className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    Hapus Centang
                  </button>
                </div>
              </div>

              {/* Filter Tab Angkatan (Semua, Kelas 10, Kelas 11, Kelas 12) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(['SEMUA', ...ANGKATAN_OPTIONS] as const).map((ang) => {
                  const isActive = mapModalAngkatanFilter === ang;
                  const examsInAng =
                    ang === 'SEMUA'
                      ? exams
                      : exams.filter((e) => detectAngkatanFromKelas(e.kelas) === ang);
                  const checkedInAng = examsInAng.filter((e) =>
                    checkedMapExamIds.includes(e.id)
                  ).length;

                  return (
                    <button
                      key={ang}
                      type="button"
                      onClick={() => setMapModalAngkatanFilter(ang)}
                      className={`py-2 px-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                      }`}
                    >
                      <span className="font-bold block text-xs">
                        {ang === 'SEMUA' ? 'Semua Angkatan' : ang}
                      </span>
                      <span
                        className={`text-[10px] font-mono ${
                          isActive ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {checkedInAng}/{examsInAng.length} Paket
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Daftar Ceklis Paket Ujian */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto p-1.5 bg-white border border-slate-200 rounded-xl">
                {filteredMapModalExams.length === 0 ? (
                  <div className="sm:col-span-2 py-6 text-center text-slate-500">
                    Tidak ada paket ujian pada angkatan ini.
                  </div>
                ) : (
                  filteredMapModalExams.map((ex, idx) => {
                    const isChecked = checkedMapExamIds.includes(ex.id);
                    const { targetKelasLabel, targetStudents } = resolveStudentsForExamPrint(ex);
                    const sched = resolveExamSchedule(ex);
                    return (
                      <label
                        key={ex.id}
                        className={`flex items-start justify-between gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-emerald-50/80 border-emerald-500 text-slate-900'
                            : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleCheckMapExamId(ex.id)}
                            className="mt-0.5 rounded text-emerald-600 shrink-0 w-4 h-4"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <span className="font-mono text-slate-400">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <strong className="text-blue-700 font-bold truncate">
                                {targetKelasLabel}
                              </strong>
                            </div>
                            <p className="font-bold text-xs text-slate-900 truncate mt-0.5">
                              {ex.mapel}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate">
                              {sched.shortLabel} · {ex.jumlahSoal} Soal · {targetStudents.length} Siswa
                            </p>
                          </div>
                        </div>

                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            isChecked
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isChecked ? 'Dipilih' : 'Pilih'}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* Langkah 2: Pilihan Format Ukuran & Detail Kop Map Soal */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
              <span className="font-bold text-slate-900 block">
                2. Format Ukuran &amp; Informasi Kop Map Soal
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMapIdentityLayout('half_a4')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    mapIdentityLayout === 'half_a4'
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="font-bold block text-xs">
                    2 Map Soal per Halaman A4 (Setengah A4)
                  </span>
                  <span
                    className={`text-[10px] block mt-0.5 ${
                      mapIdentityLayout === 'half_a4' ? 'text-blue-100' : 'text-slate-500'
                    }`}
                  >
                    Hemat kertas · Ukuran pas ditempel di depan Map Soal / Amplop LJK
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMapIdentityLayout('full_a4')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    mapIdentityLayout === 'full_a4'
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="font-bold block text-xs">
                    1 Map Soal Penuh per Halaman A4 (+ Daftar Siswa)
                  </span>
                  <span
                    className={`text-[10px] block mt-0.5 ${
                      mapIdentityLayout === 'full_a4' ? 'text-blue-100' : 'text-slate-500'
                    }`}
                  >
                    Lengkap dengan tabel nama siswa &amp; kotak ceklis pengumpulan LJK
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Nama Sekolah / Kop Panitia Ujian
                  </label>
                  <input
                    type="text"
                    value={mapSchoolName}
                    onChange={(e) => setMapSchoolName(e.target.value)}
                    placeholder="Misal: PANITIA SUMATIF AKHIR SEMESTER SMA NEGERI 1"
                    className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tahun Pelajaran
                  </label>
                  <input
                    type="text"
                    value={mapTahunAjaran}
                    onChange={(e) => setMapTahunAjaran(e.target.value)}
                    placeholder="TAHUN PELAJARAN 2025/2026"
                    className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Hari / Tanggal (Opsional)
                  </label>
                  <input
                    type="text"
                    value={mapHariTanggal}
                    onChange={(e) => setMapHariTanggal(e.target.value)}
                    placeholder="Kosongkan jika ditulis tangan"
                    className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Waktu / Jam Ke (Opsional)
                  </label>
                  <input
                    type="text"
                    value={mapWaktuLabel}
                    onChange={(e) => setMapWaktuLabel(e.target.value)}
                    placeholder="Misal: 07.30 - 09.30 WIB"
                    className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Ruang (Opsional)
                    </label>
                    <input
                      type="text"
                      value={mapRuangLabel}
                      onChange={(e) => setMapRuangLabel(e.target.value)}
                      placeholder="R. 01"
                      className="w-full border border-slate-300 bg-white rounded-lg px-2 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      LJK Cadangan
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={mapSpareSheets}
                      onChange={(e) => setMapSpareSheets(Number(e.target.value))}
                      className="w-full border border-slate-300 bg-white rounded-lg px-2 py-1.5 text-xs font-mono font-bold text-center text-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-600">
                Terpilih: <strong className="text-slate-900">{checkedMapExamIds.length} Paket Ujian</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMapIdentityModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSelectedMapIdentitiesPdf}
                  disabled={checkedMapExamIds.length === 0}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  <span>
                    Download PDF Identitas Map Soal ({checkedMapExamIds.length} Paket)
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* MODAL KONFIRMASI HAPUS PAKET (MENCEGAH PAKET SOAL TERHAPUS TIDAK SENGAJA DI HP) */}
      {confirmDeleteExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-red-100 text-red-600 rounded-xl shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-bold text-slate-900">
                  Yakin ingin menghapus paket soal ini?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Paket <strong className="text-slate-900">{confirmDeleteExam.mapel}</strong> ·{' '}
                  <strong className="text-blue-700">{confirmDeleteExam.kelas}</strong> (
                  {confirmDeleteExam.jumlahSoal} Soal) akan dihapus permanen dari Cloud Firebase
                  beserta hasil scan terkait.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmDeleteExam(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Batal (Pertahankan)
              </button>
              <button
                type="button"
                onClick={async () => {
                  const idToDelete = confirmDeleteExam.id;
                  setConfirmDeleteExam(null);
                  await onDeleteExam(idToDelete);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL DOWNLOAD SEMUA LJK BANK SOAL (PDF) — PILIH DENGAN KLIK ATAU SEMUA BANK SOAL */}
      {showBatchLjkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full p-4 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileDown className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>Download Semua LJK Bank Soal (PDF 2-in-1 A4)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Klik bank soal yang ingin dicetak LJK-nya, pilih per tanggal ujian, atau klik Pilih
                  Semua Bank Soal sekaligus
                </p>
              </div>
              <button
                type="button"
                disabled={batchLjkGenerating}
                onClick={() => setShowBatchLjkModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-40 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Langkah 1: Filter & Tombol Pilih Semua / Klik Bank Soal */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900 block">
                    1. Pilih Bank Soal yang Akan Diunduh LJK-nya ({checkedBatchLjkExamIds.length} dari{' '}
                    {sortedAllExams.length} Bank Soal)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Setiap bank soal otomatis dimulai pada halaman A4 baru agar mudah dipisah &amp;
                    dibagikan per kelas
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={batchLjkGenerating}
                    onClick={() => {
                      setCheckedBatchLjkExamIds(sortedAllExams.map((e) => e.id));
                    }}
                    className="px-2.5 py-1.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    Pilih Semua Bank Soal ({sortedAllExams.length})
                  </button>
                  {filteredBatchLjkExams.length !== sortedAllExams.length && (
                    <button
                      type="button"
                      disabled={batchLjkGenerating}
                      onClick={() => {
                        const ids = filteredBatchLjkExams.map((e) => e.id);
                        setCheckedBatchLjkExamIds((prev) => Array.from(new Set([...prev, ...ids])));
                      }}
                      className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                    >
                      Pilih Filter Ini ({filteredBatchLjkExams.length})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={batchLjkGenerating}
                    onClick={() => setCheckedBatchLjkExamIds([])}
                    className="px-2.5 py-1.5 bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    Kosongkan Pilihan
                  </button>
                </div>
              </div>

              {/* Filter Tanggal & Angkatan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Filter Tanggal Ujian
                  </label>
                  <select
                    value={batchLjkDateFilter}
                    disabled={batchLjkGenerating}
                    onChange={(e) => setBatchLjkDateFilter(e.target.value)}
                    className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                  >
                    <option value="SEMUA">Semua Tanggal ({allDateGroups.length} Hari)</option>
                    {allDateGroups.map((grp) => (
                      <option key={grp.dateKey} value={grp.dateKey}>
                        {grp.dayIndex ? `Hari ${grp.dayIndex} · ` : ''}
                        {grp.shortLabel} ({grp.exams.length} Bank Soal)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Filter Angkatan Kelas
                  </label>
                  <select
                    value={batchLjkAngkatanFilter}
                    disabled={batchLjkGenerating}
                    onChange={(e) =>
                      setBatchLjkAngkatanFilter(
                        e.target.value as 'SEMUA' | 'Kelas 10' | 'Kelas 11' | 'Kelas 12'
                      )
                    }
                    className="w-full border border-slate-300 bg-white rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                  >
                    <option value="SEMUA">Semua Angkatan ({sortedAllExams.length} Bank Soal)</option>
                    {ANGKATAN_OPTIONS.map((ang) => {
                      const count = sortedAllExams.filter(
                        (e) => detectAngkatanFromKelas(e.kelas) === ang
                      ).length;
                      return (
                        <option key={ang} value={ang}>
                          Angkatan {ang} ({count} Bank Soal)
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Daftar Bank Soal Dikelompokkan per Tanggal — Klik langsung untuk Pilih/Batal */}
              <div className="max-h-64 overflow-y-auto space-y-2.5 p-2 bg-white border border-slate-200 rounded-xl">
                {filteredBatchLjkDateGroups.length === 0 ? (
                  <div className="py-6 text-center text-slate-500">
                    Tidak ada bank soal pada filter tanggal / angkatan ini.
                  </div>
                ) : (
                  filteredBatchLjkDateGroups.map((grp) => {
                    const allDaySelected =
                      grp.exams.length > 0 &&
                      grp.exams.every((ex) => checkedBatchLjkExamIds.includes(ex.id));

                    return (
                      <div key={grp.dateKey} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 px-2 py-1.5 bg-slate-100 rounded-lg sticky top-0 z-10">
                          <div className="flex items-center gap-1.5 font-bold text-slate-900 text-[11px]">
                            <Calendar className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                            <span>
                              {grp.dayIndex ? `Hari ${grp.dayIndex} · ` : ''}
                              {grp.displayLabel}
                            </span>
                            <span className="font-mono text-slate-500">
                              ({grp.exams.length} Paket)
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={batchLjkGenerating}
                            onClick={() => {
                              const ids = grp.exams.map((e) => e.id);
                              if (allDaySelected) {
                                const set = new Set(ids);
                                setCheckedBatchLjkExamIds((prev) =>
                                  prev.filter((id) => !set.has(id))
                                );
                              } else {
                                setCheckedBatchLjkExamIds((prev) =>
                                  Array.from(new Set([...prev, ...ids]))
                                );
                              }
                            }}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                              allDaySelected
                                ? 'bg-violet-600 text-white'
                                : 'bg-white border border-slate-300 text-slate-700 hover:bg-violet-50'
                            }`}
                          >
                            {allDaySelected ? '✓ Hari Ini Dipilih' : 'Pilih Hari Ini'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {grp.exams.map((ex) => {
                            const isChecked = checkedBatchLjkExamIds.includes(ex.id);
                            const { targetKelasLabel, targetStudents } =
                              resolveStudentsForExamPrint(ex);
                            return (
                              <button
                                key={ex.id}
                                type="button"
                                disabled={batchLjkGenerating}
                                onClick={() => toggleBatchLjkExamId(ex.id)}
                                className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                  isChecked
                                    ? 'bg-violet-50 border-violet-500 text-slate-900 ring-1 ring-violet-500/20'
                                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                              >
                                <div className="flex items-start gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    readOnly
                                    checked={isChecked}
                                    className="mt-0.5 rounded text-violet-600 shrink-0 w-4 h-4 pointer-events-none"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-bold text-blue-700 truncate">
                                      {targetKelasLabel}
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
                                      {ex.mapel}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-mono">
                                      {ex.jumlahSoal} Soal · {targetStudents.length} LJK Siswa (
                                      {Math.ceil(targetStudents.length / 2)} Hal A4)
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                    isChecked
                                      ? 'bg-violet-600 text-white'
                                      : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {isChecked ? 'Dipilih' : 'Klik'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Langkah 2: Pilihan Format LJK & Pengemasan File PDF */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
              <span className="font-bold text-slate-900 block">
                2. Pilihan Jenis LJK &amp; Pengemasan File PDF
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={batchLjkGenerating}
                  onClick={() => setBatchLjkMode('blank')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    batchLjkMode === 'blank'
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="font-bold block text-xs">
                    LJK Kosong Siap Cetak (Untuk Siswa)
                  </span>
                  <span
                    className={`text-[10px] block mt-0.5 ${
                      batchLjkMode === 'blank' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Nama lengkap siswa, kelas, mapel &amp; QR identitas otomatis tercetak (2 LJK / A4)
                  </span>
                </button>

                <button
                  type="button"
                  disabled={batchLjkGenerating}
                  onClick={() => setBatchLjkMode('shaded')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    batchLjkMode === 'shaded'
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="font-bold block text-xs">
                    LJK Berarsir Jawaban (Arsip / Uji Scan)
                  </span>
                  <span
                    className={`text-[10px] block mt-0.5 ${
                      batchLjkMode === 'shaded' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    Bulatan jawaban terarsir hitam otomatis sesuai kunci tiap paket soal
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={batchLjkGenerating}
                  onClick={() => setBatchLjkPackMode('single_pdf')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    batchLjkPackMode === 'single_pdf'
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="font-bold block text-xs">Gabung Jadi 1 File PDF</span>
                  <span
                    className={`text-[10px] block mt-0.5 ${
                      batchLjkPackMode === 'single_pdf' ? 'text-violet-100' : 'text-slate-500'
                    }`}
                  >
                    Semua bank soal terpilih dalam 1 file PDF urut dari ujian paling awal
                  </span>
                </button>

                <button
                  type="button"
                  disabled={batchLjkGenerating}
                  onClick={() => setBatchLjkPackMode('split_by_date')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    batchLjkPackMode === 'split_by_date'
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="font-bold block text-xs">
                    Pisah File PDF per Tanggal Ujian (Rekomendasi Semua Paket)
                  </span>
                  <span
                    className={`text-[10px] block mt-0.5 ${
                      batchLjkPackMode === 'split_by_date' ? 'text-violet-100' : 'text-slate-500'
                    }`}
                  >
                    Unduh 1 file PDF per hari ujian ({selectedBatchLjkStats.datesCount} file) agar
                    ringan &amp; rapi dicetak per hari
                  </span>
                </button>
              </div>
            </div>

            {/* Progress Bar Live saat menyusun LJK PDF */}
            {batchLjkGenerating && batchLjkProgress && (
              <div className="p-3.5 bg-violet-50 border border-violet-200 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-violet-950 truncate">
                    Menyusun LJK: {batchLjkProgress.currentLabel}
                  </span>
                  <span className="font-mono font-bold text-violet-700 shrink-0">
                    {batchLjkProgress.doneExams}/{batchLjkProgress.totalExams} Paket ·{' '}
                    {batchLjkProgress.doneSheets}/{batchLjkProgress.totalSheets} LJK
                  </span>
                </div>
                <div className="w-full h-2.5 bg-violet-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-violet-600 transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (batchLjkProgress.doneSheets /
                            Math.max(1, batchLjkProgress.totalSheets)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Footer Ringkasan & Tombol Unduh */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="text-xs text-slate-600">
                Terpilih:{' '}
                <strong className="text-slate-900">
                  {selectedBatchLjkStats.examsCount} Bank Soal
                </strong>{' '}
                ·{' '}
                <strong className="font-mono text-violet-700">
                  {selectedBatchLjkStats.totalSheets} LJK
                </strong>{' '}
                <span className="text-slate-500 font-mono">
                  ({selectedBatchLjkStats.totalA4Pages} Hal A4)
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={batchLjkGenerating}
                  onClick={() => setShowBatchLjkModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-40 rounded-xl cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={batchLjkGenerating || selectedBatchLjkStats.examsCount === 0}
                  onClick={() => handleDownloadSelectedBatchLjkPdf()}
                  className="px-4 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 shrink-0" />
                  <span>
                    {batchLjkGenerating
                      ? 'Menyusun PDF LJK...'
                      : `Download LJK PDF (${selectedBatchLjkStats.examsCount} Bank Soal)`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
