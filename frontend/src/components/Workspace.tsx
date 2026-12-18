import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  LogOut,
  Menu,
  Moon,
  Plus,
  Save,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { JournalEntryResponseDto } from '../types/api';
import { AssistantPanel } from './AssistantPanel';
import { SettingsModal } from './SettingsModal';

interface WorkspaceProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

type SortOrder = 'newest' | 'updated' | 'oldest';

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function estimateChunkCount(content: string): number {
  const len = content.trim().length;
  if (len === 0) return 0;
  if (len <= 500) return 1;
  // Mirrors TextSplitter: max 500 chars with 50-char overlap (450 step)
  return 1 + Math.ceil((len - 500) / 450);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Workspace({ theme, onToggleTheme }: WorkspaceProps) {
  const { user, mode, logout } = useAuth();

  const [entries, setEntries] = useState<JournalEntryResponseDto[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(true);
  const [entriesError, setEntriesError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  // Editor state: selectedId === null + isComposing === true => new entry draft
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  // Panels & modals
  const [assistantOpen, setAssistantOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<JournalEntryResponseDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadEntries = useCallback(async () => {
    setLoadingEntries(true);
    setEntriesError(null);
    try {
      const list = await api.getMyJournals();
      setEntries(list);
      if (list.length > 0) {
        const sortedNewest = [...list].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const first = sortedNewest[0];
        setSelectedId(first.id);
        setTitle(first.title);
        setContent(first.content);
        setIsComposing(true);
      } else {
        setSelectedId(null);
        setTitle('');
        setContent('');
        setIsComposing(true);
      }
    } catch (err) {
      setEntriesError(
        err instanceof ApiError ? err.message : 'Unable to load journal entries.'
      );
    } finally {
      setLoadingEntries(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId]
  );

  const isDirty = useMemo(() => {
    if (!isComposing) return false;
    if (selectedEntry) {
      return title !== selectedEntry.title || content !== selectedEntry.content;
    }
    return title.trim().length > 0 || content.trim().length > 0;
  }, [isComposing, selectedEntry, title, content]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? entries.filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.content.toLowerCase().includes(q)
        )
      : entries;

    return [...list].sort((a, b) => {
      if (sortOrder === 'updated') {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      if (sortOrder === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [entries, searchQuery, sortOrder]);

  const startNewEntry = () => {
    setEditorError(null);
    setSelectedId(null);
    setTitle('');
    setContent('');
    setIsComposing(true);
    setMobileSidebarOpen(false);
  };

  const selectEntry = (entry: JournalEntryResponseDto) => {
    setEditorError(null);
    setSelectedId(entry.id);
    setTitle(entry.title);
    setContent(entry.content);
    setIsComposing(true);
    setMobileSidebarOpen(false);
  };

  const handleSave = useCallback(async () => {
    setEditorError(null);
    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();

    if (!trimmedTitle) {
      setEditorError('Entry title is required.');
      return;
    }
    if (trimmedTitle.length > 200) {
      setEditorError('Entry title must be 200 characters or fewer.');
      return;
    }
    if (!trimmedContent) {
      setEditorError('Entry content cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      if (selectedEntry) {
        const updated = await api.updateJournal(selectedEntry.id, {
          title: trimmedTitle,
          content: trimmedContent,
        });
        setEntries((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        setTitle(updated.title);
        setContent(updated.content);
        showToast('Journal entry updated.');
      } else {
        const created = await api.createJournal({
          title: trimmedTitle,
          content: trimmedContent,
        });
        setEntries((prev) => [created, ...prev]);
        setSelectedId(created.id);
        setTitle(created.title);
        setContent(created.content);
        showToast('Entry saved & queued for vector indexing.');
      }
    } catch (err) {
      setEditorError(
        err instanceof ApiError ? err.message : 'Unable to save journal entry.'
      );
    } finally {
      setSaving(false);
    }
  }, [title, content, selectedEntry, showToast]);

  // Cmd/Ctrl + S shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (isComposing && !saving) {
          void handleSave();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isComposing, saving, handleSave]);

  const confirmDeleteEntry = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteJournal(deleteTarget.id);
      const remaining = entries.filter((e) => e.id !== deleteTarget.id);
      setEntries(remaining);
      if (selectedId === deleteTarget.id) {
        if (remaining.length > 0) {
          setSelectedId(remaining[0].id);
          setTitle(remaining[0].title);
          setContent(remaining[0].content);
        } else {
          setSelectedId(null);
          setTitle('');
          setContent('');
        }
      }
      setDeleteTarget(null);
      showToast('Journal entry deleted.');
    } catch (err) {
      setEditorError(
        err instanceof ApiError ? err.message : 'Unable to delete entry.'
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [content]);

  const chunkEstimate = useMemo(() => estimateChunkCount(content), [content]);

  return (
    <div className={`workspace ${assistantOpen ? '' : 'assistant-collapsed'}`}>
      {mobileSidebarOpen && (
        <div
          className="mobile-scrim"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside className={`sidebar ${mobileSidebarOpen ? 'open' : ''}`} aria-label="Journal entries">
        <div className="sidebar-header">
          <div className="brand-mark">
            <span className="brand-logo">
              <BookOpen size={16} />
            </span>
            <span>Cognify</span>
          </div>
          <span className={`mode-pill ${mode}`}>
            <span className="mode-dot" />
            {mode === 'live' ? 'Live' : 'Demo'}
          </span>
        </div>

        <div className="sidebar-actions">
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            onClick={startNewEntry}
          >
            <Plus size={16} />
            New Journal Entry
          </button>

          <div className="search-box">
            <Search size={14} />
            <input
              type="search"
              className="input"
              placeholder="Search entries..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="sidebar-meta-row">
            <span>
              {filteredEntries.length}{' '}
              {filteredEntries.length === 1 ? 'entry' : 'entries'}
            </span>
            <select
              className="sort-select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              aria-label="Sort entries"
            >
              <option value="newest">Newest first</option>
              <option value="updated">Recently updated</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>

        <div className="entries-list">
          {loadingEntries ? (
            <div style={{ padding: 16, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Loading journal entries...
            </div>
          ) : entriesError ? (
            <div className="banner banner-error" style={{ margin: 4 }}>
              <div>
                <div>{entriesError}</div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ marginTop: 8, padding: '5px 10px', fontSize: '0.78rem' }}
                  onClick={() => void loadEntries()}
                >
                  Retry
                </button>
              </div>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div
              style={{
                padding: '24px 12px',
                textAlign: 'center',
                fontSize: '0.84rem',
                color: 'var(--text-muted)',
              }}
            >
              {searchQuery
                ? 'No entries match your search.'
                : 'No entries yet. Write your first reflection.'}
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const active = entry.id === selectedId;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`entry-card ${active ? 'active' : ''}`}
                  onClick={() => selectEntry(entry)}
                >
                  <div className="entry-card-title">{entry.title}</div>
                  <div className="entry-card-excerpt">{entry.content}</div>
                  <div className="entry-card-date">
                    {formatShortDate(entry.createdAt)}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="sidebar-footer">
          <button
            type="button"
            className="user-chip"
            onClick={() => setSettingsOpen(true)}
            title="Account & Connection Settings"
          >
            <span className="avatar">{getInitials(user?.name ?? 'User')}</span>
            <div className="user-chip-info">
              <div className="user-chip-name">{user?.name}</div>
              <div className="user-chip-email">{user?.email}</div>
            </div>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <button
              type="button"
              className="btn-icon"
              onClick={onToggleTheme}
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setSettingsOpen(true)}
              title="Settings"
              aria-label="Settings"
            >
              <Settings size={16} />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={() => logout()}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Center Editor Pane */}
      <main className="editor-pane">
        <header className="editor-topbar">
          <div className="editor-topbar-left">
            <button
              type="button"
              className="btn-icon mobile-only"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Open entries sidebar"
            >
              <Menu size={18} />
            </button>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {selectedEntry ? `Entry #${selectedEntry.id}` : 'New Draft'}
              {isDirty ? ' · Unsaved changes' : ''}
            </span>
          </div>

          <div className="editor-topbar-right">
            {selectedEntry && (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ color: 'var(--danger)' }}
                onClick={() => setDeleteTarget(selectedEntry)}
                title="Delete entry"
              >
                <Trash2 size={15} />
                <span className="hide-xs">Delete</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleSave()}
              disabled={saving || (!isDirty && Boolean(selectedEntry))}
            >
              <Save size={15} />
              {saving
                ? 'Saving...'
                : selectedEntry
                ? isDirty
                  ? 'Save Changes'
                  : 'Saved'
                : 'Save Entry'}
            </button>

            <button
              type="button"
              className={`btn ${assistantOpen ? 'btn-secondary' : 'btn-ghost'}`}
              onClick={() => setAssistantOpen((prev) => !prev)}
              title="Toggle AI Pattern Assistant"
            >
              <Sparkles size={15} style={{ color: 'var(--accent)' }} />
              <span>Assistant</span>
            </button>
          </div>
        </header>

        <div className="editor-scroll">
          {!isComposing ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <BookOpen size={24} />
              </div>
              <h2>Select or start a journal entry</h2>
              <p>
                Entries are persisted to PostgreSQL and asynchronously chunked into
                768-dimension embeddings for pattern analysis.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={startNewEntry}
              >
                <Plus size={16} />
                Write New Entry
              </button>
            </div>
          ) : (
            <div className="editor-container">
              {editorError && (
                <div className="banner banner-error" style={{ marginBottom: 18 }}>
                  {editorError}
                </div>
              )}

              <input
                type="text"
                className="editor-title-input"
                placeholder="Entry title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={220}
                aria-label="Journal entry title"
              />

              <div className="editor-meta-bar">
                {selectedEntry && (
                  <>
                    <span className="editor-meta-pill">
                      Created {formatDateTime(selectedEntry.createdAt)}
                    </span>
                    <span className="editor-meta-pill">
                      Updated {formatDateTime(selectedEntry.updatedAt)}
                    </span>
                  </>
                )}
                <span className="editor-meta-pill">{wordCount} words</span>
                <span
                  className={`editor-meta-pill ${
                    title.trim().length > 200 ? 'over-limit' : ''
                  }`}
                >
                  Title {title.trim().length}/200
                </span>
                <span className="editor-meta-pill">
                  ~{chunkEstimate} {chunkEstimate === 1 ? 'vector chunk' : 'vector chunks'}
                </span>
              </div>

              <textarea
                className="editor-content-input"
                placeholder="Write freely about your day, routines, focus blocks, observations, or habits..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                aria-label="Journal entry content"
              />
            </div>
          )}
        </div>
      </main>

      {/* Right AI Assistant Pane */}
      {assistantOpen && (
        <AssistantPanel
          mode={mode}
          entryCount={entries.length}
          onClose={() => setAssistantOpen(false)}
        />
      )}

      {/* Delete Entry Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <h3>Delete Entry?</h3>
            </div>
            <div className="modal-body">
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                Are you sure you want to permanently delete{' '}
                <strong>“{deleteTarget.title}”</strong>?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void confirmDeleteEntry()}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete Entry'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          onNotify={showToast}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="toast-container" role="status" aria-live="polite">
          <div className="toast">
            <Check size={15} />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
