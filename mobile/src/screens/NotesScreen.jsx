import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  FileText,
  Pin,
  Trash2,
  Plus,
  Search,
  X,
  Share2,
  Edit3,
  Eye,
  Check,
  Heading1,
  Heading2,
  List,
  CheckSquare,
  Quote,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { api, unpack } from '../api';
import { useTheme } from '../context/ThemeContext';
import { Topbar } from '../components/Topbar';
import { RichNoteView } from '../components/RichNoteView';
import {
  htmlToSnippet,
  htmlToEditableText,
  editableTextToHtml,
  toggleChecklistInHtml,
} from '../utils/htmlNoteUtils';

export default function NotesScreen() {
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useTheme();

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  // Viewer / Editor modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [title, setTitle] = useState('');
  const [rawHtmlContent, setRawHtmlContent] = useState('');
  const [editableText, setEditableText] = useState('');
  const [category, setCategory] = useState('General');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchNotes();
  }, []);

  const fetchNotes = async () => {
    try {
      const res = await api.getNotes();
      setNotes(unpack(res));
    } catch (e) {
      console.warn('Fetch notes error', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const openNoteModal = (note = null) => {
    Haptics.selectionAsync().catch(() => {});
    if (note) {
      setEditingNote(note);
      setTitle(note.title || '');
      setRawHtmlContent(note.content || '');
      setEditableText(htmlToEditableText(note.content || ''));
      setCategory(note.category || 'General');
      setIsEditMode(false); // Open in clean formatted Read View first!
    } else {
      setEditingNote(null);
      setTitle('');
      setRawHtmlContent('');
      setEditableText('');
      setCategory('General');
      setIsEditMode(true); // New note starts straight in Editor
    }
    setModalVisible(true);
  };

  const switchToEditMode = () => {
    Haptics.selectionAsync().catch(() => {});
    setEditableText(htmlToEditableText(rawHtmlContent));
    setIsEditMode(true);
  };

  const switchToPreviewMode = () => {
    Haptics.selectionAsync().catch(() => {});
    setRawHtmlContent(editableTextToHtml(editableText));
    setIsEditMode(false);
  };

  const insertFormatLine = (prefix) => {
    Haptics.selectionAsync().catch(() => {});
    setEditableText((prev) => {
      const trimmedEnd = prev ? `${prev}\n${prefix}` : prefix;
      return trimmedEnd;
    });
  };

  const handleToggleChecklistInReader = async (targetIdx) => {
    if (!editingNote) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const updatedHtml = toggleChecklistInHtml(rawHtmlContent, targetIdx);
    setRawHtmlContent(updatedHtml);
    setEditableText(htmlToEditableText(updatedHtml));

    setNotes((prev) =>
      prev.map((n) => (n._id === editingNote._id ? { ...n, content: updatedHtml } : n))
    );

    try {
      await api.updateNote(editingNote._id, {
        title: title.trim() || editingNote.title || 'Untitled',
        content: updatedHtml,
        category,
      });
    } catch {}
  };

  const handleSaveNote = async () => {
    if (!title.trim() && !editableText.trim() && !rawHtmlContent.trim()) {
      setModalVisible(false);
      return;
    }

    const htmlToSave = isEditMode ? editableTextToHtml(editableText) : rawHtmlContent;

    setSaving(true);
    try {
      if (editingNote) {
        const res = await api.updateNote(editingNote._id, {
          title: title.trim() || 'Untitled Note',
          content: htmlToSave,
          category: category.trim() || 'General',
        });
        const updated = unpack(res, res);
        setNotes((prev) => prev.map((n) => (n._id === editingNote._id ? updated : n)));
      } else {
        const res = await api.createNote({
          title: title.trim() || 'Untitled Note',
          content: htmlToSave,
          category: category.trim() || 'General',
        });
        const created = unpack(res, res);
        setNotes((prev) => [created, ...prev]);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setModalVisible(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Could not save note');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note) => {
    Haptics.selectionAsync().catch(() => {});
    const updated = notes.map((n) =>
      n._id === note._id ? { ...n, isPinned: !n.isPinned } : n
    );
    setNotes(updated);
    try {
      await api.togglePinNote(note._id);
    } catch {
      fetchNotes();
    }
  };

  const handleDelete = (id) => {
    Alert.alert('Delete Note', 'Are you sure you want to delete this document?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setNotes((prev) => prev.filter((n) => n._id !== id));
          try {
            await api.deleteNote(id);
          } catch {
            fetchNotes();
          }
        },
      },
    ]);
  };

  const filteredNotes = notes.filter((n) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const cleanText = htmlToSnippet(n.content, 500).toLowerCase();
    return (
      n.title?.toLowerCase().includes(q) ||
      cleanText.includes(q) ||
      n.category?.toLowerCase().includes(q)
    );
  });

  const pinnedNotes = filteredNotes.filter((n) => n.isPinned);
  const otherNotes = filteredNotes.filter((n) => !n.isPinned);

  const renderNoteCard = (note) => {
    const snippet = htmlToSnippet(note.content, 130) || 'Empty note — tap to write';

    return (
      <TouchableOpacity
        key={note._id}
        style={[
          styles.noteCard,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
        onPress={() => openNoteModal(note)}
        activeOpacity={0.75}
      >
        <View style={styles.cardHeader}>
          <View
            style={[
              styles.categoryPill,
              {
                backgroundColor: palette.primaryMuted,
                borderColor: palette.primaryBorder,
              },
            ]}
          >
            <Text style={[styles.categoryText, { color: palette.primary }]}>
              {note.category || 'General'}
            </Text>
          </View>

          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => handleTogglePin(note)}
            >
              <Pin
                size={16}
                color={note.isPinned ? palette.primary : palette.textSubtle}
                fill={note.isPinned ? palette.primary : 'transparent'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => handleDelete(note._id)}
            >
              <Trash2 size={16} color={palette.textSubtle} />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.noteTitle, { color: palette.text }]} numberOfLines={2}>
          {note.icon ? `${note.icon} ` : ''}
          {note.title || 'Untitled Note'}
        </Text>

        <Text style={[styles.noteSnippet, { color: palette.textMuted }]} numberOfLines={3}>
          {snippet}
        </Text>

        <View style={[styles.cardFooter, { borderTopColor: palette.border }]}>
          <Text style={[styles.dateText, { color: palette.textSubtle }]}>
            {new Date(note.updatedAt || note.createdAt || Date.now()).toLocaleDateString([], {
              month: 'short',
              day: 'numeric',
            })}
          </Text>
          {note.isPublic && (
            <View style={styles.publicBadge}>
              <Share2 size={11} color="#10b981" />
              <Text style={styles.publicBadgeText}>Published</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <Topbar title="Notes" />

      {/* Subheader + Search Bar matching PWA */}
      <View
        style={[
          styles.searchHeader,
          { backgroundColor: palette.surface, borderBottomColor: palette.border },
        ]}
      >
        <View style={styles.titleRow}>
          <View>
            <Text style={[styles.headerSub, { color: palette.primary }]}>DOCS &amp; KNOWLEDGE</Text>
            <Text style={[styles.headerTitle, { color: palette.text }]}>
              Notes ({notes.length})
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: palette.primary }]}
            onPress={() => openNoteModal(null)}
          >
            <Plus size={16} color="#fff" strokeWidth={2.5} />
            <Text style={styles.addBtnText}>New Note</Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.inputBg, borderColor: palette.border },
          ]}
        >
          <Search size={15} color={palette.textSubtle} />
          <TextInput
            style={[styles.searchInput, { color: palette.text }]}
            placeholder="Search notes, docs, ideas..."
            placeholderTextColor={palette.textSubtle}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={15} color={palette.textSubtle} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : (
        <FlatList
          data={[1]}
          keyExtractor={() => 'notes-list'}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchNotes();
              }}
              tintColor={palette.primary}
            />
          }
          contentContainerStyle={styles.listContent}
          renderItem={() => (
            <>
              {filteredNotes.length === 0 ? (
                <View
                  style={[
                    styles.emptyCard,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}
                >
                  <FileText size={36} color={palette.textSubtle} style={{ marginBottom: 10 }} />
                  <Text style={[styles.emptyTitle, { color: palette.text }]}>No notes found</Text>
                  <Text style={[styles.emptySubtitle, { color: palette.textMuted }]}>
                    Capture meeting notes, project specs, or personal journals cleanly here.
                  </Text>
                </View>
              ) : (
                <>
                  {pinnedNotes.length > 0 && (
                    <View style={styles.section}>
                      <View style={styles.sectionHeader}>
                        <Pin size={13} color={palette.primary} />
                        <Text style={[styles.sectionHeaderText, { color: palette.primary }]}>
                          PINNED NOTES
                        </Text>
                      </View>
                      <View style={styles.gridContainer}>
                        {pinnedNotes.map((n) => renderNoteCard(n))}
                      </View>
                    </View>
                  )}

                  <View style={styles.section}>
                    {pinnedNotes.length > 0 && (
                      <View style={styles.sectionHeader}>
                        <FileText size={13} color={palette.textSubtle} />
                        <Text style={[styles.sectionHeaderText, { color: palette.textMuted }]}>
                          ALL NOTES
                        </Text>
                      </View>
                    )}
                    <View style={styles.gridContainer}>
                      {otherNotes.map((n) => renderNoteCard(n))}
                    </View>
                  </View>
                </>
              )}
            </>
          )}
        />
      )}

      {/* NOTE READER & CLEAN EDITOR MODAL */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[
            styles.editorContainer,
            {
              backgroundColor: palette.bg,
              paddingTop: Math.max(insets.top, 12),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Modal Top Header */}
          <View
            style={[
              styles.editorHeader,
              { backgroundColor: palette.surface, borderBottomColor: palette.border },
            ]}
          >
            <TouchableOpacity
              onPress={() => setModalVisible(false)}
              style={[styles.headerActionPill, { backgroundColor: palette.surfaceAlt }]}
            >
              <X size={16} color={palette.textMuted} />
              <Text style={[styles.editorCancel, { color: palette.textMuted }]}>Close</Text>
            </TouchableOpacity>

            <View style={styles.modeToggleGroup}>
              {editingNote && !isEditMode ? (
                <TouchableOpacity
                  onPress={switchToEditMode}
                  style={[styles.editSwitchBtn, { backgroundColor: palette.primaryMuted }]}
                >
                  <Edit3 size={14} color={palette.primary} />
                  <Text style={[styles.editSwitchText, { color: palette.primary }]}>Edit Note</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={switchToPreviewMode}
                  style={[styles.editSwitchBtn, { backgroundColor: palette.surfaceAlt }]}
                >
                  <Eye size={14} color={palette.textMuted} />
                  <Text style={[styles.editSwitchText, { color: palette.textMuted }]}>
                    Preview
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={handleSaveNote}
                disabled={saving}
                style={[styles.saveHeaderBtn, { backgroundColor: palette.primary }]}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Check size={14} color="#ffffff" strokeWidth={2.5} />
                    <Text style={styles.editorDone}>Save</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {isEditMode ? (
            /* CLEAN READABLE TEXT EDITOR (ZERO RAW HTML) */
            <View style={styles.editorBody}>
              <TextInput
                style={[styles.editorTitleInput, { color: palette.text }]}
                placeholder="Note title..."
                placeholderTextColor={palette.textSubtle}
                value={title}
                onChangeText={setTitle}
              />

              <TextInput
                style={[
                  styles.editorCategoryInput,
                  {
                    color: palette.primary,
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
                placeholder="Category (e.g. Work, Meeting, Ideas)"
                placeholderTextColor={palette.textSubtle}
                value={category}
                onChangeText={setCategory}
              />

              {/* Quick Format Helper Bar */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.formatBarScroll}
                contentContainerStyle={styles.formatBar}
              >
                <TouchableOpacity
                  style={[
                    styles.formatChip,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                  onPress={() => insertFormatLine('# ')}
                >
                  <Heading1 size={13} color={palette.textSecondary} />
                  <Text style={[styles.formatChipText, { color: palette.textSecondary }]}>H1</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.formatChip,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                  onPress={() => insertFormatLine('## ')}
                >
                  <Heading2 size={13} color={palette.textSecondary} />
                  <Text style={[styles.formatChipText, { color: palette.textSecondary }]}>H2</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.formatChip,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                  onPress={() => insertFormatLine('• ')}
                >
                  <List size={13} color={palette.textSecondary} />
                  <Text style={[styles.formatChipText, { color: palette.textSecondary }]}>Bullet</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.formatChip,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                  onPress={() => insertFormatLine('[ ] ')}
                >
                  <CheckSquare size={13} color={palette.textSecondary} />
                  <Text style={[styles.formatChipText, { color: palette.textSecondary }]}>Checklist</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.formatChip,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                  onPress={() => insertFormatLine('> ')}
                >
                  <Quote size={13} color={palette.textSecondary} />
                  <Text style={[styles.formatChipText, { color: palette.textSecondary }]}>Quote</Text>
                </TouchableOpacity>
              </ScrollView>

              <TextInput
                style={[
                  styles.editorContentInput,
                  {
                    color: palette.text,
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
                placeholder="Write your note cleanly here..."
                placeholderTextColor={palette.textSubtle}
                multiline
                textAlignVertical="top"
                value={editableText}
                onChangeText={setEditableText}
              />
            </View>
          ) : (
            /* FORMATTED DOCUMENT READ VIEW (RENDERS HEADINGS, LISTS, CHECKLISTS) */
            <ScrollView
              contentContainerStyle={styles.readerScroll}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.readerMetaRow}>
                <View
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor: palette.primaryMuted,
                      borderColor: palette.primaryBorder,
                    },
                  ]}
                >
                  <Text style={[styles.categoryText, { color: palette.primary }]}>
                    {category || 'General'}
                  </Text>
                </View>

                {editingNote?.updatedAt && (
                  <Text style={[styles.readerDate, { color: palette.textMuted }]}>
                    Updated {new Date(editingNote.updatedAt).toLocaleDateString()}
                  </Text>
                )}
              </View>

              <Text style={[styles.readerTitle, { color: palette.text }]}>
                {editingNote?.icon ? `${editingNote.icon} ` : ''}
                {title || 'Untitled Note'}
              </Text>

              <View
                style={[
                  styles.readerPaper,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <RichNoteView
                  html={rawHtmlContent}
                  onToggleChecklist={handleToggleChecklistInReader}
                />
              </View>
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
  listContent: {
    padding: 16,
    paddingBottom: 30,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  sectionHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  gridContainer: {
    gap: 12,
  },
  noteCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '800',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  actionBtn: {
    padding: 4,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 5,
    lineHeight: 21,
  },
  noteSnippet: {
    fontSize: 13,
    lineHeight: 19,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
  },
  publicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  publicBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10b981',
  },
  emptyCard: {
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  editorContainer: {
    flex: 1,
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  headerActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  editorCancel: {
    fontSize: 12,
    fontWeight: '700',
  },
  modeToggleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editSwitchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editSwitchText: {
    fontSize: 12,
    fontWeight: '700',
  },
  saveHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
  },
  editorDone: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  editorBody: {
    flex: 1,
    padding: 14,
    gap: 10,
  },
  editorTitleInput: {
    fontSize: 21,
    fontWeight: '900',
    paddingVertical: 4,
  },
  editorCategoryInput: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  formatBarScroll: {
    maxHeight: 40,
  },
  formatBar: {
    gap: 6,
    alignItems: 'center',
  },
  formatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  formatChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  editorContentInput: {
    flex: 1,
    fontSize: 14.5,
    lineHeight: 22,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  readerScroll: {
    padding: 16,
    paddingBottom: 36,
  },
  readerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  readerDate: {
    fontSize: 11,
    fontWeight: '600',
  },
  readerTitle: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginBottom: 14,
    lineHeight: 30,
  },
  readerPaper: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
});
