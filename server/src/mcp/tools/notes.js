import { z } from 'zod';
import { extractAuthenticatedUser } from '../auth/tokenValidation.js';
import {
  AuthorizationError,
  formatConfirmationRequired,
  formatToolSuccess,
  ValidationError,
  withToolErrorHandling,
} from '../utils/errors.js';
import { assertValidId, sanitizeNote, stripHtml } from '../utils/validation.js';

/**
 * Register Seyal Note tools.
 * @param {import('@modelcontextprotocol/sdk/server/mcp.js').McpServer} server
 * @param {import('../services/seyalApiClient.js').SeyalApiClient} apiClient
 */
export function registerNoteTools(server, apiClient) {
  server.registerTool(
    'list_notes',
    {
      title: 'List Seyal Notes',
      description:
        'Retrieve the authenticated user\'s accessible personal, shared, or team workspace notes with optional folder, tag, and pinned filters.',
      inputSchema: {
        workspace: z.enum(['personal', 'team', 'all']).optional().describe('Note workspace filter (default all)'),
        teamId: z.string().optional().describe('Optional team workspace ID to filter notes'),
        folder: z.string().optional().describe('Filter by folder name'),
        tag: z.string().optional().describe('Filter by tag'),
        pinnedOnly: z.boolean().optional().describe('Return only pinned notes'),
        includeContent: z.boolean().optional().describe('Include full note content instead of preview (default false)'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum notes to return (default 50)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const query = {};
      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);
        query.teamId = teamId;
      } else if (args.workspace && args.workspace !== 'all') {
        query.space = args.workspace;
      }

      const res = await apiClient.request('GET', '/notes', auth, { query });
      let notes = (Array.isArray(res?.data) ? res.data : []).map((n) =>
        sanitizeNote(n, { includeFullContent: Boolean(args.includeContent) })
      );

      if (args.folder) {
        const targetFolder = args.folder.trim().toLowerCase();
        notes = notes.filter((n) => n.folder.toLowerCase() === targetFolder);
      }
      if (args.tag) {
        const targetTag = args.tag.trim().toLowerCase();
        notes = notes.filter((n) => n.tags.some((t) => String(t).toLowerCase() === targetTag));
      }
      if (args.pinnedOnly) {
        notes = notes.filter((n) => n.isPinned);
      }

      const limit = args.limit || 50;
      const totalMatched = notes.length;
      const sliced = notes.slice(0, limit);

      return formatToolSuccess(
        `Retrieved ${sliced.length} of ${totalMatched} accessible note(s).`,
        { totalMatched, returnedCount: sliced.length, notes: sliced }
      );
    })
  );

  server.registerTool(
    'search_notes',
    {
      title: 'Search Seyal Notes',
      description: 'Search accessible Seyal notes by keyword across title, content, folder, category, and tags.',
      inputSchema: {
        query: z.string().trim().min(1).max(200).describe('Search keywords'),
        workspace: z.enum(['personal', 'team', 'all']).optional().describe('Workspace scope (default all)'),
        teamId: z.string().optional().describe('Optional team workspace ID'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum matching notes to return (default 20)'),
      },
      annotations: { readOnlyHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:read');
      const apiQuery = {};
      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);
        apiQuery.teamId = teamId;
      } else if (args.workspace && args.workspace !== 'all') {
        apiQuery.space = args.workspace;
      }

      const res = await apiClient.request('GET', '/notes', auth, { query: apiQuery });
      const rawNotes = Array.isArray(res?.data) ? res.data : [];
      const needle = args.query.toLowerCase();

      const scored = [];
      for (const n of rawNotes) {
        const title = String(n.title || '');
        const plain = stripHtml(n.content || '');
        const folder = String(n.folder || '');
        const category = String(n.category || '');
        const tags = Array.isArray(n.tags) ? n.tags.map(String) : [];

        let score = 0;
        if (title.toLowerCase().includes(needle)) score += 10;
        if (tags.some((t) => t.toLowerCase().includes(needle))) score += 6;
        if (folder.toLowerCase().includes(needle) || category.toLowerCase().includes(needle)) score += 4;
        if (plain.toLowerCase().includes(needle)) score += 3;

        if (score > 0) {
          scored.push({
            score,
            note: sanitizeNote(n, { includeFullContent: false }),
          });
        }
      }

      scored.sort((a, b) => b.score - a.score);
      const limit = args.limit || 20;
      const matches = scored.slice(0, limit).map((item) => item.note);

      return formatToolSuccess(
        `Found ${scored.length} note(s) matching "${args.query}".`,
        { query: args.query, totalMatched: scored.length, notes: matches }
      );
    })
  );

  server.registerTool(
    'create_note',
    {
      title: 'Create Seyal Note',
      description: 'Create a new note in the user\'s personal space or an authorized team workspace.',
      inputSchema: {
        title: z.string().trim().min(1).max(200).describe('Note title'),
        content: z.string().max(100000).optional().describe('Note body content (plain text or HTML)'),
        folder: z.string().max(100).optional().describe('Optional folder name'),
        category: z.string().max(60).optional().describe('Optional category (default General)'),
        tags: z.array(z.string().max(40)).max(20).optional().describe('Optional tags'),
        isPinned: z.boolean().optional().describe('Pin note to top'),
        teamId: z.string().optional().describe('Optional team workspace ID to share with the team'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      if (args.teamId) {
        const teamId = assertValidId(args.teamId, 'teamId');
        await apiClient.assertTeamMember(auth, teamId);
      }

      const res = await apiClient.request('POST', '/notes', auth, {
        body: {
          title: args.title,
          content: args.content || '<p></p>',
          folder: args.folder || '',
          category: args.category || 'General',
          tags: args.tags || [],
          isPinned: Boolean(args.isPinned),
          ...(args.teamId ? { teamId: args.teamId } : {}),
        },
      });

      const note = sanitizeNote(res.data, { includeFullContent: true });
      return formatToolSuccess(`Created note "${note.title}" (ID: ${note.id}).`, { note });
    })
  );

  server.registerTool(
    'update_note',
    {
      title: 'Update Seyal Note',
      description: 'Update an existing note (title, content, folder, category, tags, or pinned state).',
      inputSchema: {
        noteId: z.string().describe('ID of the note to update'),
        title: z.string().trim().min(1).max(200).optional().describe('Updated note title'),
        content: z.string().max(100000).optional().describe('Updated note content'),
        folder: z.string().max(100).optional().describe('Updated folder'),
        category: z.string().max(60).optional().describe('Updated category'),
        tags: z.array(z.string().max(40)).max(20).optional().describe('Updated tags'),
        isPinned: z.boolean().optional().describe('Update pinned status'),
      },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const noteId = assertValidId(args.noteId, 'noteId');

      const body = {};
      if (args.title !== undefined) body.title = args.title;
      if (args.content !== undefined) body.content = args.content;
      if (args.folder !== undefined) body.folder = args.folder;
      if (args.category !== undefined) body.category = args.category;
      if (args.tags !== undefined) body.tags = args.tags;
      if (args.isPinned !== undefined) body.isPinned = args.isPinned;

      if (Object.keys(body).length === 0) {
        throw new ValidationError('Provide at least one field to update.');
      }

      const res = await apiClient.request('PUT', `/notes/${encodeURIComponent(noteId)}`, auth, { body });
      const note = sanitizeNote(res.data, { includeFullContent: true });
      return formatToolSuccess(`Updated note "${note.title}" (ID: ${note.id}).`, { note });
    })
  );

  server.registerTool(
    'delete_note',
    {
      title: 'Delete Seyal Note',
      description: 'Permanently delete a note you own or administer. Requires confirm: true.',
      inputSchema: {
        noteId: z.string().describe('ID of the note to delete'),
        confirm: z.boolean().optional().describe('Must be true to confirm permanent deletion'),
      },
      annotations: { destructiveHint: true },
    },
    withToolErrorHandling(async (args, extra) => {
      const auth = extractAuthenticatedUser(extra, 'seyal:write');
      const noteId = assertValidId(args.noteId, 'noteId');

      const existingRes = await apiClient.request('GET', `/notes/${encodeURIComponent(noteId)}`, auth);
      const existing = existingRes?.data;
      if (existing?.access && existing.access.canDelete === false) {
        throw new AuthorizationError('Only the note owner or team lead can delete this note.');
      }

      if (args.confirm !== true) {
        return formatConfirmationRequired('permanently deleting this note', {
          id: noteId,
          title: existing?.title || 'Untitled',
          workspace: existing?.team ? 'team' : 'personal',
        });
      }

      await apiClient.request('DELETE', `/notes/${encodeURIComponent(noteId)}`, auth);
      return formatToolSuccess(`Deleted note "${existing?.title || noteId}" (ID: ${noteId}).`, { deletedId: noteId });
    })
  );
}
