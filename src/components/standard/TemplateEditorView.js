"use client";
import { useState } from 'react';
import EditTemplateModal from '@/components/premium/modals/EditTemplateModal';

export default function TemplateEditorView({
  template,
  project,
  saving = false,
  onSaveTemplate,
  onResetTemplate,
  onBackToChapters,
}) {
  const [editingChapter, setEditingChapter] = useState(null);

  const isSIWES =
    template?.template_type === 'siwes' ||
    template?.name?.toLowerCase().includes('siwes') ||
    template?.name?.toLowerCase().includes('industrial');
  const itemLabel = isSIWES ? 'Part' : 'Chapter';
  const chapters = template?.structure?.chapters || [];

  const handleSaveChapter = async (updatedChapter) => {
    const currentChapters = template?.structure?.chapters || [];
    const newChapters = currentChapters.map((ch, idx) => {
      if (updatedChapter._index !== undefined) {
        return idx === updatedChapter._index
          ? { ...ch, ...updatedChapter, number: idx + 1, chapter: idx + 1 }
          : ch;
      }
      const chId = Number(ch.number || ch.chapter || idx + 1);
      const targetId = Number(updatedChapter.number || updatedChapter.chapter || updatedChapter.id);
      if (chId === targetId) {
        return { ...ch, ...updatedChapter, number: idx + 1, chapter: idx + 1 };
      }
      return ch;
    });

    await onSaveTemplate({
      ...(template?.structure || {}),
      chapters: newChapters,
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 sm:space-y-6 pb-12 px-1 sm:px-0 text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Project Template
            </h1>
            {template?.isCustomized ? (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase tracking-wider">
                Customized
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black uppercase tracking-wider">
                Default Structure
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1 leading-relaxed">
            Define the chapter titles and sections for your report. Changes apply to new generations, previews, and regenerations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
          {template?.isCustomized && onResetTemplate && (
            <button
              type="button"
              onClick={onResetTemplate}
              disabled={saving}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-white border border-slate-300 text-slate-700 hover:border-red-300 hover:text-red-600 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all disabled:opacity-50 text-center"
            >
              Reset Default
            </button>
          )}
          <button
            type="button"
            onClick={onBackToChapters}
            className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-900 text-white hover:bg-black rounded-xl text-[11px] font-black uppercase tracking-wider transition-all shadow-sm text-center"
          >
            Back to {itemLabel}s
          </button>
        </div>
      </div>

      {/* Outline Container */}
      <div className="bg-white rounded-2xl sm:rounded-[28px] border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-8 py-4 sm:py-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
                <polyline points="2 17 12 22 22 17"></polyline>
                <polyline points="2 12 12 17 22 12"></polyline>
              </svg>
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-black text-slate-900 truncate">
                Report Outline
              </h2>
              <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                {template?.name || 'Standard Blueprint'}
              </p>
            </div>
          </div>
          {saving && (
            <span className="text-[11px] font-bold text-indigo-600 uppercase tracking-wider animate-pulse shrink-0">
              Saving...
            </span>
          )}
        </div>

        <div className="p-3.5 sm:p-6 lg:p-8">
          {chapters.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-sm font-semibold">
              No template chapters found for this project.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {chapters.map((ch, chIdx) => {
                const chNum = Number(ch.number || ch.chapter || chIdx + 1);
                const isStudentBaseline =
                  project?.is_custom &&
                  Array.isArray(project?.selected_chapters) &&
                  !project.selected_chapters.includes(chNum);

                return (
                  <div
                    key={chNum || chIdx}
                    className="bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-6 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                  >
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[11px] font-black text-indigo-600 uppercase tracking-wider">
                              {itemLabel} {chNum}
                            </span>
                            {isStudentBaseline && (
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                Student Baseline
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 text-sm sm:text-base font-extrabold text-slate-900 leading-snug break-words">
                            {ch.title || `${itemLabel} ${chNum}`}
                          </h3>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setEditingChapter({
                              ...ch,
                              _index: chIdx,
                              number: chNum,
                              chapter: chNum,
                            })
                          }
                          disabled={saving}
                          className="w-full sm:w-auto shrink-0 bg-white border border-slate-300 hover:border-slate-900 text-slate-900 rounded-xl px-3.5 py-2 text-xs font-bold transition-all shadow-sm disabled:opacity-50 text-center"
                        >
                          Edit Structure
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5 sm:gap-2">
                        {ch.sections?.length > 0 ? (
                          ch.sections.map((sec, idx) => (
                            <span
                              key={idx}
                              className="bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 break-words max-w-full"
                            >
                              {sec}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs italic text-slate-500">
                            No specific sections defined — AI will structure this {itemLabel.toLowerCase()} automatically.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Advisory Tip */}
      <div className="p-4 sm:p-5 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-start gap-3">
        <span className="text-lg shrink-0">💡</span>
        <p className="text-xs text-amber-900 font-medium leading-relaxed">
          <strong>Tip:</strong> After editing a chapter&apos;s structure or sections, open that chapter and click <strong>Generate</strong> (or <strong>Regenerate</strong> if already drafted) so the AI writes using your updated sections.
        </p>
      </div>

      {editingChapter && (
        <EditTemplateModal
          isOpen={!!editingChapter}
          onClose={() => setEditingChapter(null)}
          chapter={editingChapter}
          onSave={handleSaveChapter}
        />
      )}
    </div>
  );
}
