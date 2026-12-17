import React, { useState, useEffect } from 'react';
import { Search, Filter, Sparkles, Users, Award, ShieldCheck, CheckCircle2, RotateCcw, School, UserPlus, Plus } from 'lucide-react';
import { soundFx } from '../../utils/soundEffects';
import { supabase } from '../../lib/supabase';

import { TopActionBar } from './components/TopActionBar';
import { StudentCard } from './components/StudentCard';
import { PointModal } from './components/PointModal';
import { AttendanceModal4 } from './components/AttendanceModal4';
import { AddClassModal4 } from './components/AddClassModal4';
import { QuickAddStudentsModal } from './components/QuickAddStudentsModal';
import { TetHaiHoaModal } from './components/TetHaiHoaModal';
import { BlindPouchModal } from './components/BlindPouchModal';
import { SuspenseCallModal } from './components/SuspenseCallModal';
import { BeeRaceModal } from './components/BeeRaceModal';
import { SeatingChartModal } from './components/SeatingChartModal';
import { DiscussionTimerModal } from './components/DiscussionTimerModal';
import { GroupTeamsModal } from './components/GroupTeamsModal';
import { RewardAllModal } from './components/RewardAllModal';
import { MarbleRaceModal } from '../marble-race/MarbleRaceModal';
import { UfoRaceModal } from '../ufo-race/UfoRaceModal';
import { BlindfoldDuckModal } from '../blindfold-duck/BlindfoldDuckModal';
import { BoatManModal } from '../boat-man/BoatManModal';
import ArmyMarchModal from './modals/ArmyMarchModal';

// Lazy-load GAME MODULE 02 (Christmas Race) & MR HAI GAME CENTER Hub
const ChristmasRaceModal = React.lazy(() =>
  import('../games/christmas-race/ChristmasRaceModal')
);
const GameCenterModal = React.lazy(() =>
  import('../games/game-center/GameCenterModal')
);
const MelonGardenModal = React.lazy(() =>
  import('../melon-garden/MelonGardenModal')
);
const RubikPickerModal = React.lazy(() =>
  import('../games/rubik-picker/RubikPickerModal')
);

export const BehaviorPage = ({
  currentClass,
  classes = [],
  students: propStudents = [],
  teacherProfile = null,
  onSelectClass,
  onRefreshClasses,
  onRefreshStudents = null
}) => {
  // State 1: students
  const [students, setStudents] = useState([]);
  // State 2: calledStudentIds
  const [calledStudentIds, setCalledStudentIds] = useState([]);
  // State 3: openedPouchNumbers
  const [openedPouchNumbers, setOpenedPouchNumbers] = useState([]);
  // State 4: avatarSize
  const [avatarSize, setAvatarSize] = useState('normal'); // 'normal' | 'large'

  // Modals state
  const [modalState, setModalState] = useState({
    addClass: false,
    quickAddStudents: false,
    attendance: false,
    points: false,
    rewardAll: false,
    tetHaiHoa: false,
    singleCall: false,
    blindPouch: false,
    multiCall: false,
    groupTeams: false,
    beeRace: false,
    marbleRace: false,
    ufoRace: false,
    blindfoldDuck: false,
    boatMan: false,
    armyMarch: false,
    christmasRace: false,
    melonGarden: false,
    rubikPicker: false,
    gameCenter: false,
    timer: false,
    seating: false
  });

  const [selectedStudentForPoints, setSelectedStudentForPoints] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTeam, setFilterTeam] = useState('all'); // 'all' | '1' | '2' | '3' | '4' | 'called' | 'absent'

  // Initialize students from props or LocalStorage
  useEffect(() => {
    if (!currentClass) {
      setStudents([]);
      return;
    }

    const classKey = currentClass.id;
    let loaded = [];

    try {
      const stored = localStorage.getItem(`behavior_students_${classKey}`);
      if (stored) loaded = JSON.parse(stored);
    } catch (e) {}

    if (!loaded || loaded.length === 0) {
      if (propStudents && propStudents.length > 0) {
        loaded = propStudents.map((st, idx) => ({
          id: st.id || `st-${idx + 1}`,
          code: st.code || `HS${String(idx + 1).padStart(2, '0')}`,
          full_name: st.full_name,
          gender: st.gender || (idx % 2 === 0 ? 'Nữ' : 'Nam'),
          plus_points: Number(st.total_stars ?? 5),
          minus_points: 0,
          status: st.status || 'Present',
          avatar: st.avatar || st.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(st.full_name)}`,
          seat_row: Number(st.seat_row || Math.floor(idx / 8) + 1),
          seat_col: Number(st.seat_col || (idx % 8) + 1),
          team_group: Number(st.team_group || (idx % 4) + 1),
          notes: st.notes || ''
        }));
      }
    }

    setStudents(loaded);
  }, [currentClass, propStudents]);

  // Save to LocalStorage whenever students update
  const updateStudentsState = (newStudents) => {
    setStudents(newStudents);
    const classKey = currentClass?.id || 'default_class';
    try {
      localStorage.setItem(`behavior_students_${classKey}`, JSON.stringify(newStudents));
    } catch (e) {}
  };

  const openModal = (name) => setModalState(prev => ({ ...prev, [name]: true }));
  const closeModal = (name) => setModalState(prev => ({ ...prev, [name]: false }));

  // Point Change Handler (+ / - points)
  const handleApplyPointChange = (studentId, points, type, reason) => {
    const updated = students.map(st => {
      if (st.id === studentId) {
        if (type === 'plus') {
          return { ...st, plus_points: (st.plus_points || 0) + points };
        } else {
          return { ...st, minus_points: (st.minus_points || 0) + points };
        }
      }
      return st;
    });

    updateStudentsState(updated);
  };

  // Direct Adjust (+ / - 1 point) when teacher clicked accidentally
  const handleDirectAdjustPoint = (studentId, type, delta) => {
    const updated = students.map(st => {
      if (st.id === studentId) {
        if (type === 'plus') {
          return { ...st, plus_points: Math.max(0, (st.plus_points || 0) + delta) };
        } else {
          return { ...st, minus_points: Math.max(0, (st.minus_points || 0) + delta) };
        }
      }
      return st;
    });
    updateStudentsState(updated);
  };

  // Reset student points to 0
  const handleResetPoints = (studentId) => {
    const updated = students.map(st =>
      st.id === studentId ? { ...st, plus_points: 0, minus_points: 0 } : st
    );
    updateStudentsState(updated);
  };

  // Convert Reward (KTTX or Stars)
  const handleConvertReward = (studentId, targetType, points) => {
    const updated = students.map(st => {
      if (st.id === studentId) {
        const curPlus = st.plus_points || 0;
        const remainingPlus = Math.max(0, curPlus - points);

        if (targetType === 'kttx') {
          const addKttx = Math.floor(points / 10);
          const currentKttx = Number(st.kttx_bonus || 0);
          return {
            ...st,
            plus_points: remainingPlus,
            kttx_bonus: Math.min(2, currentKttx + addKttx)
          };
        } else if (targetType === 'star') {
          const curCoins = Number(st.coins || 0);
          return {
            ...st,
            plus_points: remainingPlus,
            coins: curCoins + points
          };
        }
      }
      return st;
    });
    updateStudentsState(updated);
  };

  // Toggle Gender (Nam <-> Nữ)
  const handleToggleGender = (studentId, specificGender) => {
    const updated = students.map(st => {
      if (st.id === studentId) {
        let newGender;
        if (specificGender) {
          newGender = specificGender === 'female' || specificGender === 'Nữ' ? 'Nữ' : 'Nam';
        } else {
          const isCurFemale = st.gender === 'Nữ' || st.gender === 'female';
          newGender = isCurFemale ? 'Nam' : 'Nữ';
        }
        return { ...st, gender: newGender };
      }
      return st;
    });
    updateStudentsState(updated);
  };

  // Reward All Present Students (Exclude absent students)
  const handleRewardAllPresentStudents = (bonusPoints = 2, reason = 'Khen thưởng cả lớp') => {
    const updated = students.map(st => {
      // Exclude absent students
      if (st.status === 'Absent_Perm' || st.status === 'Absent_NoPerm') {
        return st;
      }
      return {
        ...st,
        plus_points: (st.plus_points || 0) + bonusPoints
      };
    });
    updateStudentsState(updated);
  };

  // Avatar Update Handler
  const handleUpdateAvatar = (studentId, newAvatarUrl) => {
    const updated = students.map(st =>
      st.id === studentId ? { ...st, avatar: newAvatarUrl, avatar_url: newAvatarUrl } : st
    );
    updateStudentsState(updated);
  };

  // Attendance Update Handler
  const handleUpdateAttendance = (studentId, data) => {
    const updated = students.map(st =>
      st.id === studentId ? { ...st, ...data } : st
    );
    updateStudentsState(updated);
  };

  // Drag & Drop / Click-to-Move Seat Swap Handler
  const handleSwapSeats = async (studentA, targetRow, targetCol, studentB) => {
    if (!studentA) return;
    const classKey = currentClass?.id || 'default_class';

    const updated = students.map(st => {
      if (st.id === studentA.id) {
        return { ...st, seat_row: Number(targetRow), seat_col: Number(targetCol) };
      }
      if (studentB && st.id === studentB.id) {
        return {
          ...st,
          seat_row: Number(studentA.seat_row || targetRow),
          seat_col: Number(studentA.seat_col || targetCol)
        };
      }
      return st;
    });

    updateStudentsState(updated);

    // Save to custom_students_${classKey} for cross-tab sync
    try {
      localStorage.setItem(`custom_students_${classKey}`, JSON.stringify(updated));
    } catch (e) {}

    // Async sync to Supabase DB
    try {
      const updates = [];
      if (studentA.id) {
        updates.push(
          supabase.from('students').update({ seat_row: Number(targetRow), seat_col: Number(targetCol) }).eq('id', studentA.id)
        );
      }
      if (studentB && studentB.id) {
        updates.push(
          supabase.from('students').update({
            seat_row: Number(studentA.seat_row || targetRow),
            seat_col: Number(studentA.seat_col || targetCol)
          }).eq('id', studentB.id)
        );
      }
      await Promise.allSettled(updates);
    } catch (err) {
      console.error('Lỗi lưu chỗ ngồi DB:', err);
    }

    onRefreshStudents?.();
  };

  // Tự động xếp các học sinh chưa có chỗ vào các bàn còn trống
  const handleAutoAssignSeats = async (maxRow = 5) => {
    const classKey = currentClass?.id || 'default_class';
    const occupiedSeats = new Set();
    const unseatedList = [];

    students.forEach(st => {
      const r = Number(st.seat_row);
      const c = Number(st.seat_col);
      if (r >= 1 && r <= maxRow && c >= 1 && c <= 8) {
        occupiedSeats.add(`${r}-${c}`);
      } else {
        unseatedList.push(st);
      }
    });

    if (unseatedList.length === 0) return;

    // Find all empty seats
    const emptySeats = [];
    for (let r = 1; r <= maxRow; r++) {
      for (let c = 1; c <= 8; c++) {
        if (!occupiedSeats.has(`${r}-${c}`)) {
          emptySeats.push({ r, c });
        }
      }
    }

    let seatIdx = 0;
    const assignments = new Map();
    unseatedList.forEach(st => {
      if (seatIdx < emptySeats.length) {
        assignments.set(st.id, emptySeats[seatIdx]);
        seatIdx++;
      }
    });

    const updated = students.map(st => {
      if (assignments.has(st.id)) {
        const { r, c } = assignments.get(st.id);
        return { ...st, seat_row: r, seat_col: c };
      }
      return st;
    });

    updateStudentsState(updated);
    try {
      localStorage.setItem(`custom_students_${classKey}`, JSON.stringify(updated));
    } catch (e) {}

    try {
      const updates = [];
      assignments.forEach(({ r, c }, stId) => {
        updates.push(supabase.from('students').update({ seat_row: r, seat_col: c }).eq('id', stId));
      });
      await Promise.allSettled(updates);
    } catch (err) {
      console.error('Lỗi lưu tự động xếp bàn DB:', err);
    }

    onRefreshStudents?.();
  };

  // Xáo trộn ngẫu nhiên chỗ ngồi
  const handleShuffleSeats = async (maxRow = 5) => {
    const classKey = currentClass?.id || 'default_class';
    if (students.length === 0) return;

    // Generate all grid coordinates
    const allSeats = [];
    for (let r = 1; r <= maxRow; r++) {
      for (let c = 1; c <= 8; c++) {
        allSeats.push({ r, c });
      }
    }

    // Shuffle seats
    const shuffledSeats = [...allSeats].sort(() => Math.random() - 0.5);

    const updated = students.map((st, idx) => {
      if (idx < shuffledSeats.length) {
        return { ...st, seat_row: shuffledSeats[idx].r, seat_col: shuffledSeats[idx].c };
      }
      return st;
    });

    updateStudentsState(updated);
    try {
      localStorage.setItem(`custom_students_${classKey}`, JSON.stringify(updated));
    } catch (e) {}

    try {
      const updates = updated.map(st =>
        supabase.from('students').update({ seat_row: st.seat_row, seat_col: st.seat_col }).eq('id', st.id)
      );
      await Promise.allSettled(updates);
    } catch (err) {
      console.error('Lỗi lưu xáo trộn DB:', err);
    }

    onRefreshStudents?.();
  };

  // Add Class Handler
  const handleCreateClass = async (newClassData) => {
    const classId = newClassData.id || `class-${Date.now()}`;
    const cleanClass = {
      ...newClassData,
      id: classId,
      academic_year: '2026 - 2027'
    };

    // 1. Save class to LocalStorage user_created_classes
    try {
      const stored = JSON.parse(localStorage.getItem('user_created_classes') || '[]');
      const updated = [...stored.filter(c => c.id !== cleanClass.id && c.name !== cleanClass.name), cleanClass];
      localStorage.setItem('user_created_classes', JSON.stringify(updated));
      localStorage.setItem('selected_class_id', cleanClass.id);
    } catch (e) {
      console.error(e);
    }

    // 2. Save class to Supabase (if online)
    try {
      await supabase.from('classes').upsert([{
        id: cleanClass.id,
        name: cleanClass.name,
        grade_level: Number(cleanClass.grade_level || 7),
        code: `${cleanClass.name}-${Date.now().toString().slice(-4)}`
      }]);
    } catch (e) {}

    // 3. Save students if entered
    const classStudents = cleanClass.students || [];
    setStudents(classStudents);

    try {
      localStorage.setItem(`custom_students_${cleanClass.id}`, JSON.stringify(classStudents));
      localStorage.setItem(`behavior_students_${cleanClass.id}`, JSON.stringify(classStudents));
    } catch (e) {}

    if (classStudents.length > 0) {
      try {
        const dbStudents = classStudents.map((st, i) => ({
          id: st.id,
          class_id: cleanClass.id,
          full_name: st.full_name,
          gender: st.gender === 'Nữ' ? 'female' : 'male',
          seat_row: st.seat_row || Math.floor(i / 8) + 1,
          seat_col: st.seat_col || (i % 8) + 1,
          team_group: st.team_group || (i % 4) + 1,
          total_stars: st.plus_points || 0,
          avatar_url: st.avatar
        }));
        await supabase.from('students').upsert(dbStudents);
      } catch (e) {}
    }

    if (onSelectClass) onSelectClass(cleanClass);
    if (onRefreshClasses) await onRefreshClasses();
  };

  // Quick Add Students directly to current class
  const handleQuickAddStudents = async (newStudentsList) => {
    if (!currentClass || !newStudentsList || newStudentsList.length === 0) return;
    soundFx.playCorrect();

    const formatted = newStudentsList.map((st, idx) => ({
      ...st,
      class_id: currentClass.id,
      seat_row: Math.floor((students.length + idx) / 8) + 1,
      seat_col: ((students.length + idx) % 8) + 1
    }));

    const combined = [...students, ...formatted];
    updateStudentsState(combined);

    try {
      localStorage.setItem(`custom_students_${currentClass.id}`, JSON.stringify(combined));
      localStorage.setItem(`behavior_students_${currentClass.id}`, JSON.stringify(combined));
    } catch (e) {}

    try {
      const dbStudents = formatted.map(st => ({
        id: st.id,
        class_id: currentClass.id,
        full_name: st.full_name,
        gender: st.gender === 'Nữ' ? 'female' : 'male',
        seat_row: st.seat_row,
        seat_col: st.seat_col,
        team_group: st.team_group || 1,
        total_stars: 0,
        avatar_url: st.avatar
      }));
      await supabase.from('students').upsert(dbStudents);
    } catch (e) {}
  };

  // Winner Reward from Random Call / Tet / Blind Pouch
  const handleConfirmWinner = (studentId, rewardPoints = 3) => {
    if (!calledStudentIds.includes(studentId)) {
      setCalledStudentIds(prev => [...prev, studentId]);
    }
    handleApplyPointChange(studentId, rewardPoints, 'plus', 'Thưởng vòng quay may mắn');
  };

  // Blind Pouch Handler
  const handleOpenPouch = (pouchNum, studentId) => {
    if (!openedPouchNumbers.includes(pouchNum)) {
      setOpenedPouchNumbers(prev => [...prev, pouchNum]);
    }
    if (studentId && !calledStudentIds.includes(studentId)) {
      setCalledStudentIds(prev => [...prev, studentId]);
      handleApplyPointChange(studentId, 5, 'plus', 'Thưởng Túi Mù May Mắn');
    }
  };

  // Reset Called List
  const handleResetCalled = () => {
    soundFx.playClick();
    setCalledStudentIds([]);
    updateStudentsState(students.map((st) => ({ ...st, called_at: null })));
  };

  // Filtered Students List
  const filteredStudents = students.filter(st => {
    const matchName = st.full_name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchName) return false;

    if (filterTeam === 'all') return true;
    if (filterTeam === 'called') return calledStudentIds.includes(st.id);
    if (filterTeam === 'absent') return st.status === 'Absent_Perm' || st.status === 'Absent_NoPerm';
    return String(st.team_group || 1) === filterTeam;
  });

  // Global Class Statistics
  const totalStudents = students.length;
  const presentCount = students.filter(s => s.status === 'Present' || !s.status).length;
  const absentCount = students.filter(s => s.status === 'Absent_Perm' || s.status === 'Absent_NoPerm').length;
  const totalPlusPoints = students.reduce((acc, curr) => acc + (curr.plus_points || 0), 0);
  const totalMinusPoints = students.reduce((acc, curr) => acc + (curr.minus_points || 0), 0);

  return (
    <div className="space-y-5 pb-16 animate-in fade-in">
      
      {/* Claymorphic Top Class Banner */}
      <div className="bg-gradient-to-r from-purple-700 via-indigo-700 to-violet-800 rounded-[2.5rem] p-5 sm:p-7 text-white shadow-xl shadow-purple-900/20 border-4 border-white/20 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-4 z-10">
          <div className="w-14 h-14 rounded-3xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl shadow-inner border border-white/30">
            ⭐
          </div>
          <div>
            <div className="inline-flex items-center space-x-1.5 bg-white/20 backdrop-blur-md px-3 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider mb-1 text-purple-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>SỔ CHỦ NHIỆM 4.0 • QUẢN LÝ NỀ NẾP & THI ĐUA</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              {currentClass ? `NỀ NẾP LỚP ${currentClass.name}` : 'SỔ NỀ NẾP LỚP HỌC 4.0'}
            </h2>
            <p className="text-xs text-purple-200 font-bold mt-0.5">
              Sĩ số: {totalStudents} HS • Hiện diện: {presentCount} • Vắng: {absentCount} • Đã gọi tên: {calledStudentIds.length}/{totalStudents}
            </p>
          </div>
        </div>

        {/* Quick Points Summary Badges */}
        <div className="flex items-center space-x-3 z-10">
          <div className="px-4 py-2 bg-white/15 backdrop-blur-md rounded-2xl border border-white/20 text-center">
            <span className="text-[10px] font-black uppercase text-rose-200 block">Tổng Điểm (+)</span>
            <span className="text-lg font-black text-white">+{totalPlusPoints} ⭐</span>
          </div>

          <div className="px-4 py-2 bg-white/15 backdrop-blur-md rounded-2xl border border-white/20 text-center">
            <span className="text-[10px] font-black uppercase text-purple-200 block">Tổng Điểm (-)</span>
            <span className="text-lg font-black text-white">-{totalMinusPoints}</span>
          </div>
        </div>
      </div>

      {/* 13-Action Top Pill Bar */}
      <TopActionBar
        avatarSize={avatarSize}
        onToggleAvatarSize={() => {
          soundFx.playClick();
          setAvatarSize(prev => (prev === 'normal' ? 'large' : 'normal'));
        }}
        onOpenAddClass={() => openModal('addClass')}
        onOpenAttendance={() => openModal('attendance')}
        onOpenPointModal={() => openModal('points')}
        onOpenRewardAll={() => openModal('rewardAll')}
        onOpenTetHaiHoa={() => openModal('tetHaiHoa')}
        onOpenSingleCall={() => openModal('singleCall')}
        onOpenBlindPouch={() => openModal('blindPouch')}
        onOpenMultiCall={() => openModal('multiCall')}
        onOpenGroupTeams={() => openModal('groupTeams')}
        onOpenBeeRace={() => openModal('beeRace')}
        onOpenMarbleRace={() => openModal('marbleRace')}
        onOpenUfoRace={() => openModal('ufoRace')}
        onOpenBlindfoldDuck={() => openModal('blindfoldDuck')}
        onOpenBoatMan={() => openModal('boatMan')}
        onOpenArmyMarch={() => openModal('armyMarch')}
        onOpenChristmasRace={() => openModal('christmasRace')}
        onOpenMelonGarden={() => openModal('melonGarden')}
        onOpenRubikPicker={() => openModal('rubikPicker')}
        onOpenGameCenter={() => openModal('gameCenter')}
        onOpenTimer={() => openModal('timer')}
        onOpenSeatingChart={() => openModal('seating')}
        onResetCalled={handleResetCalled}
        calledCount={calledStudentIds.length}
        totalStudents={totalStudents}
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm học sinh theo tên..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 custom-scrollbar">
          <button
            onClick={() => setFilterTeam('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filterTeam === 'all'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Tất Cả ({students.length})
          </button>

          {[1, 2, 3, 4].map(t => (
            <button
              key={t}
              onClick={() => setFilterTeam(String(t))}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                filterTeam === String(t)
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tổ {t}
            </button>
          ))}

          <button
            onClick={() => setFilterTeam('called')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filterTeam === 'called'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Đã Gọi ({calledStudentIds.length})
          </button>

          <button
            onClick={() => setFilterTeam('absent')}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filterTeam === 'absent'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Vắng ({absentCount})
          </button>
        </div>

      </div>

      {/* Main Students Grid or Empty States */}
      {!currentClass ? (
        <div className="bg-white rounded-3xl p-10 sm:p-14 text-center border-2 border-dashed border-purple-200 space-y-4 shadow-soft max-w-xl mx-auto my-6">
          <div className="w-16 h-16 bg-purple-100 text-purple-600 rounded-3xl mx-auto flex items-center justify-center text-3xl shadow-inner">
            🏫
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-800">Chưa có lớp học nào trong hệ thống</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Hệ thống đã xóa toàn bộ dữ liệu mẫu. Thầy hãy tạo lớp học đầu tiên (ví dụ: Lớp 7A6, 8A5...) để bắt đầu quản lý nề nếp và học sinh nhé!
            </p>
          </div>
          <button
            onClick={() => openModal('addClass')}
            className="px-6 py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs rounded-2xl shadow-purple-glow inline-flex items-center space-x-2 transition-all transform hover:scale-105"
          >
            <School className="w-4 h-4" />
            <span>+ TẠO LỚP HỌC ĐẦU TIÊN NGAY</span>
          </button>
        </div>
      ) : students.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 sm:p-14 text-center border-2 border-dashed border-purple-200 space-y-4 shadow-soft max-w-xl mx-auto my-6">
          <div className="w-16 h-16 bg-purple-100 text-purple-600 rounded-3xl mx-auto flex items-center justify-center text-3xl shadow-inner">
            👨‍🎓
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-800">Lớp {currentClass.name} chưa có học sinh nào</h3>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              Thầy hãy dán danh sách học sinh từ Excel hoặc Word để thêm vào Lớp {currentClass.name} nhé!
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => openModal('quickAddStudents')}
              className="px-6 py-3.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-xs rounded-2xl shadow-purple-glow inline-flex items-center space-x-2 transition-all transform hover:scale-105"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ DÁN DANH SÁCH HỌC SINH VÀO LỚP</span>
            </button>
          </div>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-slate-200 space-y-3">
          <span className="text-4xl">👨‍🎓</span>
          <h3 className="text-base font-black text-slate-700">Không tìm thấy học sinh phù hợp</h3>
          <p className="text-xs text-slate-400">Hãy thử tìm kiếm từ khóa khác hoặc đặt lại bộ lọc</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
          {filteredStudents.map(student => {
            const isCalled = calledStudentIds.includes(student.id);
            const isAbsent = student.status === 'Absent_Perm' || student.status === 'Absent_NoPerm';

            return (
              <StudentCard
                key={student.id}
                student={student}
                avatarSize={avatarSize}
                isCalled={isCalled}
                isAbsent={isAbsent}
                onOpenPoints={(st) => {
                  setSelectedStudentForPoints(st);
                  openModal('points');
                }}
              />
            );
          })}
        </div>
      )}

      {/* MODALS */}

      {/* 1. Add Class Modal */}
      <AddClassModal4
        isOpen={modalState.addClass}
        onClose={() => closeModal('addClass')}
        onCreateClass={handleCreateClass}
      />

      {/* 2. Attendance Modal */}
      <AttendanceModal4
        isOpen={modalState.attendance}
        onClose={() => closeModal('attendance')}
        students={students}
        currentClass={currentClass}
        onUpdateAttendance={handleUpdateAttendance}
      />

      {/* 3. Point Criteria & Avatar Modal */}
      <PointModal
        isOpen={modalState.points}
        onClose={() => {
          closeModal('points');
          setSelectedStudentForPoints(null);
        }}
        student={selectedStudentForPoints}
        allStudents={students}
        onApplyPointChange={handleApplyPointChange}
        onDirectAdjustPoint={handleDirectAdjustPoint}
        onResetPoints={handleResetPoints}
        onConvertReward={handleConvertReward}
        onToggleGender={handleToggleGender}
        onUpdateAvatar={handleUpdateAvatar}
      />

      {/* 3.5. Reward All Present Students Modal */}
      <RewardAllModal
        isOpen={modalState.rewardAll}
        onClose={() => closeModal('rewardAll')}
        students={students}
        currentClass={currentClass}
        onRewardAllPresent={handleRewardAllPresentStudents}
      />

      {/* 4. Tet Hai Hoa Dan Chu Modal */}
      <TetHaiHoaModal
        isOpen={modalState.tetHaiHoa}
        onClose={() => closeModal('tetHaiHoa')}
        students={students}
        calledStudentIds={calledStudentIds}
        onRewardStudent={handleConfirmWinner}
      />

      {/* 5. Blind Pouch 32 Modal */}
      <BlindPouchModal
        isOpen={modalState.blindPouch}
        onClose={() => closeModal('blindPouch')}
        students={students}
        calledStudentIds={calledStudentIds}
        openedPouchNumbers={openedPouchNumbers}
        onOpenPouch={handleOpenPouch}
        onResetPouches={() => setOpenedPouchNumbers([])}
      />

      {/* 6. Single Call (6s Suspense) Modal */}
      <SuspenseCallModal
        isOpen={modalState.singleCall}
        onClose={() => closeModal('singleCall')}
        mode="single"
        students={students}
        calledStudentIds={calledStudentIds}
        onConfirmWinner={handleConfirmWinner}
      />

      {/* 7. Multi Call (3 Students) Modal */}
      <SuspenseCallModal
        isOpen={modalState.multiCall}
        onClose={() => closeModal('multiCall')}
        mode="multi"
        students={students}
        calledStudentIds={calledStudentIds}
        onConfirmWinner={handleConfirmWinner}
      />

      {/* 8. Bee Race (Duck Race) Modal */}
      <BeeRaceModal
        isOpen={modalState.beeRace}
        onClose={() => closeModal('beeRace')}
        students={students}
        calledStudentIds={calledStudentIds}
        onConfirmCallStudent={(studentId) => {
          if (studentId && !calledStudentIds.includes(studentId)) {
            setCalledStudentIds(prev => [...prev, studentId]);
          }
        }}
      />

      {/* 9. Seating Chart HTML5 Drag & Drop Modal */}
      <SeatingChartModal
        isOpen={modalState.seating}
        onClose={() => closeModal('seating')}
        students={students}
        currentClass={currentClass}
        teacherProfile={teacherProfile}
        onSwapSeats={handleSwapSeats}
        onAutoAssignSeats={handleAutoAssignSeats}
        onShuffleSeats={handleShuffleSeats}
      />

      {/* 10. Discussion Timer Modal */}
      <DiscussionTimerModal
        isOpen={modalState.timer}
        onClose={() => closeModal('timer')}
      />

      {/* 11. Group Teams Modal */}
      <GroupTeamsModal
        isOpen={modalState.groupTeams}
        onClose={() => closeModal('groupTeams')}
        students={students}
      />

      {/* 12. Quick Add Students to Current Class Modal */}
      <QuickAddStudentsModal
        isOpen={modalState.quickAddStudents}
        onClose={() => closeModal('quickAddStudents')}
        currentClass={currentClass}
        onAddStudents={handleQuickAddStudents}
      />

      {/* 13. Marble Race Student Selector Pro 2D Modal */}
      <MarbleRaceModal
        isOpen={modalState.marbleRace}
        onClose={() => closeModal('marbleRace')}
        currentClass={currentClass}
        students={students}
        calledStudentIds={calledStudentIds}
        onConfirmCallStudent={(studentId) => {
          if (studentId && !calledStudentIds.includes(studentId)) {
            setCalledStudentIds(prev => [...prev, studentId]);
          }
        }}
        onUpdateStudentsList={updateStudentsState}
      />

      {/* 14. Đường Đua UFO - Game Gọi Tên Học Sinh Lên Bảng Trả Bài 4.0 🛸 */}
      <UfoRaceModal
        isOpen={modalState.ufoRace}
        onClose={() => closeModal('ufoRace')}
        currentClass={currentClass}
        students={students}
        calledStudentIds={calledStudentIds}
        onConfirmCallStudent={(studentId) => {
          if (studentId && !calledStudentIds.includes(studentId)) {
            setCalledStudentIds(prev => [...prev, studentId]);
          }
        }}
      />

      {/* 15. Bịt Mắt Bắt Vịt - Trò Chơi Dân Gian Gọi Tên 3D 🦆 */}
      <BlindfoldDuckModal
        isOpen={modalState.blindfoldDuck}
        onClose={() => closeModal('blindfoldDuck')}
        currentClass={currentClass}
        students={students}
        onAwardPointsToStudent={(studentId, points, reason) => {
          handleApplyPointChange(studentId, points, 'plus', reason);
        }}
      />

      {/* 16. Người Lái Đò - Trò Chơi Giáo Dục Gọi Tên Học Sinh Ngủ Quên 🚣 */}
      <BoatManModal
        isOpen={modalState.boatMan}
        onClose={() => closeModal('boatMan')}
        currentClass={currentClass}
        students={students}
        calledStudentIds={calledStudentIds}
        onConfirmCallStudent={(studentId) => {
          if (studentId && !calledStudentIds.includes(studentId)) {
            setCalledStudentIds(prev => [...prev, studentId]);
          }
        }}
        onAwardPointsToStudent={(studentId, points, reason) => {
          handleApplyPointChange(studentId, points, 'plus', reason);
        }}
      />

      {/* 17. Bộ Đội Hành Quân V2 Pro - Gọi Tên & Phát Thưởng 🎖️ */}
      <ArmyMarchModal
        isOpen={modalState.armyMarch}
        onClose={() => closeModal('armyMarch')}
        classes={classes.length > 0 ? classes : (currentClass ? [currentClass] : [])}
        currentClass={currentClass}
        currentClassId={currentClass?.id || null}
        students={students}
        calledStudentIds={calledStudentIds}
        onSelectClass={(cid) => {
          const found = classes.find((c) => String(c.id) === String(cid));
          if (found) onSelectClass?.(found);
        }}
        onMarkCalled={(studentId) => {
          if (!studentId) return;
          setCalledStudentIds((prev) =>
            prev.includes(studentId) ? prev : [...prev, studentId]
          );
          const nowIso = new Date().toISOString();
          setStudents((prev) => {
            const updated = prev.map((st) =>
              st.id === studentId ? { ...st, called_at: nowIso } : st
            );
            const classKey = currentClass?.id || 'default_class';
            try {
              localStorage.setItem(`behavior_students_${classKey}`, JSON.stringify(updated));
            } catch (e) {}
            return updated;
          });
        }}
        onAwardStudent={async (studentId, points, mode) => {
          const reason =
            mode === 'first_1'
              ? 'Quán quân về nhất Bộ Đội Hành Quân'
              : 'Thưởng nhiệm vụ Bộ Đội Hành Quân';
          handleApplyPointChange(studentId, points, 'plus', reason);

          // Đồng bộ điểm sao lên Supabase nếu học sinh thuộc DB thật (UUID)
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            String(studentId || '')
          );
          if (isUuid && currentClass?.id) {
            try {
              const target = students.find((st) => st.id === studentId);
              const nextStars = (target?.plus_points || 0) + points;
              await Promise.allSettled([
                supabase
                  .from('students')
                  .update({ total_stars: nextStars })
                  .eq('id', studentId),
                supabase.from('point_history').insert({
                  student_id: studentId,
                  class_id: currentClass.id,
                  points_changed: points,
                  reason,
                  action_type: 'add',
                }),
              ]);
            } catch (err) {
              console.error('Lỗi đồng bộ điểm Bộ Đội Hành Quân:', err);
            }
          }
        }}
        onAwardTeam={async (memberIds, points, teamName) => {
          if (!Array.isArray(memberIds) || memberIds.length === 0) return;
          const idSet = new Set(memberIds);
          const reason = `Thưởng ${teamName} về nhất Bộ Đội Hành Quân`;

          // Cập nhật điểm đồng loạt cho toàn bộ thành viên của Tổ trong Sổ Nề Nếp
          const updated = students.map((st) =>
            idSet.has(st.id)
              ? { ...st, plus_points: (st.plus_points || 0) + points }
              : st
          );
          updateStudentsState(updated);

          // Đồng bộ Supabase cho các thành viên có UUID hợp lệ
          if (currentClass?.id) {
            const uuidRegex =
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            const dbTargets = updated.filter(
              (st) => idSet.has(st.id) && uuidRegex.test(String(st.id || ''))
            );
            if (dbTargets.length > 0) {
              try {
                await Promise.allSettled([
                  ...dbTargets.map((st) =>
                    supabase
                      .from('students')
                      .update({ total_stars: st.plus_points || 0 })
                      .eq('id', st.id)
                  ),
                  supabase.from('point_history').insert(
                    dbTargets.map((st) => ({
                      student_id: st.id,
                      class_id: currentClass.id,
                      points_changed: points,
                      reason,
                      action_type: 'add',
                    }))
                  ),
                ]);
              } catch (err) {
                console.error('Lỗi đồng bộ điểm cả Tổ Bộ Đội Hành Quân:', err);
              }
            }
          }
        }}
      />

      {/* GAME MODULE 02 – CUỘC ĐUA ÔNG GIÀ NOEL (Lazy-loaded) */}
      {modalState.christmasRace && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F35]/95 text-amber-300 font-black text-lg">
              🎅 Đang tải Cuộc Đua Ông Già Noel...
            </div>
          }
        >
          <ChristmasRaceModal
            isOpen={modalState.christmasRace}
            onClose={() => closeModal('christmasRace')}
            classes={classes.length > 0 ? classes : (currentClass ? [currentClass] : [])}
            currentClass={currentClass}
            students={students}
            calledStudentIds={calledStudentIds}
            teacherProfile={teacherProfile}
            onSelectClass={(cid) => {
              const found = classes.find((c) => String(c.id) === String(cid));
              if (found) onSelectClass?.(found);
            }}
            onMarkCalled={(studentId) => {
              if (!studentId) return;
              setCalledStudentIds((prev) =>
                prev.includes(studentId) ? prev : [...prev, studentId]
              );
              const nowIso = new Date().toISOString();
              setStudents((prev) => {
                const updated = prev.map((st) =>
                  st.id === studentId ? { ...st, called_at: nowIso } : st
                );
                const classKey = currentClass?.id || 'default_class';
                try {
                  localStorage.setItem(`behavior_students_${classKey}`, JSON.stringify(updated));
                } catch (e) {}
                return updated;
              });
            }}
            onAwardStudent={async (studentId, points, tag) => {
              const reason =
                tag === 'christmas_race_quiz'
                  ? 'Trả lời đúng Cuộc Đua Ông Già Noel'
                  : String(tag || '').startsWith('christmas_gift:')
                  ? `Hộp quà Giáng sinh: ${String(tag).replace('christmas_gift:', '')}`
                  : 'Thưởng Cuộc Đua Ông Già Noel';
              handleApplyPointChange(studentId, points, 'plus', reason);

              const isUuid =
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                  String(studentId || '')
                );
              if (isUuid && currentClass?.id) {
                try {
                  const target = students.find((st) => st.id === studentId);
                  const nextStars = (target?.plus_points || 0) + points;
                  await Promise.allSettled([
                    supabase
                      .from('students')
                      .update({ total_stars: nextStars })
                      .eq('id', studentId),
                    supabase.from('point_history').insert({
                      student_id: studentId,
                      class_id: currentClass.id,
                      points_changed: points,
                      reason,
                      action_type: 'add',
                    }),
                  ]);
                } catch (err) {
                  console.error('Lỗi đồng bộ điểm Cuộc Đua Ông Già Noel:', err);
                }
              }
            }}
            onAwardTeam={async (memberIds, points, teamName) => {
              if (!Array.isArray(memberIds) || memberIds.length === 0) return;
              const idSet = new Set(memberIds);
              const reason = `Thưởng ${teamName} về nhất Cuộc Đua Ông Già Noel`;
              const updated = students.map((st) =>
                idSet.has(st.id)
                  ? { ...st, plus_points: (st.plus_points || 0) + points }
                  : st
              );
              updateStudentsState(updated);

              if (currentClass?.id) {
                const uuidRegex =
                  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
                const dbTargets = updated.filter(
                  (st) => idSet.has(st.id) && uuidRegex.test(String(st.id || ''))
                );
                if (dbTargets.length > 0) {
                  try {
                    await Promise.allSettled([
                      ...dbTargets.map((st) =>
                        supabase
                          .from('students')
                          .update({ total_stars: st.plus_points || 0 })
                          .eq('id', st.id)
                      ),
                      supabase.from('point_history').insert(
                        dbTargets.map((st) => ({
                          student_id: st.id,
                          class_id: currentClass.id,
                          points_changed: points,
                          reason,
                          action_type: 'add',
                        }))
                      ),
                    ]);
                  } catch (err) {
                    console.error('Lỗi đồng bộ điểm đội Cuộc Đua Ông Già Noel:', err);
                  }
                }
              }
            }}
          />
        </React.Suspense>
      )}

      {/* VƯỜN DƯA TRI THỨC MR HAI (Lazy-loaded, dùng chung 1 module với Thi đua -> Vườn dưa & Game Center) */}
      {modalState.melonGarden && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#f6f4df] text-[#104735] font-black text-lg">
              🍉 Đang mở Vườn dưa tri thức MR HAI...
            </div>
          }
        >
          <MelonGardenModal
            isOpen={modalState.melonGarden}
            onClose={() => closeModal('melonGarden')}
            classes={classes.length > 0 ? classes : (currentClass ? [currentClass] : [])}
            currentClass={currentClass}
            students={students}
            teacherProfile={teacherProfile}
            onSelectClass={(cls) => onSelectClass?.(cls)}
            onPointsChanged={(studentId, deltaPoints, reason) => {
              if (!studentId || !deltaPoints) return;
              if (deltaPoints > 0) {
                handleApplyPointChange(studentId, deltaPoints, 'plus', reason);
              } else {
                handleDirectAdjustPoint(studentId, 'plus', deltaPoints);
              }
            }}
          />
        </React.Suspense>
      )}

      {/* MR HAI – RUBIK GỌI TÊN 3D (Lazy-loaded, chỉ tải Three.js khi mở Rubik) */}
      {modalState.rubikPicker && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070D1D] text-amber-300 font-black text-lg">
              🧊 Đang tải MR HAI – Rubik Gọi Tên 3D...
            </div>
          }
        >
          <RubikPickerModal
            isOpen={modalState.rubikPicker}
            onClose={() => closeModal('rubikPicker')}
            classes={classes.length > 0 ? classes : (currentClass ? [currentClass] : [])}
            currentClass={currentClass}
            students={students}
            teacherProfile={teacherProfile}
            onSelectClass={(cls) => onSelectClass?.(cls)}
            onMarkStudentCalled={(studentId) => {
              if (!studentId) return;
              setCalledStudentIds((prev) =>
                prev.includes(studentId) ? prev : [...prev, studentId]
              );
            }}
            onAwardStudentPoints={async ({ studentId, classId, points, reason }) => {
              handleApplyPointChange(studentId, points, 'plus', reason);
              const isUuid =
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                  String(studentId || '')
                );
              if (isUuid && classId && /^[0-9a-f-]{36}$/i.test(String(classId))) {
                // Chỉ ghi giao dịch vào point_history — trigger server on_point_history_inserted tự cập nhật students.total_stars
                await supabase.from('point_history').insert({
                  student_id: studentId,
                  class_id: classId,
                  points_changed: points,
                  reason,
                  action_type: 'add',
                });
              }
            }}
            onUndoStudentPoints={async ({ studentId, classId, points, reason }) => {
              handleDirectAdjustPoint(studentId, 'plus', -points);
              const isUuid =
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                  String(studentId || '')
                );
              if (isUuid && classId && /^[0-9a-f-]{36}$/i.test(String(classId))) {
                await supabase.from('point_history').insert({
                  student_id: studentId,
                  class_id: classId,
                  points_changed: points,
                  reason,
                  action_type: 'deduct',
                });
              }
            }}
          />
        </React.Suspense>
      )}

      {/* MR HAI – GAME CENTER HUB (Lazy-loaded) */}
      {modalState.gameCenter && (
        <React.Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F35]/95 text-amber-300 font-black text-lg">
              🎮 Đang mở MR HAI – GAME CENTER...
            </div>
          }
        >
          <GameCenterModal
            isOpen={modalState.gameCenter}
            onClose={() => closeModal('gameCenter')}
            classes={classes.length > 0 ? classes : (currentClass ? [currentClass] : [])}
            currentClass={currentClass}
            students={students}
            calledStudentIds={calledStudentIds}
            onSelectClass={(cid) => {
              const found = classes.find((c) => String(c.id) === String(cid));
              if (found) onSelectClass?.(found);
            }}
            onResetCalled={handleResetCalled}
            onLaunchGame={(modalKey) => {
              closeModal('gameCenter');
              if (modalKey) openModal(modalKey);
            }}
          />
        </React.Suspense>
      )}

    </div>
  );
};
