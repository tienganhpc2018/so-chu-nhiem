import React, { useEffect } from 'react';
import MelonGardenView from './components/MelonGardenView';

/**
 * Modal toàn màn hình bọc cùng module MelonGardenView
 * Dùng chung khi mở từ Sổ Nề Nếp 4.0 hoặc MR HAI – GAME CENTER
 */
export default function MelonGardenModal({
  isOpen,
  onClose,
  classes = [],
  currentClass = null,
  students = [],
  teacherProfile = null,
  onSelectClass,
  onPointsChanged,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f4df] overflow-y-auto">
      <MelonGardenView
        classes={classes}
        currentClass={currentClass}
        students={students}
        teacherProfile={teacherProfile}
        isModal={true}
        onSelectClass={onSelectClass}
        onClose={onClose}
        onPointsChanged={onPointsChanged}
      />
    </div>
  );
}
