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
import { api } from '../api';
import { colors } from '../theme/colors';

export default function NotesScreen() {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  // Note editor modal
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchNotes();
  }, []);

  const fetchNotes = async () => {
    try {
      const res = await api.getNotes();
      setNotes(res?.notes || (Array.isArray(res) ? res : []));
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
    } else {
      setEditingNote(null);
      setTitle('');
      setContent('');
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
        });
        const updated = res?.note || res;
        setNotes(notes.map((n) => (n._id === editingNote._id ? updated : n)));
      } else {
        const res = await api.createNote({
          title: title.trim() || 'Untitled Note',
          content,
        });
        const created = res?.note || res;
        setNotes([created, ...notes]);
      }
      setEditorVisible(false);
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not save note');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (id) => {
    const updated = notes.map((n) => (n._id === id ? { ...n, isPinned: !n.isPinned } : n));
    setNotes(updated);
    try {
      await api.togglePinNote(id);
    } catch {
      fetchNotes();
    }
  };

  const handleDeleteNote = (id) => {
    Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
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
      (n.title && n.title.toLowerCase().includes(q)) ||
      (n.content && n.content.toLowerCase().includes(q))
    );
  });

  // Sort pinned first
  const sortedNotes = [...filteredNotes].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
  });

  const renderNoteCard = ({ item }) => {
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => openEditor(item)}
        activeOpacity={0.8}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title || 'Untitled'}
          </Text>
          <TouchableOpacity
            style={styles.pinButton}
            onPress={() => handleTogglePin(item._id)}
          >
            <Text style={[styles.pinIcon, item.isPinned && styles.pinActive]}>
              {item.isPinned ? '📌' : '📍'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.cardSnippet} numberOfLines={3}>
          {item.content ? item.content.replace(/<[^>]*>?/gm, '') : 'Empty document...'}
        </Text>

        <View style={styles.cardFooter}>
          <Text style={styles.dateText}>
            {new Date(item.updatedAt || item.createdAt).toLocaleDateString([], {
              month: 'short',
              day: 'numeric',
            })}
          </Text>
          <TouchableOpacity
            style={styles.trashBtn}
            onPress={() => handleDeleteNote(item._id)}
          >
            <Text style={styles.trashIcon}>🗑️</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.screenTitle}>Docs & Notes</Text>
          <Text style={styles.screenSubtitle}>{notes.length} documents</Text>
        </View>
        <TouchableOpacity
          style={styles.newButton}
          onPress={() => openEditor(null)}
          activeOpacity={0.8}
        >
          <Text style={styles.newButtonText}>+ New Doc</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrapper}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search notes and docs..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Grid List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={sortedNotes}
          keyExtractor={(item) => item._id}
          renderItem={renderNoteCard}
          contentContainerStyle={styles.listContent}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchNotes();
              }}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📝</Text>
              <Text style={styles.emptyTitle}>No Documents Yet</Text>
              <Text style={styles.emptySubtitle}>
                Create Notion-style documents, agendas, and shared notes.
              </Text>
            </View>
          }
        />
      )}

      {/* Note Editor Modal */}
      <Modal visible={editorVisible} animationType="slide">
        <View style={styles.editorContainer}>
          <View style={styles.editorHeader}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setEditorVisible(false)}
            >
              <Text style={styles.backBtnText}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveDocBtn, saving && styles.disabled]}
              onPress={handleSaveNote}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveDocBtnText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.titleInput}
            placeholder="Document Title"
            placeholderTextColor="#94a3b8"
            value={title}
            onChangeText={setTitle}
            multiline
          />

          <TextInput
            style={styles.contentInput}
            placeholder="Write your thoughts, plans, bullet points..."
            placeholderTextColor="#94a3b8"
            value={content}
            onChangeText={setContent}
            multiline
            textAlignVertical="top"
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
  },
  screenSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  newButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  newButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  searchInput: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 14,
    color: '#0f172a',
  },
  listContent: {
    padding: 12,
    paddingBottom: 100,
  },
  columnWrapper: {
    gap: 12,
  },
  card: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginRight: 6,
  },
  pinButton: {
    padding: 2,
  },
  pinIcon: {
    fontSize: 13,
    opacity: 0.35,
  },
  pinActive: {
    opacity: 1,
  },
  cardSnippet: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
    minHeight: 54,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
  },
  dateText: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  trashBtn: {
    padding: 2,
  },
  trashIcon: {
    fontSize: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#334155',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 6,
    textAlign: 'center',
    maxWidth: 240,
  },
  editorContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 20,
    paddingTop: 50,
  },
  editorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  backBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  backBtnText: {
    fontSize: 15,
    color: '#64748b',
    fontWeight: '600',
  },
  saveDocBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 10,
  },
  saveDocBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  titleInput: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 16,
    lineHeight: 28,
  },
  contentInput: {
    flex: 1,
    fontSize: 15,
    color: '#334155',
    lineHeight: 22,
  },
  disabled: {
    opacity: 0.6,
  },
});
