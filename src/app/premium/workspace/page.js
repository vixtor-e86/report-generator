// src/app/premium/workspace/page.js
'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { useFileUpload } from '@/hooks/useFileUpload';

import Sidebar from '@/components/premium/workspace/Sidebar';
import TopToolbar from '@/components/premium/workspace/TopToolbar';
import RightSidebar from '@/components/premium/workspace/RightSidebar';
import ContentArea from '@/components/premium/workspace/ContentArea';

import FilePreviewModal from '@/components/premium/modals/FilePreviewModal';
import GenerationModal from '@/components/premium/modals/GenerationModal';
import ResearchSearchModal from '@/components/premium/modals/ResearchSearchModal';
import VisualToolsModal from '@/components/premium/modals/VisualToolsModal';
import ModifyModal from '@/components/premium/modals/ModifyModal';
import LoadingModal from '@/components/premium/modals/LoadingModal';
import PresentationModal from '@/components/premium/modals/PresentationModal';
import HumanizerModal from '@/components/premium/modals/HumanizerModal';
import PlagiarismModal from '@/components/premium/modals/PlagiarismModal';
import ExportModal from '@/components/premium/modals/ExportModal';
import CustomModal from '@/components/premium/modals/CustomModal';
import StructureConfirmationModal from '@/components/premium/modals/StructureConfirmationModal';
import TourGuide from '@/components/premium/workspace/TourGuide';
import CustomProjectSetupModal from '@/components/workspace/CustomProjectSetupModal';

import '@/styles/workspace.css';

function WorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get('id');

  const [activeView, setActiveView] = useState('dashboard');
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(false);
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(false);
  const [showCustomSetupModal, setShowCustomSetupModal] = useState(false);
  
  // Data State
  const [projectData, setProjectData] = useState({
    id: projectId,
    title: 'Loading Project...',
    isPremium: true,
    template: { structure: { chapters: [] } }
  });

  const [humanizerLimit, setHumanizerLimit] = useState(0); // NEW: Derived from .env
  const [chapters, setChapters] = useState([]);
  const [images, setImages] = useState([]);
  const [files, setFiles] = useState([]);
  const [projectDocs, setProjectDocs] = useState([]);
  const [researchPapers, setResearchPapers] = useState([]);
  const [projectStorageUsed, setProjectStorageUsed] = useState(0);
  const [userProfile, setUserProfile] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);

  // Modal States
  const [isGenerationModalOpen, setIsGenerationModalOpen] = useState(false);
  const [isModifyModalOpen, setIsModifyModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isVisualToolsModalOpen, setIsVisualToolsModalOpen] = useState(false);
  const [isPresentationModalOpen, setIsPresentationModalOpen] = useState(false);
  const [isHumanizerModalOpen, setIsHumanizerModalOpen] = useState(false);
  const [isPlagiarismModalOpen, setIsPlagiarismModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isStructureModalOpen, setIsStructureModalOpen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [exportType, setExportType] = useState('pdf');
  const [isGlobalLoading, setIsGlobalLoading] = useState(false);
  const [pendingGenData, setPendingGenData] = useState(null);

  const [notification, setNotification] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'info',
    onConfirm: null
  });

  const handleOpenGeneration = () => {
    if (projectData?.is_custom) {
      const selectedChs = projectData.selected_chapters || [1, 2, 3, 4, 5];
      const unselected = [1, 2, 3, 4, 5].filter(c => !selectedChs.includes(c));
      const uploaded = projectData.uploaded_chapters || {};
      const missingChs = unselected.filter(c => {
        const chInState = chapters.find(ch => (ch.number || ch.chapter) === c);
        const textFromUpload = typeof uploaded[`chapter_${c}`] === 'string'
          ? uploaded[`chapter_${c}`]
          : uploaded[`chapter_${c}`]?.content || '';
        const textFromChapter = chInState?.content || '';
        const combined = (textFromUpload || textFromChapter).trim();
        return !combined || combined.split(/\s+/).length < 20;
      });

      if (missingChs.length > 0) {
        showNotification(
          'Baseline Chapter Content Required',
          `Please paste your content for ${missingChs.map(c => `Chapter ${c}`).join(', ')} before generating new chapters.`,
          'warning'
        );
        setShowCustomSetupModal(true);
        return;
      }
    }
    setIsGenerationModalOpen(true);
  };

  const handleFinalGenerate = async () => {
    if (!activeChapter || !pendingGenData) return;

    if (projectData?.is_custom) {
      const selectedChs = projectData.selected_chapters || [1, 2, 3, 4, 5];
      const unselected = [1, 2, 3, 4, 5].filter(c => !selectedChs.includes(c));
      const uploaded = projectData.uploaded_chapters || {};
      const missingChs = unselected.filter(c => {
        const chInState = chapters.find(ch => (ch.number || ch.chapter) === c);
        const textFromUpload = typeof uploaded[`chapter_${c}`] === 'string'
          ? uploaded[`chapter_${c}`]
          : uploaded[`chapter_${c}`]?.content || '';
        const textFromChapter = chInState?.content || '';
        const combined = (textFromUpload || textFromChapter).trim();
        return !combined || combined.split(/\s+/).length < 20;
      });

      if (missingChs.length > 0) {
        showNotification(
          'Baseline Chapter Content Required',
          `Please paste your content for ${missingChs.map(c => `Chapter ${c}`).join(', ')} before generating new chapters.`,
          'warning'
        );
        setShowCustomSetupModal(true);
        return;
      }
    }

    setIsStructureModalOpen(false);
    setIsGenerationModalOpen(false);
    
    try {
      const hasAnalysisFiles = pendingGenData?.selectedContextFiles?.length > 0;
      setGlobalLoadingText(
        hasAnalysisFiles
          ? `System Architect is analyzing ${pendingGenData.selectedContextFiles.length} image(s)/file(s) & designing Chapter ${activeChapter.number || activeChapter.id}...`
          : `System Architect is designing Chapter ${activeChapter.number || activeChapter.id}...`
      );
      setIsGlobalLoading(true);

      const response = await fetch('/api/premium/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId, 
          userId: currentUser?.id, 
          chapterNumber: activeChapter.number || activeChapter.id, 
          chapterTitle: activeChapter?.title,
          ...pendingGenData,
          referenceStyle: stickyGenSettings.referenceStyle,
          maxReferences: stickyGenSettings.maxReferences,
        })
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Generation failed');
      }
      
      loadWorkspaceData();
      setWorkspaceMode('preview'); // ✅ Auto-switch to preview mode
      showNotification('Success', `Chapter ${activeChapter.number || activeChapter.id} generated successfully!`, 'success');
    } catch (error) { 
      showNotification('Generation Error', error.message, 'error');
    } finally { 
      setIsGlobalLoading(false); 
      setPendingGenData(null);
    }
  };

  const showNotification = (title, message, type = 'info', onConfirm = null) => {
    setNotification({ isOpen: true, title, message, type, onConfirm });
  };

  const handleExportClick = (type) => {
    setExportType(type);
    setIsExportModalOpen(true);
  };
  const [globalLoadingText, setGlobalLoadingText] = useState('Processing...');
  const [workspaceMode, setWorkspaceMode] = useState('editor');
  const [previewFile, setPreviewFile] = useState(null);

  const handleFileClick = (file) => {
    if (!file) return;
    const isDoc = file.file_type?.includes('word') || file.file_type?.includes('document') || file.file_type?.includes('sheet') || file.file_type?.includes('excel');
    if (isDoc) {
      window.open(`https://docs.google.com/viewer?url=${encodeURIComponent(file.file_url)}`, '_blank');
    } else {
      window.open(file.file_url, '_blank');
    }
  };

  const [stickyGenSettings, setStickyGenSettings] = useState({
    projectTitle: '', projectDescription: '', componentsUsed: '', researchBooks: '', userPrompt: '',
    selectedImages: [], selectedPapers: [], selectedContextFiles: [], referenceStyle: 'APA', maxReferences: 10, skipReferences: false, targetWordCount: 2000 
  });

  const { uploadFile, uploading, deleteFile, deleting } = useFileUpload(projectId);

  const loadWorkspaceData = async () => {
    if (!projectId) return;
    
    // Fetch App Config (Limit from .env)
    try {
      const configRes = await fetch('/api/premium/config');
      const config = await configRes.json();
      if (config.humanizerLimit) setHumanizerLimit(config.humanizerLimit);
    } catch (err) { console.error('Config fetch failed'); }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/');
      return;
    }
    setCurrentUser(user);

    try {
      const { data: project, error: pError } = await supabase
        .from('premium_projects')
        .select('*, custom_templates(*)')
        .eq('id', projectId)
        .single();
      
      if (pError || !project) {
        console.error('Project load error:', pError);
        showNotification('Workspace Error', 'Failed to load project data. Returning to dashboard.', 'error');
        setTimeout(() => router.push('/dashboard'), 2000);
        return;
      }

      // Compute accurate limits for custom vs standard premium
      let calculatedHumanizerLimit = 10000;
      let calculatedPlagiarismLimit = 10000;
      
      if (project.is_custom) {
        const customCount = (project.selected_chapters || [4, 5]).length;
        calculatedHumanizerLimit = customCount * 2500;
        calculatedPlagiarismLimit = customCount * 2500;
      } else {
        calculatedHumanizerLimit = project.humanizer_words_limit || 10000;
        calculatedPlagiarismLimit = project.plagiarism_words_limit || 10000;
      }

      setHumanizerLimit(calculatedHumanizerLimit);

      const resolvedProject = {
        ...project,
        template: project.custom_templates,
        humanizer_words_limit: calculatedHumanizerLimit,
        plagiarism_words_limit: calculatedPlagiarismLimit
      };
      setProjectData(resolvedProject);

      // Silently sync database if custom project was saved with outdated/default 10,000 limit
      if (project.is_custom && (project.humanizer_words_limit !== calculatedHumanizerLimit || project.plagiarism_words_limit !== calculatedPlagiarismLimit)) {
        supabase.from('premium_projects').update({
          humanizer_words_limit: calculatedHumanizerLimit,
          plagiarism_words_limit: calculatedPlagiarismLimit
        }).eq('id', project.id).then();
      }
      
      const { data: profile } = await supabase.from('user_profiles').select('*').eq('id', user.id).single();
      if (profile) setUserProfile(profile);
      setProjectStorageUsed(project.storage_used || 0);

      const { data: chapterContent } = await supabase.from('premium_chapters').select('*').eq('project_id', projectId);

      const defaultChapters = [
        { number: 1, title: 'Introduction & Background' },
        { number: 2, title: 'Literature Review' },
        { number: 3, title: 'Research Methodology' },
        { number: 4, title: 'Implementation & Results' },
        { number: 5, title: 'Conclusion & Recommendations' }
      ];

      const templateChapters = project.custom_templates?.structure?.chapters;
      const rawChapters = (Array.isArray(templateChapters) && templateChapters.length > 0)
        ? templateChapters
        : defaultChapters;
      const rawNums = rawChapters.map(ch => Number(ch.number || ch.chapter) || 0);
      const hasDuplicates = rawNums.length > 1 && (new Set(rawNums.filter(Boolean)).size !== rawNums.length || rawNums.some(n => !n));

      const mappedChapters = rawChapters.map((ch, idx) => {
        const chNum = hasDuplicates ? (idx + 1) : Number(ch.number || ch.chapter || (idx + 1));
        const existing = chapterContent?.find(cc => Number(cc.chapter_number) === chNum);
        const uploadedText = typeof project.uploaded_chapters?.[`chapter_${chNum}`] === 'string'
          ? project.uploaded_chapters[`chapter_${chNum}`]
          : project.uploaded_chapters?.[`chapter_${chNum}`]?.content || '';
        return { 
          id: existing?.id || chNum, 
          number: chNum, 
          title: (existing?.title && existing.title !== ch.title && hasDuplicates) ? existing.title : (ch.title || `Chapter ${chNum}`), 
          content: existing?.content || uploadedText || '' 
        };
      });

      // Ensure any DB chapters in premium_chapters that weren't in rawChapters are still accessible
      if (Array.isArray(chapterContent)) {
        for (const cc of chapterContent) {
          const ccNum = Number(cc.chapter_number);
          if (ccNum && !mappedChapters.some(mc => Number(mc.number) === ccNum)) {
            mappedChapters.push({
              id: cc.id || ccNum,
              number: ccNum,
              title: cc.title || `Chapter ${ccNum}`,
              content: cc.content || ''
            });
          }
        }
        mappedChapters.sort((a, b) => Number(a.number) - Number(b.number));
      }

      setChapters(mappedChapters);
    } catch (err) {
      console.error('Fatal workspace load error:', err);
      showNotification('Workspace Error', 'A fatal error occurred. Returning to dashboard.', 'error');
      setTimeout(() => router.push('/dashboard'), 2000);
      return;
    }

    const { data: assets } = await supabase.from('premium_assets').select('*').eq('user_id', user.id).eq('project_id', projectId).order('created_at', { ascending: false });

    if (assets) {
      const process = (items) => items.map(a => ({ ...a, src: a.file_url, name: a.original_name }));
      // Left Sidebar: strictly content images with captions/placeholders (not right-sidebar AI analysis images)
      setImages(process(assets.filter(a => a.file_type?.startsWith('image/') && a.purpose !== 'sidebar' && a.purpose !== 'ai_analysis')));
      setProjectDocs(process(assets.filter(a => a.purpose === 'project_component')));
      // Right Sidebar: all files & images uploaded for AI Analysis
      setFiles(process(assets.filter(a => a.purpose === 'sidebar' || a.purpose === 'ai_analysis' || (!a.file_type?.startsWith('image/') && a.purpose !== 'project_component'))));
    }

    const { data: papers } = await supabase.from('premium_research_papers').select('*').eq('project_id', projectId).order('created_at', { ascending: false });
    if (papers) setResearchPapers(papers);
  };

  useEffect(() => {
    loadWorkspaceData();
    if (window.innerWidth >= 1024) setIsRightSidebarOpen(true);

    const channel = supabase.channel(`premium-updates-${projectId}`).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'premium_projects', filter: `id=eq.${projectId}` }, (p) => {
      setProjectData(prev => ({ ...prev, ...p.new }));
      setProjectStorageUsed(p.new.storage_used || 0);
    }).subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [projectId]);

  // Handle humanizer top-up payment verification callback
  useEffect(() => {
    const verifiedRefill = searchParams.get('verified_refill');
    if (verifiedRefill && projectId) {
      async function verifyRefill() {
        try {
          setIsGlobalLoading(true);
          setGlobalLoadingText('Verifying top-up payment...');
          const res = await fetch(`/api/squad/verify?transaction_ref=${verifiedRefill}`);
          const data = await res.json();
          if (res.ok && data.verified) {
            showNotification('Success', 'Humanizer top-up payment confirmed! Your usage balance has been refilled.', 'success');
            loadWorkspaceData();
          } else {
            showNotification('Payment Error', data.error || 'Failed to verify top-up payment.', 'error');
          }
        } catch (err) {
          console.error('Refill check error:', err);
          showNotification('Payment Error', 'Top-up verification failed.', 'error');
        } finally {
          setIsGlobalLoading(false);
          router.replace(`/premium/workspace?id=${projectId}`);
        }
      }
      verifyRefill();
    }
  }, [searchParams, projectId, router]);

  // Handle AI token top-up payment verification callback
  useEffect(() => {
    const verifiedTokenRefill = searchParams.get('verified_token_refill');
    if (verifiedTokenRefill && projectId) {
      async function verifyTokenRefill() {
        try {
          setIsGlobalLoading(true);
          setGlobalLoadingText('Verifying token top-up payment...');
          const res = await fetch(`/api/squad/verify?transaction_ref=${verifiedTokenRefill}`);
          const data = await res.json();
          if (res.ok && data.verified) {
            showNotification('Success', 'AI Token top-up confirmed! Your tokens have been refilled.', 'success');
            loadWorkspaceData();
          } else {
            showNotification('Payment Error', data.error || 'Failed to verify token top-up payment.', 'error');
          }
        } catch (err) {
          console.error('Token refill check error:', err);
          showNotification('Payment Error', 'Token top-up verification failed.', 'error');
        } finally {
          setIsGlobalLoading(false);
          router.replace(`/premium/workspace?id=${projectId}`);
        }
      }
      verifyTokenRefill();
    }
  }, [searchParams, projectId, router]);

  // Land on Preview Mode when switching chapters
  useEffect(() => {
    if (activeView.startsWith('chapter-')) {
      setWorkspaceMode('preview');
    }
  }, [activeView]);

  const activeChapter = activeView.startsWith('chapter-') 
    ? chapters.find(ch => `chapter-${ch.id}` === activeView || `chapter-${ch.number}` === activeView)
    : null;

  const handleUpload = async (file, purpose, folder, caption) => {
    const asset = await uploadFile(file, purpose, folder, caption);
    if (asset) {
      await loadWorkspaceData();
    } else {
      showNotification('Upload Failed', 'Could not upload your file. Please check your connection and try again.', 'error');
    }
  };

  const handleDelete = async (file) => {
    showNotification('Confirm Deletion', `Delete "${file.original_name || file.name}"?`, 'confirm', async () => {
      if (await deleteFile(file.file_key, file.id)) loadWorkspaceData();
    });
  };

  return (
    <div className="workspace">
      <Sidebar
        projectData={projectData} chapters={chapters} images={images} projectDocs={projectDocs} userProfile={userProfile}
        activeView={activeView} onViewChange={setActiveView} onUpload={handleUpload} uploading={uploading}
        onDelete={handleDelete} deleting={deleting} onFileClick={handleFileClick} 
        onError={(m) => showNotification('Upload Error', m, 'error')}
        storageUsed={projectStorageUsed} isOpen={isLeftSidebarOpen} onClose={() => setIsLeftSidebarOpen(false)}
        humanizerLimit={humanizerLimit} currentUser={currentUser}
      />

      <div className="main-workspace">
        <TopToolbar
          onToggleRightSidebar={() => setIsRightSidebarOpen(!isRightSidebarOpen)} 
          isRightSidebarOpen={isRightSidebarOpen}
          onToggleLeftSidebar={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)} 
          onGenerate={handleOpenGeneration}
          onModify={() => setIsModifyModalOpen(true)}
          onPrint={() => { setWorkspaceMode('preview'); setTimeout(() => window.print(), 500); }} 
          activeChapter={activeChapter}
          onExportClick={handleExportClick}
          projectData={projectData}
        />

        <div className="workspace-content">
          <ContentArea
            activeView={activeView} projectData={projectData} chapters={chapters} images={images} workspaceMode={workspaceMode} setWorkspaceMode={setWorkspaceMode}
            userProfile={userProfile} onUpdateChapter={(id, content) => setChapters(chapters.map(ch => ch.id === id ? { ...ch, content } : ch))}
            onUpdateTemplate={async (ns) => {
              const { error } = await supabase.from('custom_templates').update({ structure: ns }).eq('id', projectData.template?.id);
              if (!error) loadWorkspaceData();
            }}
            onVisualToolsClick={() => setIsVisualToolsModalOpen(true)} showNotification={showNotification}
          />

          <AnimatePresence>
            {isRightSidebarOpen && (
              <RightSidebar 
                onClose={() => setIsRightSidebarOpen(false)} files={files} onUpload={(f) => handleUpload(f, 'sidebar')}
                uploading={uploading} onDelete={handleDelete} deleting={deleting} onFileClick={handleFileClick}
                onError={(m) => showNotification('Upload Error', m, 'error')}
                onSearchClick={() => setIsSearchModalOpen(true)} onVisualToolsClick={() => setIsVisualToolsModalOpen(true)}
                onPresentationClick={() => setIsPresentationModalOpen(true)} onHumanizerClick={() => setIsHumanizerModalOpen(true)}
                onPlagiarismClick={() => setIsPlagiarismModalOpen(true)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      <FilePreviewModal isOpen={!!previewFile} onClose={() => setPreviewFile(null)} file={previewFile} />
      <ResearchSearchModal isOpen={isSearchModalOpen} onClose={() => setIsSearchModalOpen(false)} projectId={projectId} onPaperSaved={loadWorkspaceData} showNotification={showNotification} />
      <VisualToolsModal isOpen={isVisualToolsModalOpen} onClose={() => setIsVisualToolsModalOpen(false)} projectId={projectId} userId={currentUser?.id} onImageSaved={loadWorkspaceData} showNotification={showNotification} />
      <PresentationModal 
        isOpen={isPresentationModalOpen} 
        onClose={() => setIsPresentationModalOpen(false)} 
        chapters={chapters} 
        projectId={projectId} 
        userId={currentUser?.id} 
        setIsGlobalLoading={setIsGlobalLoading} 
        setGlobalLoadingText={setGlobalLoadingText} 
        showNotification={showNotification}
        images={images}
      />
      
      <HumanizerModal 
        isOpen={isHumanizerModalOpen} 
        onClose={() => setIsHumanizerModalOpen(false)} 
        chapters={chapters} projectId={projectId} userId={currentUser?.id} projectData={projectData}
        setIsGlobalLoading={setIsGlobalLoading} setGlobalLoadingText={setGlobalLoadingText} 
        onSaved={loadWorkspaceData} showNotification={showNotification}
        humanizerLimit={humanizerLimit}
        onUpdateProjectData={(updates) => setProjectData(prev => ({ ...prev, ...updates }))}
      />

      <PlagiarismModal
        isOpen={isPlagiarismModalOpen}
        onClose={() => setIsPlagiarismModalOpen(false)}
        chapters={chapters}
        projectData={projectData}
        showNotification={showNotification}
        onUpdateProjectData={(updates) => setProjectData(prev => ({ ...prev, ...updates }))}
      />

      <ExportModal
        isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} type={exportType} projectDocs={projectDocs}
        chapters={chapters} projectId={projectId} userId={currentUser?.id} setIsGlobalLoading={setIsGlobalLoading} 
        setGlobalLoadingText={setGlobalLoadingText} onSaved={loadWorkspaceData} showNotification={showNotification}
        projectData={projectData} referenceStyle={stickyGenSettings.referenceStyle}
      />
      <ModifyModal isOpen={isModifyModalOpen} onClose={() => setIsModifyModalOpen(false)} activeChapter={activeChapter} projectId={projectId} userId={currentUser?.id} dataFiles={files} onGenerateSuccess={loadWorkspaceData} setIsGlobalLoading={setIsGlobalLoading} setGlobalLoadingText={setGlobalLoadingText} showNotification={showNotification} />
      <GenerationModal 
        isOpen={isGenerationModalOpen} onClose={() => setIsGenerationModalOpen(false)} 
        uploadedImages={images} researchPapers={researchPapers} dataFiles={files} 
        activeChapter={activeChapter} projectId={projectId} userId={currentUser?.id} 
        projectData={projectData} onGenerateSuccess={loadWorkspaceData} setIsGlobalLoading={setIsGlobalLoading} 
        setGlobalLoadingText={setGlobalLoadingText} formData={stickyGenSettings} setFormData={setStickyGenSettings} showNotification={showNotification}
        hasStartedGeneration={chapters.some(ch => ch.content && ch.content.trim().length > 0)}
        onGenerateClick={(data) => {
          setPendingGenData(data);
          setIsStructureModalOpen(true);
        }}
      />
      <StructureConfirmationModal 
        isOpen={isStructureModalOpen} 
        onClose={() => setIsStructureModalOpen(false)} 
        projectData={projectData} 
        activeChapter={activeChapter} 
        onConfirm={handleFinalGenerate} 
        onEditTemplate={() => {
          setIsStructureModalOpen(false);
          setIsGenerationModalOpen(false);
          setActiveView('edit-template');
        }}
      />
      <LoadingModal isOpen={isGlobalLoading} loadingText={globalLoadingText} />
      <CustomModal 
        isOpen={notification.isOpen} onClose={() => setNotification(prev => ({ ...prev, isOpen: false }))}
        title={notification.title} message={notification.message} type={notification.type} onConfirm={notification.onConfirm}
      />
      {projectData?.is_custom && (
        <CustomProjectSetupModal
          isOpen={showCustomSetupModal}
          projectId={projectId}
          workspaceType="premium"
          selectedChapters={projectData.selected_chapters || [1, 2, 3, 4, 5]}
          initialUploadedChapters={projectData.uploaded_chapters || {}}
          initialReferences={projectData.existing_references || ''}
          onSaveComplete={async () => {
            setShowCustomSetupModal(false);
            await loadWorkspaceData();
            showNotification('Context Saved', 'Your existing chapters and references were saved successfully!', 'success');
          }}
        />
      )}

      <TourGuide projectId={projectId} />

      {/* Floating Tutorial Re-watch Button */}
      <button 
        onClick={() => setShowTutorial(true)}
        className="fixed bottom-8 right-8 w-12 h-12 bg-red-600 text-white rounded-full shadow-2xl flex items-center justify-center hover:bg-red-700 transition-all hover:scale-110 active:scale-95 z-[40] border-2 border-white"
        title="Watch Technical Walkthrough"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/></svg>
      </button>

      {/* Tutorial Modal */}
      {showTutorial && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-[32px] shadow-2xl max-w-md w-full p-8 text-center animate-in zoom-in-95 duration-300 relative border border-slate-100">
            <button onClick={() => setShowTutorial(false)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 transition-colors">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>

            <div className="w-16 h-16 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M10 15l5.197-3L10 9v6z"/><path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"/></svg>
            </div>
            
            <h3 className="text-2xl font-black text-slate-900 mb-2 tracking-tight">Technical Walkthrough</h3>
            <p className="text-slate-600 mb-8 leading-relaxed font-medium">
              Ready to generate an elite project? Watch this quick guide to see how to use the System Architect effectively.
            </p>

            <a 
              href="https://youtube.com/watch?v=KIfsDZbiMDo"
              target="_blank" 
              rel="noopener noreferrer"
              className="relative block aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-xl border-4 border-slate-50 transition-all hover:ring-4 hover:ring-red-100 mb-8 group"
            >
              <img 
                src="https://img.youtube.com/vi/KIfsDZbiMDo/maxresdefault.jpg" 
                alt="Tutorial Preview" 
                className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition-opacity"
              />
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-14 h-14 bg-red-600 text-white rounded-full flex items-center justify-center shadow-2xl transition-transform group-hover:scale-110 shadow-red-200">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                </div>
              </div>
            </a>
            
            <button 
              onClick={() => setShowTutorial(false)}
              className="w-full py-4 bg-slate-900 hover:bg-black text-white font-black rounded-2xl shadow-lg transition-all active:scale-95 uppercase tracking-widest text-xs"
            >
              Start Generating!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Workspace() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading Workspace...</div>}>
      <WorkspaceContent />
    </Suspense>
  );
}
