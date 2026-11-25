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
} from 'react-native';
import {
  FileText,
  Pin,
  Trash,
  Plus,
  Search,
  X,
  Share2,
  Calendar,
} from 'lucide-react-native';
import { api, unpack } from '../api';
import { colors } from '../theme/colors';

export default function NotesScreen() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  // Editor modal
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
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

  const openEditor = (note = null) => {
    if (note) {
      setEditingNote(note);
      setTitle(note.title || '');
      setContent(note.content || '');
      setCategory(note.category || 'General');
    } else {
      setEditingNote(null);
      setTitle('');
      setContent('');
      setCategory('General');
    }
    setEditorVisible(true);
  };

  const handleSaveNote = async () => {
    if (!title.trim() && !content.trim()) {
      setEditorVisible(false);
      return;
    }
    setSaving(true);
    try {
      if (editingNote) {
        const res = await api.updateNote(editingNote._id, {
          title: title.trim() || 'Untitled',
          content,
          category,
        });
        const updated = res?.data || res;
        setNotes(notes.map((n) => (n._id === editingNote._id ? updated : n)));
      } else {
        const res = await api.createNote({
          title: title.trim() || 'Untitled Note',
          content,
          category,
        });
        const created = res?.data || res;
        setNotes([created, ...notes]);
      }
      setEditorVisible(false);
    } catch (e) {
      Alert.alert('Error', e.message || 'Could not save note');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note) => {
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
          setNotes(notes.filter((n) => n._id !== id));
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
    return (
      n.title?.toLowerCase().includes(q) ||
      n.content?.toLowerCase().includes(q) ||
      n.category?.toLowerCase().includes(q)
    );
  });

  const pinnedNotes = filteredNotes.filter((n) => n.isPinned);
  const otherNotes = filteredNotes.filter((n) => !n.isPinned);

  const renderNoteCard = (note) => (
    <TouchableOpacity
      key={note._id}
      style={styles.noteCard}
      onPress={() => openEditor(note)}
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <View style={styles.categoryPill}>
          <Text style={styles.categoryText}>{note.category || 'Note'}</Text>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => handleTogglePin(note)}
          >
            <Pin
              size={16}
              color={note.isPinned ? colors.primary : colors.textSubtle}
              fill={note.isPinned ? colors.primary : 'transparent'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => handleDelete(note._id)}
          >
            <Trash size={16} color={colors.textSubtle} />
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.noteTitle} numberOfLines={2}>
        {note.title || 'Untitled Note'}
      </Text>

      <Text style={styles.noteSnippet} numberOfLines={3}>
        {note.content?.replace(/<[^>]*>?/gm, '') || 'No additional text'}
      </Text>

      <View style={styles.cardFooter}>
        <Text style={styles.dateText}>
          {new Date(note.updatedAt || Date.now()).toLocaleDateString([], {
            month: 'short',
            day: 'numeric',
          })}
        </Text>
        {note.isPublic && (
          <View style={styles.publicBadge}>
            <Share2 size={11} color="#10b981" />
            <Text style={styles.publicBadgeText}>Public</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>DOCS &amp; KNOWLEDGE</Text>
          <Text style={styles.headerTitle}>Notes Workspace</Text>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={() => openEditor()}>
          <Plus size={18} color="#fff" />
          <Text style={styles.addBtnText}>New Note</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <View style={styles.searchBox}>
          <Search size={16} color={colors.textSubtle} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search notes, documents, ideas..."
            placeholderTextColor={colors.textSubtle}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <X size={16} color={colors.textSubtle} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={[1]} // single scrollable container
          keyExtractor={() => 'notes-list'}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchNotes();
              }}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={styles.listContent}
          renderItem={() => (
            <>
              {filteredNotes.length === 0 ? (
                <View style={styles.emptyCard}>
                  <FileText size={36} color={colors.textSubtle} style={{ marginBottom: 12 }} />
                  <Text style={styles.emptyTitle}>No notes found</Text>
                  <Text style={styles.emptySubtitle}>
                    Capture meeting minutes, project briefs, and personal journals right here!
                  </Text>
                </View>
              ) : (
                <>
                  {pinnedNotes.length > 0 && (
                    <View style={styles.section}>
                      <View style={styles.sectionHeader}>
                        <Pin size={14} color={colors.primaryLight} />
                        <Text style={styles.sectionHeaderText}>PINNED NOTES</Text>
                      </View>
                      <View style={styles.gridContainer}>
                        {pinnedNotes.map((n) => renderNoteCard(n))}
                      </View>
                    </View>
                  )}

                  <View style={styles.section}>
                    {pinnedNotes.length > 0 && (
                      <View style={styles.sectionHeader}>
                        <FileText size={14} color={colors.textSubtle} />
                        <Text style={styles.sectionHeaderText}>ALL NOTES</Text>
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

      {/* FULL NOTE EDITOR MODAL */}
      <Modal visible={editorVisible} animationType="slide">
        <View style={styles.editorContainer}>
          <View style={styles.editorHeader}>
            <TouchableOpacity onPress={() => setEditorVisible(false)}>
              <Text style={styles.editorCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.editorHeaderTitle}>
              {editingNote ? 'Edit Document' : 'New Note'}
            </Text>
            <TouchableOpacity onPress={handleSaveNote} disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.editorDone}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.editorBody}>
            <TextInput
              style={styles.editorTitleInput}
              placeholder="Note title..."
              placeholderTextColor={colors.textSubtle}
              value={title}
              onChangeText={setTitle}
            />

            <TextInput
              style={styles.editorCategoryInput}
              placeholder="Tag / Category (e.g. Design, Meeting, Personal)"
              placeholderTextColor={colors.textSubtle}
              value={category}
              onChangeText={setCategory}
            />

            <TextInput
              style={styles.editorContentInput}
              placeholder="Write your note, thoughts, or markdown specs..."
              placeholderTextColor={colors.textSubtle}
              multiline
              textAlignVertical="top"
              value={content}
              onChangeText={setContent}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primaryLight,
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.5,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 42,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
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
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  gridContainer: {
    gap: 12,
  },
  noteCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryPill: {
    backgroundColor: 'rgba(99, 102, 241, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  categoryText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primaryLight,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    padding: 4,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    lineHeight: 22,
    marginBottom: 6,
  },
  noteSnippet: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 18,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  dateText: {
    fontSize: 11,
    color: colors.textSubtle,
    fontWeight: '600',
  },
  publicBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  publicBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#10b981',
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 30,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSubtle,
    textAlign: 'center',
    lineHeight: 18,
  },
  editorContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  editorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 16,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  editorHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  editorCancel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  editorDone: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  editorBody: {
    flex: 1,
    padding: 20,
  },
  editorTitleInput: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.text,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 12,
  },
  editorCategoryInput: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryLight,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 16,
  },
  editorContentInput: {
    flex: 1,
    fontSize: 15,
    color: colors.text,
    lineHeight: 22,
  },
});
