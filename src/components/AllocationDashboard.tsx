import React, { useMemo } from 'react';
import {
  Users,
  Building2,
  Armchair,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  Sparkles,
  FileText,
  FileSpreadsheet,
  DoorOpen,
  ArrowRight,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  ListOrdered,
  Shuffle,
  GraduationCap,
  Check,
  Sliders,
  Hash,
  LayoutGrid,
  Edit3,
} from 'lucide-react';
import {
  Student,
  Room,
  ExamSettings,
  AllocationSummary,
  ParticipantNumberMode,
  ParticipantFormatPreset,
  SeatOrderPattern,
  GenderAllocationPolicy,
} from '../types';
import { AppTab } from './Header';
import {
  exportAttendancePdfForRoom,
  exportDoorPosterPdf,
  exportRoomParticipantsPdf,
} from '../utils/exportPdf';
import {
  allocateStudentsToRooms,
  formatParticipantNumber,
  PARTICIPANT_PATTERN_TOKENS,
  PARTICIPANT_PRESET_OPTIONS,
} from '../utils/allocator';
import { resolveThemeTokens } from '../utils/uiThemes';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

interface AllocationDashboardProps {
  students: Student[];
  rooms: Room[];
  settings: ExamSettings;
  summary: AllocationSummary;
  onUpdateSettings: (newSettings: ExamSettings) => void;
  onUpdateRooms?: (newRooms: Room[]) => void;
  onRunAllocation: () => void;
  onResetAllocation: () => void;
  onSelectRoomForSeating: (roomId: string) => void;
  onNavigateTab: (tab: AppTab) => void;
}

export const AllocationDashboard: React.FC<AllocationDashboardProps> = ({
  students,
  rooms,
  settings,
  summary,
  onUpdateSettings,
  onUpdateRooms,
  onRunAllocation,
  onResetAllocation,
  onSelectRoomForSeating,
  onNavigateTab,
}) => {
  const isAllocated = summary.allocatedStudents > 0;
  const isCapacitySufficient = summary.totalCapacity >= summary.totalStudents;
  const themeTokens = resolveThemeTokens(settings.uiTheme, 'dashboard');
  const [roomSyncFeedback, setRoomSyncFeedback] = React.useState<string | null>(null);

  // Data for Recharts comparison
  const chartData = summary.roomBreakdowns.map((rb) => ({
    name: rb.room.code,
    fullName: rb.room.name,
    building: rb.room.building,
    kapasitas: rb.room.capacity,
    teralokasi: rb.allocatedCount,
    kosong: Math.max(0, rb.room.capacity - rb.allocatedCount),
    rate: rb.occupancyRate,
  }));

  const avgOccupancy =
    summary.totalCapacity > 0
      ? Math.round((summary.allocatedStudents / summary.totalCapacity) * 100)
      : 0;

  const fullRooms = summary.roomBreakdowns.filter(
    (rb) => rb.allocatedCount >= rb.room.capacity && rb.room.capacity > 0
  ).length;

  // Class statistics from student list
  const classStats = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of students) {
      const cls = s.className?.trim() || 'Tanpa Kelas';
      map[cls] = (map[cls] || 0) + 1;
    }
    return map;
  }, [students]);

  const detectedClasses = useMemo(() => {
    return Object.keys(classStats).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [classStats]);

  // Current active class order
  const currentClassOrder = useMemo(() => {
    if (settings.customClassOrder && settings.customClassOrder.length > 0) {
      const set = new Set(settings.customClassOrder);
      const ordered = settings.customClassOrder.filter((c) => classStats[c]);
      for (const c of detectedClasses) {
        if (!set.has(c)) ordered.push(c);
      }
      return ordered;
    }
    return detectedClasses;
  }, [settings.customClassOrder, detectedClasses, classStats]);

  // Handlers to reorder classes
  const handleMoveClass = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentClassOrder.length) return;
    const newOrder = [...currentClassOrder];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);
    onUpdateSettings({ ...settings, customClassOrder: newOrder });
  };

  const handleSortClassesAsc = () => {
    const sorted = [...detectedClasses].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
    onUpdateSettings({ ...settings, customClassOrder: sorted });
  };

  const handleSortClassesDesc = () => {
    const sorted = [...detectedClasses].sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' })
    );
    onUpdateSettings({ ...settings, customClassOrder: sorted });
  };

  const handleResetClassOrder = () => {
    onUpdateSettings({ ...settings, customClassOrder: undefined });
  };

  // Projected allocation preview
  const projectedAllocation = useMemo(() => {
    if (students.length === 0 || rooms.length === 0) return null;
    return allocateStudentsToRooms(students, rooms, settings);
  }, [students, rooms, settings]);

  const sampleStudentForPreview: Student = students[0] || {
    id: 'sample-preview',
    nis: '240101',
    nisn: '0089123401',
    absenNo: 1,
    name: 'Contoh Peserta Ujian',
    className: 'X MIPA 1',
    gender: 'L',
  };

  const sampleRoomForPreview: Room = rooms[0] || {
    id: 'room-preview',
    name: 'Ruang 01',
    code: 'R01',
    capacity: settings.defaultRoomCapacity || 24,
    columns: settings.defaultRoomColumns || 4,
    building: 'Gedung A',
    invigilator1: '-',
  };

  const handleApplyUniformRoomConfig = () => {
    if (!onUpdateRooms || rooms.length === 0) return;
    const cap = Math.max(1, Math.min(80, settings.defaultRoomCapacity || 24));
    const cols = Math.max(2, Math.min(6, settings.defaultRoomColumns || 4));
    const updatedRooms = rooms.map((r) => ({
      ...r,
      capacity: cap,
      columns: cols,
    }));
    onUpdateRooms(updatedRooms);
    setRoomSyncFeedback(`Kapasitas ${cap} kursi & ${cols} kolom diterapkan ke seluruh ${rooms.length} ruang.`);
    setTimeout(() => setRoomSyncFeedback(null), 3500);
  };

  const handleInsertCustomToken = (token: string) => {
    const current = settings.participantCustomPattern ?? '{PREFIX}-{TAHUN2}-{NO_RUANG}-{MEJA}';
    const sep = settings.participantSeparator !== undefined ? settings.participantSeparator : '-';
    const next = current ? `${current}${sep}${token}` : token;
    onUpdateSettings({
      ...settings,
      participantNumberMode: 'auto-custom',
      participantCustomPattern: next,
    });
  };

  const CustomChartTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: Array<{ payload: typeof chartData[0] }>;
  }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3 rounded-lg shadow-xl text-xs space-y-1.5 border border-slate-700 min-w-[210px]">
          <div className="flex items-center justify-between border-b border-slate-700 pb-1.5">
            <span className="font-bold text-slate-100">{data.fullName} ({data.name})</span>
            <span className="font-mono text-2xs px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 font-bold">
              {data.rate}% Terisi
            </span>
          </div>
          <p className="text-2xs text-slate-400">{data.building}</p>
          <div className="space-y-1 pt-1 font-mono text-2xs">
            <div className="flex justify-between items-center text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                Aturan Kapasitas:
              </span>
              <span className="font-bold text-white">{data.kapasitas} Kursi</span>
            </div>
            <div className="flex justify-between items-center text-emerald-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 border border-slate-500 inline-block" />
                Siswa Teralokasi:
              </span>
              <span className="font-bold text-emerald-400">{data.teralokasi} Siswa</span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 inline-block" />
                Kursi Kosong:
              </span>
              <span className="font-bold text-slate-300">{data.kosong} Kursi</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Status Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Pembagian Ruang Ujian Otomatis
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {settings.examTitle} &middot; Tahun Ajaran {settings.academicYear} &middot; {settings.examSession}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isAllocated ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Ruang Telah Dialokasikan</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-800 border border-amber-200 rounded-md text-xs font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Belum Dialokasikan</span>
            </div>
          )}
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="theme-surface border rounded-lg p-4 theme-kpi-strip">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Siswa Terdaftar</span>
            <Users className="w-4 h-4 theme-accent-icon" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {summary.totalStudents}
            </span>
            <span className="text-xs text-slate-500">orang</span>
          </div>
        </div>

        <div className="theme-surface border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Kapasitas Kursi Total</span>
            <Armchair className="w-4 h-4 theme-accent-icon" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {summary.totalCapacity}
            </span>
            <span className="text-xs text-slate-500">di {summary.totalRooms} ruang</span>
          </div>
        </div>

        <div className="theme-surface border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Siswa Teralokasi</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
              {summary.allocatedStudents}
            </span>
            <span className="text-xs text-slate-500">
              ({summary.totalStudents > 0 ? Math.round((summary.allocatedStudents / summary.totalStudents) * 100) : 0}%)
            </span>
          </div>
        </div>

        <div className="theme-surface border rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Sisa Kursi Kosong</span>
            <Building2 className="w-4 h-4 theme-accent-icon" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-700">
              {summary.remainingCapacity}
            </span>
            <span className="text-xs text-slate-500">kursi cadangan</span>
          </div>
        </div>
      </div>

      {/* Capacity Warning if not enough room */}
      {!isCapacitySufficient && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-rose-900">
            <p className="font-semibold">Kapasitas Ruang Tidak Mencukupi!</p>
            <p className="mt-0.5">
              Jumlah siswa ({summary.totalStudents}) melebihi total kapasitas seluruh ruangan ({summary.totalCapacity}).
              Sebanyak {summary.totalStudents - summary.totalCapacity} siswa tidak akan kebagian kursi. Silakan tambah ruangan baru atau tingkatkan kapasitas kursi.
            </p>
          </div>
        </div>
      )}

      {/* Control Panel: Konfigurasi Pembagian Ruang Ujian Otomatis */}
      <div className="theme-surface border rounded-lg p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Konfigurasi Pembagian Ruang Ujian Otomatis
              </h2>
              <span className="text-2xs font-bold px-2 py-0.5 rounded theme-accent-badge border font-mono">
                6 METODE &amp; ATURAN LENGKAP
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Atur metode pengurutan peserta (termasuk No. Absen Kelas), pembebanan ruangan, kebijakan kelas, pola kursi, dan format nomor ujian
            </p>
          </div>

          <div className="flex items-center gap-2">
            {isAllocated && (
              <button
                onClick={onResetAllocation}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Alokasi
              </button>
            )}

            <button
              onClick={onRunAllocation}
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold theme-btn-primary rounded-md shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Jalankan Pembagian Otomatis</span>
            </button>
          </div>
        </div>

        {/* Algorithm Selection Grid (6 methods) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Method 1: Class Order */}
          <label
            className={`relative flex flex-col p-3.5 rounded-lg border cursor-pointer transition-all ${
              settings.sortMethod === 'class-order'
                ? 'theme-card-active'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 theme-accent-icon" />
                Urutan Kelas (Per Rombel)
              </span>
              <input
                type="radio"
                name="sortMethod"
                value="class-order"
                checked={settings.sortMethod === 'class-order'}
                onChange={() => onUpdateSettings({ ...settings, sortMethod: 'class-order' })}
                className="text-slate-900 focus:ring-slate-900"
              />
            </div>
            <span className="text-2xs font-bold theme-accent-badge border rounded px-1.5 py-0.5 mt-1.5 inline-block w-fit">
              STANDAR SEKOLAH / ROMBEL
            </span>
            <p className="text-2xs text-slate-600 mt-1.5 leading-relaxed">
              Siswa dialokasikan berurutan menurut kelas (urut No. Absen, NIS, atau Nama di tiap kelas).
            </p>
          </label>

          {/* Method 2: Cross-class */}
          <label
            className={`relative flex flex-col p-3.5 rounded-lg border cursor-pointer transition-all ${
              settings.sortMethod === 'nis-cross-class'
                ? 'theme-card-active'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Shuffle className="w-3.5 h-3.5 theme-accent-icon" />
                Silang Rombel
              </span>
              <input
                type="radio"
                name="sortMethod"
                value="nis-cross-class"
                checked={settings.sortMethod === 'nis-cross-class'}
                onChange={() => onUpdateSettings({ ...settings, sortMethod: 'nis-cross-class' })}
                className="text-slate-900 focus:ring-slate-900"
              />
            </div>
            <span className="text-2xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 mt-1.5 inline-block w-fit">
              ANTI-MENCONTEK RESMI
            </span>
            <p className="text-2xs text-slate-600 mt-1.5 leading-relaxed">
              Menyilang siswa antar kelas secara bergantian di tiap ruang agar teman sekelas tidak duduk berdekatan.
            </p>
          </label>

          {/* Method 3: Absen Order */}
          <label
            className={`relative flex flex-col p-3.5 rounded-lg border cursor-pointer transition-all ${
              settings.sortMethod === 'absen-order'
                ? 'theme-card-active'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ListOrdered className="w-3.5 h-3.5 theme-accent-icon" />
                Urutan No. Absen Kelas
              </span>
              <input
                type="radio"
                name="sortMethod"
                value="absen-order"
                checked={settings.sortMethod === 'absen-order'}
                onChange={() => onUpdateSettings({ ...settings, sortMethod: 'absen-order' })}
                className="text-slate-900 focus:ring-slate-900"
              />
            </div>
            <span className="text-2xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 mt-1.5 inline-block w-fit">
              ABSEN 1 &rarr; N LINTAS KELAS
            </span>
            <p className="text-2xs text-slate-600 mt-1.5 leading-relaxed">
              Mengelompokkan berdasarkan nomor absen kelas (semua Absen 01, lalu Absen 02, dst. lintas kelas).
            </p>
          </label>

          {/* Method 4: Ascending */}
          <label
            className={`relative flex flex-col p-3.5 rounded-lg border cursor-pointer transition-all ${
              settings.sortMethod === 'nis-asc'
                ? 'theme-card-active'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ListOrdered className="w-3.5 h-3.5 theme-accent-icon" />
                Urut NIS Kecil
              </span>
              <input
                type="radio"
                name="sortMethod"
                value="nis-asc"
                checked={settings.sortMethod === 'nis-asc'}
                onChange={() => onUpdateSettings({ ...settings, sortMethod: 'nis-asc' })}
                className="text-slate-900 focus:ring-slate-900"
              />
            </div>
            <span className="text-2xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 mt-1.5 inline-block w-fit">
              ASCENDING (01 &rarr; 99)
            </span>
            <p className="text-2xs text-slate-600 mt-1.5 leading-relaxed">
              Mengalokasikan seluruh siswa murni dari nomor NIS paling kecil berurutan ke Ruang 01, Ruang 02, dst.
            </p>
          </label>

          {/* Method 5: Odd-Even */}
          <label
            className={`relative flex flex-col p-3.5 rounded-lg border cursor-pointer transition-all ${
              settings.sortMethod === 'nis-odd-even'
                ? 'theme-card-active'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 theme-accent-icon" />
                Ganjil - Genap
              </span>
              <input
                type="radio"
                name="sortMethod"
                value="nis-odd-even"
                checked={settings.sortMethod === 'nis-odd-even'}
                onChange={() => onUpdateSettings({ ...settings, sortMethod: 'nis-odd-even' })}
                className="text-slate-900 focus:ring-slate-900"
              />
            </div>
            <span className="text-2xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 mt-1.5 inline-block w-fit">
              SELINGAN DIGIT NIS
            </span>
            <p className="text-2xs text-slate-600 mt-1.5 leading-relaxed">
              Membagi siswa berdasarkan digit akhir NIS ganjil dan genap, lalu menyusun nomor kursi secara bergantian.
            </p>
          </label>

          {/* Method 6: Descending */}
          <label
            className={`relative flex flex-col p-3.5 rounded-lg border cursor-pointer transition-all ${
              settings.sortMethod === 'nis-desc'
                ? 'theme-card-active'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <ListOrdered className="w-3.5 h-3.5 theme-accent-icon" />
                Urut NIS Besar
              </span>
              <input
                type="radio"
                name="sortMethod"
                value="nis-desc"
                checked={settings.sortMethod === 'nis-desc'}
                onChange={() => onUpdateSettings({ ...settings, sortMethod: 'nis-desc' })}
                className="text-slate-900 focus:ring-slate-900"
              />
            </div>
            <span className="text-2xs font-semibold text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 mt-1.5 inline-block w-fit">
              DESCENDING (99 &rarr; 01)
            </span>
            <p className="text-2xs text-slate-600 mt-1.5 leading-relaxed">
              Mengalokasikan siswa mulai dari nomor induk sekolah paling besar terlebih dahulu ke ruang ujian.
            </p>
          </label>
        </div>

        {/* Dedicated Panel: Konfigurasi Pembagian Ruang & Tata Letak */}
        <div className="theme-surface-alt border rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg theme-brand-mark flex items-center justify-center shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  Konfigurasi Aturan Pembagian Ruang &amp; Kursi Ujian
                </h3>
                <p className="text-2xs text-slate-500">
                  Atur strategi pengisian ruang, kapasitas kursi cepat, pola urutan meja, penempatan gender, dan prioritas kelas
                </p>
              </div>
            </div>
            {roomSyncFeedback && (
              <span className="text-2xs font-semibold px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                {roomSyncFeedback}
              </span>
            )}
          </div>

          {/* Grid 1: Room Distribution Mode + Capacity + Seat Pattern + Gender Policy */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Strategi Pembebanan Ruangan */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <label className="block font-bold text-slate-800">
                Strategi Pembebanan Ruang
              </label>
              <select
                value={settings.roomDistributionMode || 'fill-first'}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    roomDistributionMode: e.target.value as 'fill-first' | 'even-distribution',
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none font-medium"
              >
                <option value="fill-first">Isi Penuh Berurutan (Fill-First)</option>
                <option value="even-distribution">Pemerataan Seimbang (Even)</option>
              </select>
              <p className="text-2xs text-slate-500 leading-relaxed">
                {(settings.roomDistributionMode || 'fill-first') === 'fill-first'
                  ? 'Ruang 01 diisi penuh sesuai kapasitas lalu lanjut Ruang 02 (hemat ruang & pengawas).'
                  : `Dibagi rata ke seluruh ${rooms.length} ruang (~${Math.round(students.length / Math.max(1, rooms.length))} siswa/ruang).`}
              </p>
            </div>

            {/* Kapasitas & Kolom Ruang */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <label className="block font-bold text-slate-800">
                Kapasitas &amp; Kolom Meja Ruang
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-3xs text-slate-500 block mb-0.5">Kursi / Ruang</span>
                  <input
                    type="number"
                    min="1"
                    max="80"
                    value={settings.defaultRoomCapacity || 24}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        defaultRoomCapacity: parseInt(e.target.value, 10) || 24,
                      })
                    }
                    className="w-full px-2 py-1 text-xs font-mono font-bold border border-slate-300 rounded focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <span className="text-3xs text-slate-500 block mb-0.5">Kolom Meja</span>
                  <select
                    value={settings.defaultRoomColumns || 4}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        defaultRoomColumns: parseInt(e.target.value, 10) || 4,
                      })
                    }
                    className="w-full px-2 py-1 text-xs font-mono font-bold border border-slate-300 rounded focus:border-slate-900 focus:outline-none bg-white"
                  >
                    {[2, 3, 4, 5, 6].map((c) => (
                      <option key={c} value={c}>
                        {c} Kolom
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {onUpdateRooms && rooms.length > 0 && (
                <button
                  type="button"
                  onClick={handleApplyUniformRoomConfig}
                  className="w-full px-2 py-1 text-2xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded transition-colors"
                >
                  Terapkan ke {rooms.length} Ruang
                </button>
              )}
            </div>

            {/* Pola Penomoran Meja */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <label className="block font-bold text-slate-800 flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-slate-600" />
                Pola Urutan Nomor Meja
              </label>
              <select
                value={settings.seatOrderPattern || 'row-ltr'}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    seatOrderPattern: e.target.value as SeatOrderPattern,
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none font-medium"
              >
                <option value="row-ltr">Baris Kiri &rarr; Kanan (Standar)</option>
                <option value="zigzag">Pola Ular / Zig-Zag per Baris</option>
                <option value="col-ttb">Kolom Depan &rarr; Belakang</option>
              </select>
              <p className="text-2xs text-slate-500 leading-relaxed">
                Mengatur posisi fisik Meja 01, 02, dst. pada Denah Tempat Duduk &amp; PDF denah.
              </p>
            </div>

            {/* Penempatan Gender */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
              <label className="block font-bold text-slate-800">
                Pengaturan Gender di Ruang
              </label>
              <select
                value={settings.genderPolicy || 'mixed'}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    genderPolicy: e.target.value as GenderAllocationPolicy,
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none font-medium"
              >
                <option value="mixed">Standar (Sesuai Urutan Utama)</option>
                <option value="alternate-lp">Selang-seling Laki &amp; Perempuan</option>
                <option value="group-gender">Kelompokkan L lalu P di Ruang</option>
              </select>
              <p className="text-2xs text-slate-500 leading-relaxed">
                Mengatur susunan kursi putra/putri di dalam masing-masing ruang ujian.
              </p>
            </div>
          </div>

          {/* Class Order & Inside Class Sorting (shown when relevant) */}
          {(settings.sortMethod === 'class-order' ||
            settings.sortMethod === 'nis-cross-class' ||
            settings.sortMethod === 'absen-order') && (
            <div className="space-y-4 pt-2 border-t border-slate-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Urutan Prioritas Kelas ({currentClassOrder.length} Kelas Terdeteksi)
                  </span>
                  <span className="text-2xs text-slate-500">
                    Gunakan tombol panah (&larr; / &rarr;) untuk mengatur urutan prioritas kelas masuk ruang
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSortClassesAsc}
                    className="px-2.5 py-1 text-2xs font-semibold bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors flex items-center gap-1"
                  >
                    <ArrowUp className="w-3 h-3 text-slate-500" />
                    <span>Urut A &rarr; Z</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSortClassesDesc}
                    className="px-2.5 py-1 text-2xs font-semibold bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors flex items-center gap-1"
                  >
                    <ArrowDown className="w-3 h-3 text-slate-500" />
                    <span>Urut Z &rarr; A</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetClassOrder}
                    className="px-2.5 py-1 text-2xs font-semibold bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors"
                  >
                    Reset
                  </button>
                </div>
              </div>

              {/* Class Priority Sequence Badges */}
              <div className="flex flex-wrap items-center gap-2">
                {currentClassOrder.map((clsName, idx) => {
                  const studentCount = classStats[clsName] || 0;
                  const isFirst = idx === 0;
                  const isLast = idx === currentClassOrder.length - 1;

                  return (
                    <div
                      key={clsName}
                      className="bg-white border border-slate-300 rounded-lg p-2 flex items-center gap-2 shadow-2xs hover:border-slate-400 transition-colors"
                    >
                      <span className="w-5 h-5 rounded-full theme-brand-mark font-mono font-bold text-2xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="pr-1">
                        <span className="text-xs font-bold text-slate-900 block leading-tight">
                          {clsName}
                        </span>
                        <span className="text-2xs text-slate-500 font-mono">
                          {studentCount} siswa
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 border-l border-slate-200 pl-1.5 ml-1">
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => handleMoveClass(idx, 'up')}
                          className={`p-1 rounded transition-colors ${
                            isFirst
                              ? 'text-slate-300 cursor-not-allowed'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                          title="Pindahkan lebih awal"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => handleMoveClass(idx, 'down')}
                          className={`p-1 rounded transition-colors ${
                            isLast
                              ? 'text-slate-300 cursor-not-allowed'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                          title="Pindahkan lebih akhir"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sub-parameters: Sort inside class & Fill Policy */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Option A: Urutan Siswa Dalam Kelas */}
                <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                  <label className="block text-xs font-bold text-slate-800">
                    Urutan Siswa di Dalam Tiap Kelas
                  </label>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 cursor-pointer text-xs">
                      <input
                        type="radio"
                        name="classSortInside"
                        checked={(settings.classSortInside || 'absen-asc') === 'absen-asc'}
                        onChange={() =>
                          onUpdateSettings({ ...settings, classSortInside: 'absen-asc' })
                        }
                        className="text-slate-900 focus:ring-slate-900"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">
                          Nomor Absen di Kelas (1 &rarr; N)
                        </span>
                        <span className="text-2xs text-slate-500 block">
                          Mengurutkan peserta berdasarkan No. Absen resmi masing-masing kelas.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs pt-1 border-t border-slate-100">
                      <input
                        type="radio"
                        name="classSortInside"
                        checked={settings.classSortInside === 'nis-asc'}
                        onChange={() =>
                          onUpdateSettings({ ...settings, classSortInside: 'nis-asc' })
                        }
                        className="text-slate-900 focus:ring-slate-900"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Nomor Induk Siswa (NIS Naik)</span>
                        <span className="text-2xs text-slate-500 block">
                          Diurutkan berdasarkan nomor induk terkecil ke terbesar.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs pt-1 border-t border-slate-100">
                      <input
                        type="radio"
                        name="classSortInside"
                        checked={settings.classSortInside === 'name-asc'}
                        onChange={() =>
                          onUpdateSettings({ ...settings, classSortInside: 'name-asc' })
                        }
                        className="text-slate-900 focus:ring-slate-900"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">Nama Lengkap Siswa (A &rarr; Z)</span>
                        <span className="text-2xs text-slate-500 block">
                          Diurutkan berdasarkan abjad nama lengkap siswa.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Option B: Kebijakan Pengisian Kursi Ruangan */}
                {settings.sortMethod === 'class-order' && (
                  <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                    <label className="block text-xs font-bold text-slate-800">
                      Kebijakan Campur / Pisah Kelas per Ruang
                    </label>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 cursor-pointer text-xs">
                        <input
                          type="radio"
                          name="classFillPolicy"
                          checked={(settings.classFillPolicy || 'continuous') === 'continuous'}
                          onChange={() =>
                            onUpdateSettings({ ...settings, classFillPolicy: 'continuous' })
                          }
                          className="text-slate-900 focus:ring-slate-900"
                        />
                        <div>
                          <span className="font-semibold text-slate-800">
                            Berkelanjutan / Isi Penuh (Continuous)
                          </span>
                          <span className="text-2xs text-slate-500 block">
                            Ruang diisi penuh hingga kapasitas maksimal, sisa siswa masuk ruang berikutnya (hemat ruang).
                          </span>
                        </div>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-xs pt-1 border-t border-slate-100">
                        <input
                          type="radio"
                          name="classFillPolicy"
                          checked={settings.classFillPolicy === 'max-2-classes'}
                          onChange={() =>
                            onUpdateSettings({ ...settings, classFillPolicy: 'max-2-classes' })
                          }
                          className="text-slate-900 focus:ring-slate-900"
                        />
                        <div>
                          <span className="font-semibold text-slate-800">
                            Maksimal 2 Kelas per Ruang
                          </span>
                          <span className="text-2xs text-slate-500 block">
                            Membatasi tiap ruang ujian maksimal berisi 2 rombel berbeda agar lebih tertib.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-xs pt-1 border-t border-slate-100">
                        <input
                          type="radio"
                          name="classFillPolicy"
                          checked={settings.classFillPolicy === 'separate-room'}
                          onChange={() =>
                            onUpdateSettings({ ...settings, classFillPolicy: 'separate-room' })
                          }
                          className="text-slate-900 focus:ring-slate-900"
                        />
                        <div>
                          <span className="font-semibold text-slate-800">
                            Pisah Ruang per Kelas (Separate Room)
                          </span>
                          <span className="text-2xs text-slate-500 block">
                            Tiap kelas menempati ruang tersendiri tanpa bercampur kelas lain (jika ruang mencukupi).
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Live Projected Room Breakdown */}
          {projectedAllocation && (
            <div className="pt-2 border-t border-slate-200/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 theme-accent-icon" />
                  Simulasi &amp; Proyeksi Penempatan ke Ruang Ujian:
                </span>
                <span className="text-2xs font-mono text-slate-500">
                  Total {projectedAllocation.summary.allocatedStudents} siswa &rarr; {projectedAllocation.summary.totalRooms} ruangan
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {projectedAllocation.summary.roomBreakdowns.map((rb) => {
                  const isFull = rb.allocatedCount >= rb.room.capacity;
                  return (
                    <div
                      key={rb.room.id}
                      className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-2xs font-bold px-1.5 py-0.5 bg-slate-100 rounded text-slate-800">
                            {rb.room.code}
                          </span>
                          <span className="text-xs font-bold text-slate-900">{rb.room.name}</span>
                        </div>
                        <span
                          className={`text-2xs font-mono font-bold px-1.5 py-0.5 rounded ${
                            isFull
                              ? 'bg-slate-900 text-white'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {rb.allocatedCount}/{rb.room.capacity}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {rb.classCounts && rb.classCounts.length > 0 ? (
                          rb.classCounts.map((cc) => (
                            <div
                              key={cc.className}
                              className="flex items-center justify-between text-2xs py-0.5 px-1.5 rounded bg-slate-50 border border-slate-200/80"
                            >
                              <span className="font-semibold text-slate-800">{cc.className}</span>
                              <span className="font-mono font-bold theme-accent-text">
                                {cc.count} siswa
                              </span>
                            </div>
                          ))
                        ) : (
                          <span className="text-2xs text-slate-400 italic">Ruang kosong</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* KONFIGURASI FORMAT NOMOR UJIAN (PILIHAN & MANUAL)            */}
        {/* ============================================================ */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg theme-brand-mark flex items-center justify-center shrink-0">
                <Hash className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  Format Nomor Ujian / Peserta (Pilihan Otomatis &amp; Manual)
                </h3>
                <p className="text-2xs text-slate-500">
                  Pilih format standar, tulis template manual kustom, atau gunakan nomor ujian manual per siswa
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs">
                <span className="text-2xs text-slate-500 mr-1.5">Contoh Hasil:</span>
                <strong className="font-mono theme-accent-text">
                  {formatParticipantNumber({
                    student: sampleStudentForPreview,
                    room: sampleRoomForPreview,
                    roomIndex: 0,
                    seatNumber: 1,
                    globalSeq: 1,
                    settings,
                  })}
                </strong>
              </div>
              <button
                type="button"
                onClick={onRunAllocation}
                className="px-3 py-1.5 text-xs font-bold theme-btn-primary rounded-md whitespace-nowrap"
              >
                Terapkan Format
              </button>
            </div>
          </div>

          {/* 3 Mode Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            {[
              {
                mode: 'auto-preset' as ParticipantNumberMode,
                title: 'Pilihan Format Otomatis',
                desc: 'Pilih dari 6 pola nomor ujian siap pakai',
              },
              {
                mode: 'auto-custom' as ParticipantNumberMode,
                title: 'Format Manual (Template Kustom)',
                desc: 'Ketik susunan kode & variabel secara bebas',
              },
              {
                mode: 'manual-per-student' as ParticipantNumberMode,
                title: 'Input Manual per Siswa',
                desc: 'Gunakan nomor ujian yang diketik manual per siswa',
              },
            ].map((item) => {
              const active = (settings.participantNumberMode || 'auto-preset') === item.mode;
              return (
                <button
                  key={item.mode}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, participantNumberMode: item.mode })
                  }
                  className={`p-3 rounded-lg border text-left transition-all ${
                    active
                      ? 'theme-card-active'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{item.title}</span>
                    {active && <Check className="w-3.5 h-3.5 theme-accent-icon shrink-0" />}
                  </div>
                  <p className="text-2xs text-slate-500 mt-0.5">{item.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Common Format Parameters (Prefix, Separator, Digits, Start Seq) */}
          {(settings.participantNumberMode || 'auto-preset') !== 'manual-per-student' && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-white border border-slate-200 rounded-lg p-3 text-xs">
              <div>
                <label className="block text-2xs font-bold text-slate-700 mb-1">
                  Prefix / Kode Ujian
                </label>
                <input
                  type="text"
                  value={settings.participantPrefix}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      participantPrefix: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="UJN"
                  className="w-full px-2.5 py-1.5 font-mono font-bold text-xs border border-slate-300 rounded focus:border-slate-900 focus:outline-none uppercase"
                />
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-700 mb-1">
                  Pemisah (Separator)
                </label>
                <select
                  value={settings.participantSeparator !== undefined ? settings.participantSeparator : '-'}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      participantSeparator: e.target.value as '-' | '.' | '/' | '',
                    })
                  }
                  className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-300 rounded focus:border-slate-900 focus:outline-none bg-white"
                >
                  <option value="-">Tanda Hubung (-)</option>
                  <option value=".">Titik (.)</option>
                  <option value="/">Garis Miring (/)</option>
                  <option value="">Tanpa Pemisah</option>
                </select>
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-700 mb-1">
                  Digit No. Meja
                </label>
                <select
                  value={settings.participantSeatDigits === 3 ? 3 : 2}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      participantSeatDigits: Number(e.target.value) === 3 ? 3 : 2,
                    })
                  }
                  className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-300 rounded focus:border-slate-900 focus:outline-none bg-white"
                >
                  <option value={2}>2 Digit (01, 02)</option>
                  <option value={3}>3 Digit (001, 002)</option>
                </select>
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-700 mb-1">
                  Digit No. Urut
                </label>
                <select
                  value={settings.participantSeqDigits === 4 ? 4 : 3}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      participantSeqDigits: Number(e.target.value) === 4 ? 4 : 3,
                    })
                  }
                  className="w-full px-2.5 py-1.5 font-mono text-xs border border-slate-300 rounded focus:border-slate-900 focus:outline-none bg-white"
                >
                  <option value={3}>3 Digit (001)</option>
                  <option value={4}>4 Digit (0001)</option>
                </select>
              </div>

              <div>
                <label className="block text-2xs font-bold text-slate-700 mb-1">
                  Mulai No. Urut Dari
                </label>
                <input
                  type="number"
                  min="1"
                  max="99999"
                  value={settings.participantSeqStart || 1}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      participantSeqStart: Math.max(1, parseInt(e.target.value, 10) || 1),
                    })
                  }
                  className="w-full px-2.5 py-1.5 font-mono font-bold text-xs border border-slate-300 rounded focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Mode 1: Preset Choices */}
          {(settings.participantNumberMode || 'auto-preset') === 'auto-preset' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PARTICIPANT_PRESET_OPTIONS.map((preset) => {
                const isSelected =
                  (settings.participantFormatPreset || 'prefix-room-seat') === preset.id;
                const previewCode = formatParticipantNumber({
                  student: sampleStudentForPreview,
                  room: sampleRoomForPreview,
                  roomIndex: 0,
                  seatNumber: 1,
                  globalSeq: 1,
                  settings: {
                    ...settings,
                    participantNumberMode: 'auto-preset',
                    participantFormatPreset: preset.id,
                    preserveManualParticipantNo: false,
                  },
                });
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        participantNumberMode: 'auto-preset',
                        participantFormatPreset: preset.id as ParticipantFormatPreset,
                      })
                    }
                    className={`p-3 rounded-lg border text-left transition-all space-y-1 ${
                      isSelected
                        ? 'bg-white border-slate-900 ring-1 ring-slate-900 shadow-2xs'
                        : 'bg-white/80 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{preset.label}</span>
                      <span className="font-mono text-2xs font-bold px-2 py-0.5 rounded theme-accent-badge border">
                        {previewCode}
                      </span>
                    </div>
                    <p className="text-2xs text-slate-500">{preset.description}</p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mode 2: Manual Custom Pattern Builder */}
          {settings.participantNumberMode === 'auto-custom' && (
            <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-800">
                  Pola Format Nomor Ujian Manual (Template Kustom)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={settings.participantCustomPattern ?? '{PREFIX}-{TAHUN2}-{NO_RUANG}-{MEJA}'}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        participantCustomPattern: e.target.value,
                      })
                    }
                    placeholder="Contoh: {PREFIX}-{TAHUN2}-{NO_RUANG}-{MEJA} atau 2026/{KELAS}/{ABSEN}"
                    className="flex-1 min-w-[260px] px-3 py-2 font-mono text-xs font-bold border border-slate-300 rounded-md focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        participantCustomPattern: '{PREFIX}-{TAHUN2}-{NO_RUANG}-{MEJA}',
                      })
                    }
                    className="px-2.5 py-2 text-2xs font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md text-slate-700"
                  >
                    Reset Template
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-2xs font-semibold text-slate-600 block">
                  Klik token berikut untuk menambahkan variabel ke template manual:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PARTICIPANT_PATTERN_TOKENS.map((t) => (
                    <button
                      key={t.token}
                      type="button"
                      onClick={() => handleInsertCustomToken(t.token)}
                      className="px-2 py-1 text-2xs font-mono bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded text-slate-800 flex items-center gap-1 transition-colors"
                      title={`${t.label} (contoh: ${t.sample})`}
                    >
                      <span className="font-bold text-indigo-700">{t.token}</span>
                      <span className="font-sans text-3xs text-slate-500">({t.label})</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Mode 3: Manual Per Student */}
          {settings.participantNumberMode === 'manual-per-student' && (
            <div className="bg-white border border-amber-200 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <Edit3 className="w-3.5 h-3.5 text-amber-600" />
                  <span>Mode Input Manual per Siswa Aktif</span>
                </div>
                <p className="text-2xs text-slate-600 leading-relaxed">
                  Sistem akan mempertahankan nomor ujian yang Anda ketik manual di menu <strong>Data Siswa</strong> atau impor Excel. Siswa yang nomor ujiannya belum diisi manual akan memakai format cadangan ({settings.participantFormatPreset || 'prefix-room-seat'}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('manage-students')}
                className="px-3 py-2 text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-md whitespace-nowrap shrink-0"
              >
                Buka Input di Data Siswa &rarr;
              </button>
            </div>
          )}

          {/* Footer options: Preserve Manual Checkbox & Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
            <label className="flex items-center gap-2 cursor-pointer text-slate-700">
              <input
                type="checkbox"
                checked={settings.preserveManualParticipantNo !== false}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    preserveManualParticipantNo: e.target.checked,
                  })
                }
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>
                Pertahankan nomor ujian yang diisi manual per siswa saat menjalankan alokasi otomatis
              </span>
            </label>

            <div className="flex items-center gap-1.5 text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Penomoran kursi &amp; peserta tersinkron ke Kartu, Meja, dan Daftar Hadir</span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Recharts Bar Chart: Perbandingan Kapasitas vs Siswa Teralokasi */}
      <div className="theme-surface border rounded-lg p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Visualisasi Kapasitas vs Siswa Teralokasi Tiap Ruangan
              </h2>
              <span className="text-2xs font-mono font-bold px-2 py-0.5 theme-accent-badge border rounded">
                Recharts Bar Chart
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Grafik batang interaktif membandingkan aturan kapasitas meja vs jumlah peserta ujian yang menempati ruang
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <div className="px-2.5 py-1 theme-surface-alt border rounded-md font-mono">
              <span className="text-slate-500 text-2xs block">KETERISIAN TOTAL</span>
              <strong className="theme-accent-text">{avgOccupancy}%</strong>
            </div>
            <div className="px-2.5 py-1 theme-surface-alt border rounded-md font-mono">
              <span className="text-slate-500 text-2xs block">RUANG PENUH</span>
              <strong className="theme-accent-text">{fullRooms} / {rooms.length} Ruang</strong>
            </div>
          </div>
        </div>

        {/* Recharts Container */}
        <div className="w-full pt-2">
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 15, right: 20, left: -10, bottom: 5 }}
                barGap={8}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={34}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Bar
                  dataKey="kapasitas"
                  name="Kapasitas Kursi (Aturan)"
                  fill={themeTokens.chartCap}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="teralokasi"
                  name="Siswa Teralokasi (Terisi)"
                  fill={themeTokens.chartBar}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="kosong"
                  name="Sisa Kursi Kosong"
                  fill={themeTokens.chartEmpty}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart Bottom Info Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-md border border-slate-200">
            <span className="text-slate-600">Total Kursi Sesuai Aturan:</span>
            <span className="font-mono font-bold text-slate-900">{summary.totalCapacity} Kursi</span>
          </div>
          <div className="flex items-center justify-between p-2.5 bg-emerald-50/70 rounded-md border border-emerald-200">
            <span className="text-emerald-800">Siswa Telah Dialokasikan:</span>
            <span className="font-mono font-bold text-emerald-900">{summary.allocatedStudents} Siswa</span>
          </div>
          <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-md border border-slate-200">
            <span className="text-slate-600">Kursi Cadangan Tersedia:</span>
            <span className="font-mono font-bold text-slate-900">{summary.remainingCapacity} Kursi</span>
          </div>
        </div>
      </div>

      {/* Room Breakdown Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Rekapitulasi Ruang Ujian</h2>
            <p className="text-xs text-slate-500">
              Status keterisian meja dan alokasi siswa per ruangan
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigateTab('circulation')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 flex items-center gap-1"
            >
              <span>Lihat Sirkulasi Ruang & Kelas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={() => onNavigateTab('rooms')}
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1"
            >
              <span>Kelola Daftar Ruangan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summary.roomBreakdowns.map((rb) => {
            const isFull = rb.allocatedCount >= rb.room.capacity;
            return (
              <div
                key={rb.room.id}
                className="theme-surface border rounded-lg p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold px-1.5 py-0.5 theme-accent-badge border rounded">
                          {rb.room.code}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">{rb.room.name}</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{rb.room.building}</p>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {rb.allocatedCount} / {rb.room.capacity}
                      </span>
                      <span className="text-xs text-slate-500 block">Kursi Terisi</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isFull ? 'theme-progress-fill' : rb.allocatedCount > 0 ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                      style={{ width: `${Math.min(100, rb.occupancyRate)}%` }}
                    />
                  </div>

                  {/* Details */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs py-2 border-y border-slate-100">
                    <div>
                      <span className="text-slate-500 block">Rentang NIS:</span>
                      <span className="font-mono font-medium text-slate-800">
                        {rb.nisMin && rb.nisMax ? `${rb.nisMin} - ${rb.nisMax}` : '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Pengawas:</span>
                      <span className="text-slate-800 truncate block" title={rb.room.invigilator1}>
                        {rb.room.invigilator1}
                      </span>
                      {rb.room.invigilator1Nip && (
                        <span className="text-2xs font-mono text-slate-500 truncate block">
                          NIP. {rb.room.invigilator1Nip}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Class composition tags */}
                  {rb.classCounts && rb.classCounts.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-2xs font-semibold text-slate-500 uppercase tracking-wide">
                        Komposisi Rombel:
                      </span>
                      {rb.classCounts.map((cc) => (
                        <span
                          key={cc.className}
                          className="inline-flex items-center gap-1 text-2xs font-medium px-2 py-0.5 rounded theme-accent-badge border"
                        >
                          <span className="font-bold">{cc.className}</span>
                          <span className="font-mono opacity-85">({cc.count} siswa)</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-3 pt-2 flex items-center justify-between gap-2 text-xs">
                  <button
                    onClick={() => onSelectRoomForSeating(rb.room.id)}
                    className="font-semibold theme-accent-text hover:opacity-80 flex items-center gap-1"
                  >
                    <span>Denah Kursi</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <button
                      onClick={() => exportRoomParticipantsPdf(rb.room, students, settings)}
                      className="px-2 py-1 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded flex items-center gap-1"
                      title="Unduh Data Peserta Ruang (PDF)"
                    >
                      <Users className="w-3 h-3 text-slate-500" />
                      <span>Data Peserta</span>
                    </button>
                    <button
                      onClick={() => exportDoorPosterPdf(rb.room, students, settings)}
                      className="px-2 py-1 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded flex items-center gap-1"
                      title="Unduh Tempelan Pintu Ruang (PDF)"
                    >
                      <DoorOpen className="w-3 h-3 text-slate-500" />
                      <span>Tempelan Pintu</span>
                    </button>
                    <button
                      onClick={() => exportAttendancePdfForRoom(rb.room, students, settings)}
                      className="px-2 py-1 text-slate-700 hover:bg-slate-100 border border-slate-200 rounded flex items-center gap-1"
                      title="Unduh Daftar Hadir (PDF)"
                    >
                      <FileText className="w-3 h-3 text-slate-500" />
                      <span>Daftar Hadir</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
