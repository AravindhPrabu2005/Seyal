import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Check } from 'lucide-react-native';
import { parseHtmlToBlocks } from '../utils/htmlNoteUtils';
import { useTheme } from '../context/ThemeContext';

/**
 * Renders rich HTML notes natively in React Native with zero raw HTML code shown.
 */
export function RichNoteView({ html, onToggleChecklist }) {
  const { palette, isDark } = useTheme();
  const blocks = useMemo(() => parseHtmlToBlocks(html), [html]);

  if (!blocks || blocks.length === 0) {
    return (
      <Text style={[styles.emptyText, { color: palette.textSubtle }]}>
        This note is empty. Tap Edit to start writing.
      </Text>
    );
  }

  let checklistCounter = 0;

  const renderRuns = (runs, baseStyle) => {
    if (!runs || runs.length === 0) return null;
    return runs.map((r, i) => {
      const style = [baseStyle];
      if (r.bold) style.push({ fontWeight: '800', color: palette.text });
      if (r.italic) style.push({ fontStyle: 'italic' });
      if (r.underline && r.strike) {
        style.push({ textDecorationLine: 'underline line-through' });
      } else if (r.underline) {
        style.push({ textDecorationLine: 'underline' });
      } else if (r.strike) {
        style.push({ textDecorationLine: 'line-through', opacity: 0.65 });
      }
      if (r.code) {
        style.push({
          fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
          backgroundColor: isDark ? '#27272a' : '#f1f5f9',
          color: isDark ? '#c4b5fd' : '#6d28d9',
          fontSize: 13,
        });
      }
      if (r.highlight) {
        style.push({
          backgroundColor: isDark ? 'rgba(250, 204, 21, 0.28)' : '#fef08a',
          color: palette.text,
        });
      }
      return (
        <Text key={i} style={style}>
          {r.text}
        </Text>
      );
    });
  };

  return (
    <View style={styles.root}>
      {blocks.map((block) => {
        if (block.type === 'spacer') {
          return <View key={block.id} style={{ height: 6 }} />;
        }

        if (block.type === 'hr') {
          return (
            <View
              key={block.id}
              style={[styles.hr, { backgroundColor: palette.border }]}
            />
          );
        }

        if (block.type === 'h1') {
          return (
            <Text key={block.id} style={[styles.h1, { color: palette.text }]}>
              {renderRuns(block.runs, [styles.h1, { color: palette.text }])}
            </Text>
          );
        }

        if (block.type === 'h2') {
          return (
            <Text key={block.id} style={[styles.h2, { color: palette.text }]}>
              {renderRuns(block.runs, [styles.h2, { color: palette.text }])}
            </Text>
          );
        }

        if (block.type === 'h3' || block.type === 'h4') {
          return (
            <Text key={block.id} style={[styles.h3, { color: palette.text }]}>
              {renderRuns(block.runs, [styles.h3, { color: palette.text }])}
            </Text>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <View
              key={block.id}
              style={[
                styles.blockquote,
                {
                  borderLeftColor: palette.primary,
                  backgroundColor: isDark ? 'rgba(139, 92, 246, 0.08)' : '#f8fafc',
                },
              ]}
            >
              <Text style={[styles.quoteText, { color: palette.textSecondary }]}>
                {renderRuns(block.runs, [styles.quoteText, { color: palette.textSecondary }])}
              </Text>
            </View>
          );
        }

        if (block.type === 'callout') {
          return (
            <View
              key={block.id}
              style={[
                styles.callout,
                {
                  backgroundColor: isDark ? 'rgba(99, 102, 241, 0.14)' : '#eef2ff',
                  borderColor: isDark ? 'rgba(129, 140, 248, 0.3)' : '#c7d2fe',
                },
              ]}
            >
              <Text style={[styles.calloutText, { color: palette.text }]}>
                {renderRuns(block.runs, [styles.calloutText, { color: palette.text }])}
              </Text>
            </View>
          );
        }

        if (block.type === 'code') {
          return (
            <View
              key={block.id}
              style={[
                styles.codeBlock,
                {
                  backgroundColor: isDark ? '#18181b' : '#f1f5f9',
                  borderColor: palette.border,
                },
              ]}
            >
              <Text style={[styles.codeText, { color: isDark ? '#e4e4e7' : '#334155' }]}>
                {block.text}
              </Text>
            </View>
          );
        }

        if (block.type === 'ul_item' || block.type === 'ol_item') {
          return (
            <View key={block.id} style={styles.listRow}>
              <Text style={[styles.listBullet, { color: palette.primary }]}>
                {block.type === 'ol_item' ? `${block.index}.` : '•'}
              </Text>
              <Text style={[styles.paragraph, { flex: 1, color: palette.textSecondary }]}>
                {renderRuns(block.runs, [styles.paragraph, { color: palette.textSecondary }])}
              </Text>
            </View>
          );
        }

        if (block.type === 'checklist') {
          const currentIdx = checklistCounter++;
          return (
            <TouchableOpacity
              key={block.id}
              activeOpacity={0.7}
              onPress={() => onToggleChecklist && onToggleChecklist(currentIdx)}
              style={styles.checklistRow}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    borderColor: block.checked ? palette.success : palette.borderLight,
                    backgroundColor: block.checked ? palette.success : 'transparent',
                  },
                ]}
              >
                {block.checked && <Check size={12} color="#ffffff" strokeWidth={3} />}
              </View>
              <Text
                style={[
                  styles.paragraph,
                  {
                    flex: 1,
                    color: block.checked ? palette.textMuted : palette.textSecondary,
                    textDecorationLine: block.checked ? 'line-through' : 'none',
                  },
                ]}
              >
                {renderRuns(block.runs, [
                  styles.paragraph,
                  {
                    color: block.checked ? palette.textMuted : palette.textSecondary,
                    textDecorationLine: block.checked ? 'line-through' : 'none',
                  },
                ])}
              </Text>
            </TouchableOpacity>
          );
        }

        return (
          <Text key={block.id} style={[styles.paragraph, { color: palette.textSecondary }]}>
            {renderRuns(block.runs, [styles.paragraph, { color: palette.textSecondary }])}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    fontStyle: 'italic',
    paddingVertical: 12,
  },
  h1: {
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 28,
    letterSpacing: -0.4,
    marginTop: 4,
  },
  h2: {
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 24,
    letterSpacing: -0.2,
    marginTop: 4,
  },
  h3: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 21,
    marginTop: 2,
  },
  paragraph: {
    fontSize: 14.5,
    lineHeight: 22,
  },
  blockquote: {
    borderLeftWidth: 3.5,
    paddingLeft: 12,
    paddingVertical: 8,
    paddingRight: 10,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
  },
  quoteText: {
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 21,
  },
  callout: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  calloutText: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 20,
  },
  codeBlock: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12.5,
    lineHeight: 18,
  },
  hr: {
    height: 1,
    marginVertical: 6,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 4,
  },
  listBullet: {
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 22,
    minWidth: 16,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 2,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
});
