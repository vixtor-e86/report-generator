'use client';

import { useState, useEffect } from 'react';

const Icons = {
  X: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  )
};

export default function EditTemplateModal({ chapter, isOpen, onClose, onSave }) {
  const [editedTitle, setEditedTitle] = useState('');
  const [editedSections, setEditedSections] = useState([]);

  useEffect(() => {
    if (chapter) {
      setEditedTitle(chapter.title || '');
      setEditedSections([...(chapter.sections || [])]);
    }
  }, [chapter, isOpen]);

  const handleAddSection = () => {
    setEditedSections((prev) => [...prev, '']);
  };

  const handleRemoveSection = (index) => {
    setEditedSections((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSectionChange = (index, value) => {
    setEditedSections((prev) => {
      const updated = [...prev];
      updated[index] = value;
      return updated;
    });
  };

  const handleSave = () => {
    onSave({
      ...chapter,
      title: editedTitle,
      sections: editedSections
    });
    onClose();
  };

  if (!isOpen || !chapter) return null;

  const chapterNum =
    chapter.number || chapter.chapter || (chapter._index !== undefined ? chapter._index + 1 : chapter.id || 1);

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ color: '#0f172a' }}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal Sheet (bottom-sheet style on narrow mobile, centered dialog on sm+) */}
      <div
        className="relative z-10 w-full sm:max-w-2xl bg-white text-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[92dvh] sm:max-h-[88vh] overflow-hidden"
        style={{ backgroundColor: '#ffffff', color: '#0f172a' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5 border-b border-slate-200 bg-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0 leading-tight">
              Edit Chapter {chapterNum}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-0">
              Modify the chapter title and section outline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 -mr-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors shrink-0"
          >
            <Icons.X />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 space-y-5 bg-white">
          {/* Chapter Title */}
          <div>
            <label
              htmlFor="edit-template-chapter-title"
              className="block text-xs sm:text-sm font-bold text-slate-900 mb-2"
            >
              Chapter Title
            </label>
            <input
              id="edit-template-chapter-title"
              type="text"
              value={editedTitle}
              onChange={(e) => setEditedTitle(e.target.value)}
              placeholder={`Enter Chapter ${chapterNum} title`}
              className="w-full px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm sm:text-base font-semibold text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all box-border"
              style={{ color: '#0f172a', backgroundColor: '#f8fafc' }}
            />
          </div>

          {/* Sections */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-900">
                Sections ({editedSections.length})
              </label>
              <span className="text-[11px] font-medium text-slate-500">
                Tap − to remove a section
              </span>
            </div>

            <div className="space-y-2.5">
              {editedSections.map((section, idx) => (
                <div key={idx} className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-slate-500 min-w-[30px] sm:min-w-[36px] text-right shrink-0 select-none">
                    {chapterNum}.{idx + 1}
                  </span>
                  <input
                    type="text"
                    value={section}
                    onChange={(e) => handleSectionChange(idx, e.target.value)}
                    placeholder="Section title"
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 transition-all"
                    style={{ color: '#0f172a', backgroundColor: '#f8fafc' }}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(idx)}
                    aria-label={`Remove section ${chapterNum}.${idx + 1}`}
                    className="w-10 h-10 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-300 text-red-600 flex items-center justify-center text-lg font-bold shrink-0 transition-colors active:scale-95"
                  >
                    −
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddSection}
              className="mt-3 w-full py-2.5 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-indigo-600 text-sm font-bold transition-colors"
            >
              + Add Section
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-200 bg-slate-50 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 text-sm font-bold transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-sm font-bold shadow-sm transition-colors"
          >
            Update Chapter
          </button>
        </div>
      </div>
    </div>
  );
}
