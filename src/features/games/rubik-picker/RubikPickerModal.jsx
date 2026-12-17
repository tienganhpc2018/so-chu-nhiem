import React from 'react';
import RubikPickerView from './RubikPickerView';

/**
 * Modal toàn màn hình bọc MR HAI – RUBIK GỌI TÊN 3D (Lazy-loaded từ Sổ Nề Nếp & Game Center).
 */
export default function RubikPickerModal({
  isOpen,
  onClose,
  classes = [],
  currentClass = null,
  students = [],
  attendanceMap = {},
  teacherProfile = null,
  onSelectClass,
  onMarkStudentCalled,
  onAwardStudentPoints,
  onUndoStudentPoints,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-0 sm:p-3">
      <div className="w-full h-full sm:rounded-3xl overflow-hidden border-0 sm:border border-white/15 shadow-2xl">
        <RubikPickerView
          classes={classes}
          currentClass={currentClass}
          students={students}
          attendanceMap={attendanceMap}
          teacherProfile={teacherProfile}
          isModal={true}
          onSelectClass={onSelectClass}
          onMarkStudentCalled={onMarkStudentCalled}
          onAwardStudentPoints={onAwardStudentPoints}
          onUndoStudentPoints={onUndoStudentPoints}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
