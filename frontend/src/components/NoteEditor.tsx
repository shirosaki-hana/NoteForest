import { useCallback, useEffect, useState, useRef } from 'react';
import {
  Box,
  IconButton,
  TextField,
  Chip,
  Typography,
  Button,
  Tooltip,
  CircularProgress,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  Save as SaveIcon,
  Delete as DeleteIcon,
  LocalOffer as TagIcon,
  Add as AddIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  FileDownload as ExportIcon,
  FileUpload as ImportIcon,
} from '@mui/icons-material';
import { useTranslation } from 'react-i18next';
import { useNoteStore } from '../stores/noteStore';
import { useDialogStore } from '../stores/dialogStore';
import { useSnackbarStore } from '../stores/snackbarStore';
import MarkdownEditor, { type EditorSession } from './MarkdownEditor';
import MarkdownRenderer from './MarkdownRenderer';
import { noteToMarkdown, parseMarkdownWithFrontMatter, downloadMarkdownFile, readMarkdownFile } from '../lib/markdownExport';

//------------------------------------------------------------------------------//
// 노트 에디터 컴포넌트
//------------------------------------------------------------------------------//
export default function NoteEditor() {
  const { t } = useTranslation();
  const { openDialog } = useDialogStore();
  const { showError, showSuccess } = useSnackbarStore();
  const { tabs, activeTabId, loadingNoteId, pendingSaves, setTabTitle, saveTab, saveTabTitle, updateTabTags, deleteNote, importNote } =
    useNoteStore();
  const activeTab = tabs.find(tab => tab.id === activeTabId);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tagInput, setTagInput] = useState('');
  const [showTagInput, setShowTagInput] = useState(false);
  const [viewMode, setViewMode] = useState<'edit' | 'view'>('edit');

  // 탭별 에디터 상태 (실행 취소 기록, 커서, 스크롤). 보기 모드로 바꿔도 유지되도록 여기서 보관
  const [editorSessions] = useState(() => new Map<number, EditorSession>());

  // 닫힌 탭의 에디터 상태 정리
  useEffect(() => {
    for (const id of editorSessions.keys()) {
      if (!tabs.some(tab => tab.id === id)) {
        editorSessions.delete(id);
      }
    }
  }, [tabs, editorSessions]);

  //----------------------------------------------------------------------------//
  // 태그 추가
  //----------------------------------------------------------------------------//
  const handleAddTag = useCallback(async () => {
    const tagName = tagInput.trim();
    if (activeTabId === null || !tagName) return;

    try {
      await updateTabTags(activeTabId, tagNames => [...tagNames, tagName]);
      setTagInput('');
      setShowTagInput(false);
      showSuccess(t('note.editor.messages.tagAdded'));
    } catch {
      showError(t('note.editor.messages.tagAddFailed'));
    }
  }, [activeTabId, tagInput, updateTabTags, showError, showSuccess, t]);

  //----------------------------------------------------------------------------//
  // 태그 제거
  //----------------------------------------------------------------------------//
  const handleRemoveTag = useCallback(
    async (tagName: string) => {
      if (activeTabId === null) return;

      try {
        await updateTabTags(activeTabId, tagNames => tagNames.filter(name => name !== tagName));
      } catch {
        showError(t('note.editor.messages.tagRemoveFailed'));
      }
    },
    [activeTabId, updateTabTags, showError, t]
  );

  //----------------------------------------------------------------------------//
  // 저장 핸들러
  //----------------------------------------------------------------------------//
  const handleSave = useCallback(() => {
    if (activeTabId !== null) {
      saveTab(activeTabId);
    }
  }, [activeTabId, saveTab]);

  //----------------------------------------------------------------------------//
  // 삭제 핸들러
  //----------------------------------------------------------------------------//
  const handleDelete = useCallback(() => {
    if (activeTabId === null) return;

    openDialog({
      title: t('note.editor.deleteDialog.title'),
      message: t('note.editor.deleteDialog.message'),
      confirmText: t('note.editor.deleteDialog.confirm'),
      cancelText: t('note.editor.deleteDialog.cancel'),
      onConfirm: async () => {
        try {
          await deleteNote(activeTabId);
          showSuccess(t('note.editor.messages.noteDeleted'));
        } catch {
          showError(t('note.editor.messages.noteDeleteFailed'));
        }
      },
    });
  }, [activeTabId, deleteNote, openDialog, showError, showSuccess, t]);

  //----------------------------------------------------------------------------//
  // 보기 모드 전환
  //----------------------------------------------------------------------------//
  const handleViewModeChange = useCallback((_event: React.MouseEvent<HTMLElement>, newMode: 'edit' | 'view' | null) => {
    if (newMode !== null) {
      setViewMode(newMode);
    }
  }, []);

  //----------------------------------------------------------------------------//
  // 노트 내보내기 (Export)
  //----------------------------------------------------------------------------//
  const handleExport = useCallback(() => {
    if (!activeTab) return;

    try {
      const title = activeTab.title.trim() || activeTab.note.title;
      const markdown = noteToMarkdown({
        title,
        tags: activeTab.note.tags.map(t => t.name),
        content: activeTab.content,
      });

      // 파일명에서 사용할 수 없는 문자 제거
      const safeTitle = title.replace(/[<>:"/\\|?*]/g, '_');
      downloadMarkdownFile(safeTitle, markdown);

      showSuccess(t('note.editor.importExport.exportSuccess'));
    } catch {
      showError(t('note.editor.importExport.exportFailed'));
    }
  }, [activeTab, showSuccess, showError, t]);

  //----------------------------------------------------------------------------//
  // 노트 불러오기 (Import)
  //----------------------------------------------------------------------------//
  const handleImportClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      // 파일 확장자 검증
      if (!file.name.toLowerCase().endsWith('.md')) {
        showError(t('note.editor.importExport.invalidFile'));
        event.target.value = '';
        return;
      }

      try {
        const content = await readMarkdownFile(file);
        const parsed = parseMarkdownWithFrontMatter(content);

        if (parsed.isValid && parsed.title) {
          // 유효한 front-matter가 있는 경우
          await importNote({
            title: parsed.title,
            content: parsed.content,
            tagNames: parsed.tags || [],
          });
          showSuccess(t('note.editor.importExport.importSuccess'));
        } else {
          // front-matter가 없거나 유효하지 않은 경우 - 새 노트로 생성
          const fileName = file.name.replace(/\.md$/i, '');
          await importNote({
            title: fileName || 'Imported Note',
            content: parsed.content,
            tagNames: [],
          });
          showSuccess(t('note.editor.importExport.importAsNewNote'));
        }
      } catch {
        showError(t('note.editor.importExport.importFailed'));
      }

      // 같은 파일 다시 선택할 수 있도록 초기화
      event.target.value = '';
    },
    [importNote, showSuccess, showError, t]
  );

  //----------------------------------------------------------------------------//
  // 키보드 단축키
  //----------------------------------------------------------------------------//
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  //----------------------------------------------------------------------------//
  // 로딩 중
  //----------------------------------------------------------------------------//
  if (loadingNoteId !== null) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  //----------------------------------------------------------------------------//
  // 노트가 선택되지 않음
  //----------------------------------------------------------------------------//
  if (!activeTab) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        <Typography variant='h6' color='text.secondary'>
          {t('note.editor.selectNote')}
        </Typography>
        <Typography variant='body2' color='text.secondary'>
          {t('note.editor.createNewNote')}
        </Typography>
      </Box>
    );
  }

  //----------------------------------------------------------------------------//
  // 에디터 렌더링
  //----------------------------------------------------------------------------//
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      {/* 툴바 */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.default',
        }}
      >
        <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Tooltip title={t('note.editor.saveShortcut')}>
            <span>
              <IconButton size='small' onClick={handleSave} disabled={pendingSaves > 0} color='primary'>
                {pendingSaves > 0 ? <CircularProgress size={20} /> : <SaveIcon />}
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title={t('note.editor.deleteNote')}>
            <IconButton size='small' onClick={handleDelete} color='error'>
              <DeleteIcon />
            </IconButton>
          </Tooltip>

          <Box sx={{ ml: 1, borderLeft: 1, borderColor: 'divider', pl: 1, display: 'flex', gap: 0.5 }}>
            <Tooltip title={t('note.editor.importExport.import')}>
              <IconButton size='small' onClick={handleImportClick}>
                <ImportIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title={t('note.editor.importExport.export')}>
              <IconButton size='small' onClick={handleExport}>
                <ExportIcon />
              </IconButton>
            </Tooltip>
          </Box>

          {/* Hidden file input for import */}
          <input type='file' ref={fileInputRef} onChange={handleFileChange} accept='.md' style={{ display: 'none' }} />

          <Box sx={{ ml: 1, borderLeft: 1, borderColor: 'divider', pl: 1 }}>
            <ToggleButtonGroup value={viewMode} exclusive onChange={handleViewModeChange} size='small' aria-label='view mode'>
              <ToggleButton value='edit' aria-label='edit mode'>
                <Tooltip title={t('note.editor.toggleEditMode')}>
                  <EditIcon fontSize='small' />
                </Tooltip>
              </ToggleButton>
              <ToggleButton value='view' aria-label='view mode'>
                <Tooltip title={t('note.editor.toggleViewMode')}>
                  <ViewIcon fontSize='small' />
                </Tooltip>
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>
        </Box>

        <Typography variant='caption' color='text.secondary'>
          {t('note.editor.lastUpdated')}: {new Date(activeTab.note.updatedAt).toLocaleString()}
        </Typography>
      </Box>

      {/* 제목 */}
      <Box sx={{ px: 3, pt: 2 }}>
        <TextField
          fullWidth
          variant='standard'
          placeholder={t('note.editor.noteTitle')}
          value={activeTab.title}
          onChange={e => setTabTitle(activeTab.id, e.target.value)}
          onBlur={() => saveTabTitle(activeTab.id)}
          slotProps={{
            htmlInput: { maxLength: 255 },
            input: {
              sx: {
                fontSize: '1.5rem',
                fontWeight: 600,
              },
              disableUnderline: true,
            },
          }}
        />
      </Box>

      {/* 태그 */}
      <Box
        sx={{
          px: 3,
          py: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          flexWrap: 'wrap',
        }}
      >
        {activeTab.note.tags.map(tag => (
          <Chip key={tag.id} label={tag.name} size='small' onDelete={() => handleRemoveTag(tag.name)} icon={<TagIcon />} />
        ))}

        {showTagInput ? (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <TextField
              size='small'
              placeholder={t('note.editor.tag.tagName')}
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  handleAddTag();
                } else if (e.key === 'Escape') {
                  setShowTagInput(false);
                  setTagInput('');
                }
              }}
              autoFocus
              sx={{ width: 120 }}
            />
            <Button size='small' onClick={handleAddTag}>
              {t('note.editor.tag.addButton')}
            </Button>
            <Button
              size='small'
              onClick={() => {
                setShowTagInput(false);
                setTagInput('');
              }}
            >
              {t('note.editor.tag.cancelButton')}
            </Button>
          </Box>
        ) : (
          <Chip label={t('note.editor.tag.add')} size='small' icon={<AddIcon />} onClick={() => setShowTagInput(true)} variant='outlined' />
        )}
      </Box>

      {/* 에디터 / 렌더러 */}
      <Box
        sx={{
          flex: 1,
          overflow: 'auto',
          px: 3,
          pb: 2,
        }}
      >
        {viewMode === 'edit' ? (
          <MarkdownEditor noteId={activeTab.id} sessions={editorSessions} />
        ) : (
          <MarkdownRenderer content={activeTab.content} />
        )}
      </Box>
    </Box>
  );
}
