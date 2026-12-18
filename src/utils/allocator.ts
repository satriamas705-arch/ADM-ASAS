import {
  Student,
  Room,
  ExamSettings,
  SortMethod,
  AllocationSummary,
  ParticipantFormatPreset,
  SeatOrderPattern,
  GenderAllocationPolicy,
} from '../types';

/**
 * Natural comparison for NIS (works for numeric string like '240101' as well as alphanumeric)
 */
export function compareNis(a: string, b: string): number {
  const numA = Number(a);
  const numB = Number(b);
  if (!isNaN(numA) && !isNaN(numB)) {
    return numA - numB;
  }
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Comparison by class attendance number (absenNo), falling back to NIS and Name
 */
export function compareAbsen(a: Student, b: Student): number {
  const absenA = typeof a.absenNo === 'number' && a.absenNo > 0 ? a.absenNo : Number.MAX_SAFE_INTEGER;
  const absenB = typeof b.absenNo === 'number' && b.absenNo > 0 ? b.absenNo : Number.MAX_SAFE_INTEGER;
  if (absenA !== absenB) return absenA - absenB;
  const nisDiff = compareNis(a.nis, b.nis);
  if (nisDiff !== 0) return nisDiff;
  return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
}

export interface ParticipantFormatPresetOption {
  id: ParticipantFormatPreset;
  label: string;
  description: string;
  examplePattern: string;
}

export const PARTICIPANT_PRESET_OPTIONS: ParticipantFormatPresetOption[] = [
  {
    id: 'prefix-room-seat',
    label: 'Prefix + Ruang + Meja',
    description: 'Standar kartu & denah (kode ruang + nomor meja)',
    examplePattern: '{PREFIX}-{RUANG}-{MEJA}',
  },
  {
    id: 'prefix-seq',
    label: 'Prefix + Urut Global',
    description: 'Nomor urut berkesinambungan dari awal s/d akhir',
    examplePattern: '{PREFIX}-{URUT}',
  },
  {
    id: 'year-room-seat',
    label: 'Tahun + No. Ruang + Meja',
    description: 'Format 2 digit tahun ajaran, nomor ruang & meja',
    examplePattern: '{TAHUN2}-{NO_RUANG}-{MEJA}',
  },
  {
    id: 'year-seq',
    label: 'Tahun + Urut Global',
    description: 'Format resmi tahun ajaran + nomor urut peserta',
    examplePattern: '{TAHUN}-{URUT}',
  },
  {
    id: 'prefix-class-absen',
    label: 'Prefix + Kelas + Absen',
    description: 'Berdasarkan identitas rombel dan nomor absen kelas',
    examplePattern: '{PREFIX}-{KELAS}-{ABSEN}',
  },
  {
    id: 'prefix-nis',
    label: 'Prefix + NIS Siswa',
    description: 'Menggunakan Nomor Induk Siswa sebagai kode unik',
    examplePattern: '{PREFIX}-{NIS}',
  },
];

export const PARTICIPANT_PATTERN_TOKENS: { token: string; label: string; sample: string }[] = [
  { token: '{PREFIX}', label: 'Prefix Ujian', sample: 'UJN' },
  { token: '{TAHUN}', label: 'Tahun (4 digit)', sample: '2026' },
  { token: '{TAHUN2}', label: 'Tahun (2 digit)', sample: '26' },
  { token: '{RUANG}', label: 'Kode Ruang', sample: 'R01' },
  { token: '{NO_RUANG}', label: 'Nomor Ruang', sample: '01' },
  { token: '{MEJA}', label: 'Nomor Meja', sample: '01' },
  { token: '{URUT}', label: 'Urut Peserta', sample: '001' },
  { token: '{ABSEN}', label: 'No. Absen Kelas', sample: '01' },
  { token: '{NIS}', label: 'NIS Siswa', sample: '240101' },
  { token: '{KELAS}', label: 'Kelas Ringkas', sample: 'XMIPA1' },
  { token: '{TINGKAT}', label: 'Tingkat Kelas', sample: 'X' },
  { token: '{L_P}', label: 'Gender (L/P)', sample: 'L' },
];

export interface FormatParticipantParams {
  student: Student;
  room: Room;
  roomIndex: number;
  seatNumber: number;
  globalSeq: number;
  settings: Partial<ExamSettings>;
}

/**
 * Formats an exam participant number according to preset, custom manual pattern, or per-student manual entry.
 */
export function formatParticipantNumber({
  student,
  room,
  roomIndex,
  seatNumber,
  globalSeq,
  settings,
}: FormatParticipantParams): string {
  const mode = settings.participantNumberMode || 'auto-preset';
  const manualValue = student.participantNo?.trim();

  if (mode === 'manual-per-student' && manualValue) {
    return manualValue;
  }

  if (
    settings.preserveManualParticipantNo !== false &&
    student.manualParticipantNo &&
    manualValue
  ) {
    return manualValue;
  }

  const prefix = (settings.participantPrefix || 'UJN').trim().toUpperCase();
  const sep = settings.participantSeparator !== undefined ? settings.participantSeparator : '-';
  const seatDigits = settings.participantSeatDigits === 3 ? 3 : 2;
  const seqDigits = settings.participantSeqDigits === 4 ? 4 : 3;
  const seqStart = Math.max(1, Number(settings.participantSeqStart) || 1);
  const effectiveSeq = seqStart + Math.max(0, globalSeq - 1);

  const seatStr = String(Math.max(1, seatNumber)).padStart(seatDigits, '0');
  const seqStr = String(effectiveSeq).padStart(seqDigits, '0');

  const yearMatch = (settings.academicYear || '2026').match(/\d{4}/);
  const tahun = yearMatch ? yearMatch[0] : '2026';
  const tahun2 = tahun.slice(-2);

  const roomCode = (room.code || `R${String(roomIndex + 1).padStart(2, '0')}`).trim().toUpperCase();
  const roomNumMatch = roomCode.match(/\d+/);
  const noRuang = String(roomNumMatch ? Number(roomNumMatch[0]) : roomIndex + 1).padStart(2, '0');

  const absenStr =
    typeof student.absenNo === 'number' && student.absenNo > 0
      ? String(student.absenNo).padStart(2, '0')
      : seatStr;
  const nisStr = (student.nis || String(effectiveSeq)).trim();
  const nisnStr = (student.nisn || nisStr).trim();
  const kelasRaw = (student.className || 'UMUM').trim();
  const kelasCompact = kelasRaw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'UMUM';
  const tingkatMatch = kelasRaw.match(/^(XII|XI|X|IX|VIII|VII|\d+)/i);
  const tingkat = tingkatMatch ? tingkatMatch[1].toUpperCase() : kelasCompact.slice(0, 2);
  const genderStr = student.gender || 'L';

  if (mode === 'auto-custom') {
    const template =
      (settings.participantCustomPattern || '{PREFIX}-{TAHUN2}-{NO_RUANG}-{MEJA}').trim() ||
      '{PREFIX}-{RUANG}-{MEJA}';
    const tokenMap: Record<string, string> = {
      PREFIX: prefix,
      TAHUN: tahun,
      TAHUN2: tahun2,
      RUANG: roomCode,
      NO_RUANG: noRuang,
      MEJA: seatStr,
      URUT: seqStr,
      ABSEN: absenStr,
      NIS: nisStr,
      NISN: nisnStr,
      KELAS: kelasCompact,
      KELAS_RAW: kelasRaw.toUpperCase(),
      TINGKAT: tingkat,
      L_P: genderStr,
    };
    const replaced = template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => {
      const upper = key.toUpperCase();
      return upper in tokenMap ? tokenMap[upper] : match;
    });
    return replaced || `${prefix}-${roomCode}-${seatStr}`;
  }

  const preset: ParticipantFormatPreset = settings.participantFormatPreset || 'prefix-room-seat';
  switch (preset) {
    case 'prefix-seq':
      return [prefix, seqStr].filter(Boolean).join(sep);
    case 'year-room-seat':
      return [tahun2, noRuang, seatStr].filter(Boolean).join(sep);
    case 'year-seq':
      return [tahun, seqStr].filter(Boolean).join(sep);
    case 'prefix-class-absen':
      return [prefix, kelasCompact, absenStr].filter(Boolean).join(sep);
    case 'prefix-nis':
      return [prefix, nisStr].filter(Boolean).join(sep);
    case 'prefix-room-seat':
    default:
      return [prefix, roomCode, seatStr].filter(Boolean).join(sep);
  }
}

/**
 * Generates physical desk seat numbers for each cell in a room grid (row-major array of length capacity or rows*columns).
 */
export function getSeatGridNumbers(
  capacity: number,
  columns: number,
  pattern: SeatOrderPattern = 'row-ltr'
): (number | null)[] {
  const safeCap = Math.max(1, capacity);
  const safeCols = Math.max(2, Math.min(6, columns || 4));
  const totalRows = Math.ceil(safeCap / safeCols);
  const grid: (number | null)[] = Array(totalRows * safeCols).fill(null);

  if (pattern === 'col-ttb') {
    let seat = 1;
    for (let c = 0; c < safeCols && seat <= safeCap; c++) {
      for (let r = 0; r < totalRows && seat <= safeCap; r++) {
        grid[r * safeCols + c] = seat;
        seat++;
      }
    }
    return grid.slice(0, totalRows * safeCols);
  }

  if (pattern === 'zigzag') {
    let seat = 1;
    for (let r = 0; r < totalRows && seat <= safeCap; r++) {
      const seatsInRow = Math.min(safeCols, safeCap - r * safeCols);
      if (r % 2 === 0) {
        for (let c = 0; c < seatsInRow; c++) {
          grid[r * safeCols + c] = seat++;
        }
      } else {
        for (let c = seatsInRow - 1; c >= 0; c--) {
          grid[r * safeCols + c] = seat++;
        }
      }
    }
    return grid;
  }

  // Default: row-ltr
  for (let i = 0; i < safeCap; i++) {
    grid[i] = i + 1;
  }
  return grid.slice(0, safeCap);
}

function getOrderedClassList(detectedClasses: string[], customClassOrder?: string[]): string[] {
  if (customClassOrder && customClassOrder.length > 0) {
    const orderSet = new Set(customClassOrder);
    const ordered = customClassOrder.filter((c) => detectedClasses.includes(c));
    const remaining = detectedClasses
      .filter((c) => !orderSet.has(c))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
    return [...ordered, ...remaining];
  }
  return [...detectedClasses].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
}

function sortWithinClass(list: Student[], sortInside: 'absen-asc' | 'nis-asc' | 'name-asc'): Student[] {
  const copy = [...list];
  if (sortInside === 'name-asc') {
    return copy.sort((a, b) => a.name.localeCompare(b.name, 'id', { sensitivity: 'base' }));
  }
  if (sortInside === 'absen-asc') {
    return copy.sort(compareAbsen);
  }
  return copy.sort((a, b) => compareNis(a.nis, b.nis));
}

function applyGenderArrangementInRoom(
  roomStudents: Student[],
  policy: GenderAllocationPolicy = 'mixed'
): Student[] {
  if (policy === 'mixed' || roomStudents.length <= 1) return roomStudents;

  const males = roomStudents.filter((s) => s.gender === 'L');
  const females = roomStudents.filter((s) => s.gender !== 'L');

  if (policy === 'group-gender') {
    return [...males, ...females];
  }

  // alternate-lp
  const arranged: Student[] = [];
  const maxLen = Math.max(males.length, females.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < males.length) arranged.push(males[i]);
    if (i < females.length) arranged.push(females[i]);
  }
  return arranged;
}

/**
 * Orders students based on chosen algorithm
 */
export function sortStudentsByMethod(
  students: Student[],
  method: SortMethod,
  classOptions?: {
    customClassOrder?: string[];
    classSortInside?: 'absen-asc' | 'nis-asc' | 'name-asc';
  }
): Student[] {
  const cloned = [...students];
  const sortInside = classOptions?.classSortInside || 'nis-asc';

  switch (method) {
    case 'class-order': {
      const classMap: Record<string, Student[]> = {};
      for (const student of cloned) {
        const cls = student.className?.trim() || 'Tanpa Kelas';
        if (!classMap[cls]) classMap[cls] = [];
        classMap[cls].push(student);
      }

      for (const cls of Object.keys(classMap)) {
        classMap[cls] = sortWithinClass(classMap[cls], sortInside);
      }

      const orderedClasses = getOrderedClassList(
        Object.keys(classMap),
        classOptions?.customClassOrder
      );

      const result: Student[] = [];
      for (const cls of orderedClasses) {
        if (classMap[cls]) {
          result.push(...classMap[cls]);
        }
      }
      return result;
    }

    case 'absen-order': {
      // Sort across all classes by attendance number (Absen 1 all classes, Absen 2 all classes, etc.)
      const classOrder = getOrderedClassList(
        Array.from(new Set(cloned.map((s) => s.className?.trim() || 'Tanpa Kelas'))),
        classOptions?.customClassOrder
      );
      const classRank = new Map<string, number>();
      classOrder.forEach((cls, idx) => classRank.set(cls, idx));

      return cloned.sort((a, b) => {
        const absenA =
          typeof a.absenNo === 'number' && a.absenNo > 0 ? a.absenNo : Number.MAX_SAFE_INTEGER;
        const absenB =
          typeof b.absenNo === 'number' && b.absenNo > 0 ? b.absenNo : Number.MAX_SAFE_INTEGER;
        if (absenA !== absenB) return absenA - absenB;
        const clsA = classRank.get(a.className?.trim() || 'Tanpa Kelas') ?? 9999;
        const clsB = classRank.get(b.className?.trim() || 'Tanpa Kelas') ?? 9999;
        if (clsA !== clsB) return clsA - clsB;
        return compareNis(a.nis, b.nis);
      });
    }

    case 'nis-asc':
      return cloned.sort((a, b) => compareNis(a.nis, b.nis));

    case 'nis-desc':
      return cloned.sort((a, b) => compareNis(b.nis, a.nis));

    case 'nis-cross-class': {
      const classMap: Record<string, Student[]> = {};
      for (const student of cloned) {
        const cls = student.className?.trim() || 'Tanpa Kelas';
        if (!classMap[cls]) classMap[cls] = [];
        classMap[cls].push(student);
      }

      const classNames = getOrderedClassList(
        Object.keys(classMap),
        classOptions?.customClassOrder
      );
      for (const cls of classNames) {
        classMap[cls] = sortWithinClass(classMap[cls], sortInside);
      }

      const result: Student[] = [];
      let hasMore = true;
      let index = 0;

      while (hasMore) {
        hasMore = false;
        for (const cls of classNames) {
          const list = classMap[cls];
          if (index < list.length) {
            result.push(list[index]);
            hasMore = true;
          }
        }
        index++;
      }
      return result;
    }

    case 'nis-odd-even': {
      const odds: Student[] = [];
      const evens: Student[] = [];

      for (const student of cloned) {
        const lastChar = student.nis.trim().slice(-1);
        const lastDigit = parseInt(lastChar, 10);
        if (!isNaN(lastDigit) && lastDigit % 2 === 0) {
          evens.push(student);
        } else {
          odds.push(student);
        }
      }

      odds.sort((a, b) => compareNis(a.nis, b.nis));
      evens.sort((a, b) => compareNis(a.nis, b.nis));

      const result: Student[] = [];
      const maxLen = Math.max(odds.length, evens.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < odds.length) result.push(odds[i]);
        if (i < evens.length) result.push(evens[i]);
      }
      return result;
    }

    default:
      return cloned.sort((a, b) => compareNis(a.nis, b.nis));
  }
}

/**
 * Automatically allocates students to rooms and assigns seat & participant numbers
 */
export function allocateStudentsToRooms(
  students: Student[],
  rooms: Room[],
  settings: ExamSettings
): { allocatedStudents: Student[]; summary: AllocationSummary } {
  const sortedStudents = sortStudentsByMethod(students, settings.sortMethod, {
    customClassOrder: settings.customClassOrder,
    classSortInside: settings.classSortInside,
  });

  const allocatedStudents: Student[] = [];
  let studentIdx = 0;
  let globalSeq = 0;

  const roomBreakdowns: AllocationSummary['roomBreakdowns'] = [];

  // Calculate per-room allocation targets based on roomDistributionMode
  const roomTargetCounts: number[] = [];
  if (settings.roomDistributionMode === 'even-distribution' && rooms.length > 0) {
    const totalCapacity = rooms.reduce((acc, r) => acc + r.capacity, 0);
    let remaining = Math.min(sortedStudents.length, totalCapacity);
    const targets = rooms.map(() => 0);
    let changed = true;
    while (remaining > 0 && changed) {
      changed = false;
      for (let i = 0; i < rooms.length; i++) {
        if (remaining > 0 && targets[i] < rooms[i].capacity) {
          targets[i]++;
          remaining--;
          changed = true;
        }
      }
    }
    roomTargetCounts.push(...targets);
  } else {
    for (const room of rooms) {
      roomTargetCounts.push(room.capacity);
    }
  }

  for (let rIdx = 0; rIdx < rooms.length; rIdx++) {
    const room = rooms[rIdx];
    const pickedForRoom: Student[] = [];
    const distinctClassesInRoom = new Set<string>();
    const capacity = Math.max(1, room.capacity);
    const maxSeatsForRoom = roomTargetCounts[rIdx] ?? capacity;

    for (let seat = 1; seat <= maxSeatsForRoom && studentIdx < sortedStudents.length; seat++) {
      const student = sortedStudents[studentIdx];
      const studentClass = student.className?.trim() || 'Tanpa Kelas';

      // Separate-room policy
      if (
        settings.sortMethod === 'class-order' &&
        settings.classFillPolicy === 'separate-room' &&
        pickedForRoom.length > 0 &&
        rIdx < rooms.length - 1 &&
        studentClass !== (pickedForRoom[0].className?.trim() || 'Tanpa Kelas')
      ) {
        break;
      }

      // Max 2 classes per room policy
      if (
        settings.sortMethod === 'class-order' &&
        settings.classFillPolicy === 'max-2-classes' &&
        !distinctClassesInRoom.has(studentClass) &&
        distinctClassesInRoom.size >= 2 &&
        rIdx < rooms.length - 1
      ) {
        break;
      }

      distinctClassesInRoom.add(studentClass);
      pickedForRoom.push(student);
      studentIdx++;
    }

    // Apply optional gender arrangement inside the room before final seat/participant assignment
    const arrangedForRoom = applyGenderArrangementInRoom(
      pickedForRoom,
      settings.genderPolicy || 'mixed'
    );

    const roomStudents: Student[] = arrangedForRoom.map((student, idx) => {
      const seat = idx + 1;
      globalSeq++;
      const participantNo = formatParticipantNumber({
        student,
        room,
        roomIndex: rIdx,
        seatNumber: seat,
        globalSeq,
        settings,
      });

      return {
        ...student,
        roomId: room.id,
        roomName: room.name,
        seatNumber: seat,
        participantNo,
      };
    });

    allocatedStudents.push(...roomStudents);

    const roomNisList = roomStudents.map((s) => s.nis).sort(compareNis);
    const nisMin = roomNisList[0];
    const nisMax = roomNisList[roomNisList.length - 1];

    const classCountMap: Record<string, number> = {};
    for (const s of roomStudents) {
      const c = s.className?.trim() || 'Tanpa Kelas';
      classCountMap[c] = (classCountMap[c] || 0) + 1;
    }
    const classCounts = Object.entries(classCountMap).map(([className, count]) => ({
      className,
      count,
    }));

    roomBreakdowns.push({
      room,
      allocatedCount: roomStudents.length,
      occupancyRate: Math.round((roomStudents.length / capacity) * 100),
      nisMin,
      nisMax,
      classCounts,
    });
  }

  // Remaining unallocated students
  while (studentIdx < sortedStudents.length) {
    const unallocated = sortedStudents[studentIdx];
    allocatedStudents.push({
      ...unallocated,
      roomId: undefined,
      roomName: undefined,
      seatNumber: undefined,
      participantNo:
        settings.preserveManualParticipantNo !== false && unallocated.manualParticipantNo
          ? unallocated.participantNo
          : undefined,
    });
    studentIdx++;
  }

  const totalCapacity = rooms.reduce((acc, r) => acc + r.capacity, 0);
  const totalAllocated = allocatedStudents.filter((s) => s.roomId).length;
  const unallocatedStudents = allocatedStudents.filter((s) => !s.roomId).length;

  const summary: AllocationSummary = {
    totalStudents: students.length,
    allocatedStudents: totalAllocated,
    unallocatedStudents,
    totalRooms: rooms.length,
    totalCapacity,
    remainingCapacity: Math.max(0, totalCapacity - totalAllocated),
    roomBreakdowns,
  };

  return { allocatedStudents, summary };
}
