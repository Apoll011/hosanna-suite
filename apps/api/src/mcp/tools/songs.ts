// SPDX-License-Identifier: AGPL-3.0-only
import type { AuthInfo, McpServer } from "@modelcontextprotocol/server";
import { formatChordPro } from "@hosanna/chordpro/formatter";
import { z } from "zod";
import {
  errorResult,
  jsonResult,
  requireMcpContext,
  requirePermission,
  requireWriteEntitlement,
  songs as songService,
  timedToolResult,
} from "../context.js";
import {
  metadataFromChordPro,
  mirroredMetadataWarnings,
  songVersionSummaries,
  validateChordProContent,
} from "../lib/chordproGate.js";
import { clipContent, FULL_CONTENT_MAX, SEARCH_CONTENT_MAX } from "../lib/contentClip.js";
import { summarizeDiff } from "../lib/diff.js";
import { buildSongEditProposal } from "../lib/songProposal.js";
import { FOLDER_SONGS_MAX_LIMIT, listSongsInFolder } from "../lib/folderSongs.js";
import { withClientRequestId } from "../lib/idempotency.js";
import { keyCanonicalWarning } from "../lib/keyCanonical.js";
import { propagateVerseChords } from "../lib/propagateChords.js";
import { loadSong, ResourceAccessError } from "../lib/resourceAccess.js";
import { rankSongsByLyricRelevance, rankSongsByRelevance } from "../lib/searchRelevance.js";
import { findSongDuplicates } from "../lib/songDuplicates.js";
import { transposeChordProSource } from "../lib/transposeSource.js";

function extractKeyDirective(content: string): string | null {
  const m = content.match(/\{(?:key|k)\s*:\s*([^}]+)\}/i);
  return m?.[1]?.trim() ?? null;
}

export function serializeSong(song: {
  id: string;
  title: string;
  artist: string;
  content: string;
  path: string;
  tags: string[];
  folderId: string | null;
  song_number: number | null;
  updatedAt: Date;
  createdAt: Date;
}) {
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    content: song.content,
    path: song.path,
    tags: song.tags,
    folderId: song.folderId,
    song_number: song.song_number,
    updatedAt: song.updatedAt.toISOString(),
    createdAt: song.createdAt.toISOString(),
  };
}

export function registerSongTools(server: McpServer, authInfo?: AuthInfo): void {
  server.registerTool(
    "songs_search",
    {
      title: "Search songs",
      description:
        "Search the org library by title/artist/lyrics/tags (combined). Default sort=relevance (matchedField: title|artist|lyrics|tag). sort=title|artist|updatedAt keep alphabetical/date order. key is exact metadata key string. Default page=1, limit=20 (max 100).",
      inputSchema: z.object({
        search: z.string().optional().describe("Matches title, artist, lyrics content, and tags"),
        key: z.string().optional().describe("Exact key filter as stored (e.g. Db not C#)"),
        tag: z.string().optional(),
        folder: z.string().optional().describe("Folder id filter"),
        sort: z
          .enum(["relevance", "title", "artist", "updatedAt"])
          .optional()
          .default("relevance")
          .describe("Default relevance when search is set; title when search is empty"),
        page: z.number().int().positive().optional().default(1),
        limit: z.number().int().positive().max(100).optional().default(20),
        includeContent: z.boolean().optional().default(false),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.access");
        const useRelevance = args.sort === "relevance" && Boolean(args.search?.trim());
        let rankedSongs: Array<{
          song: Awaited<ReturnType<ReturnType<typeof songService>["list"]>>["songs"][number];
          matchedField?: "title" | "artist" | "lyrics" | "tag";
          score?: number;
        }>;
        let total: number;
        let page = args.page;
        let totalPages: number;

        if (useRelevance) {
          const allForRank = await songService(ctx).list({
            search: args.search,
            key: args.key,
            tag: args.tag,
            folder: args.folder,
            page: 1,
            limit: 100,
            sortBy: "title",
            sortOrder: "asc",
          });
          const ranked = rankSongsByRelevance(allForRank.songs, args.search);
          total = ranked.length;
          totalPages = Math.ceil(total / args.limit) || 1;
          const start = (page - 1) * args.limit;
          rankedSongs = ranked.slice(start, start + args.limit).map((r) => ({
            song: r.song,
            matchedField: r.matchedField,
            score: r.score,
          }));
        } else {
          const result = await songService(ctx).list({
            search: args.search,
            key: args.key,
            tag: args.tag,
            folder: args.folder,
            page: args.page,
            limit: args.limit,
            sortBy: args.sort === "artist" || args.sort === "updatedAt" ? args.sort : "title",
            sortOrder: "asc",
          });
          total = result.total;
          page = result.page;
          totalPages = result.totalPages;
          rankedSongs = result.songs.map((song) => ({ song }));
        }

        const nextPage = page < totalPages ? page + 1 : null;
        return jsonResult({
          total,
          page,
          totalPages,
          nextPage,
          sort: useRelevance ? "relevance" : args.sort === "relevance" ? "title" : args.sort,
          songs: rankedSongs.map(({ song: s, matchedField, score }) => {
            const base = serializeSong(s);
            const extra = {
              ...(matchedField ? { matchedField } : {}),
              ...(score != null ? { relevanceScore: score } : {}),
            };
            if (!args.includeContent) {
              const { content: _c, ...rest } = base;
              return {
                ...rest,
                ...extra,
                contentPreview: s.content.slice(0, 200),
              };
            }
            const clipped = clipContent(s.content, SEARCH_CONTENT_MAX);
            return {
              ...base,
              ...extra,
              content: clipped.content,
              truncated: clipped.truncated,
              contentLength: clipped.contentLength,
            };
          }),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_list_in_folder",
    {
      title: "List songs in a folder",
      description:
        'List the songs inside one folder (metadata only: id, title, artist, key, song_number, tags, path — no lyrics; use songs_get / songs_get_many for content). folderId from folders_list; omit/null/"root" = songs in no folder. recursive=true also includes nested subfolders (each song then carries folderName); with no folderId it means the whole library. Also returns the folder\'s direct subfolders. Default sort title asc, page=1, limit=50 (max 100).',
      inputSchema: z.object({
        folderId: z
          .string()
          .nullable()
          .optional()
          .describe('Folder id; null/"root"/omitted = library root'),
        recursive: z.boolean().optional().default(false),
        sortBy: z.enum(["title", "artist", "updatedAt", "song_number"]).optional().default("title"),
        sortOrder: z.enum(["asc", "desc"]).optional().default("asc"),
        page: z.number().int().positive().optional().default(1),
        limit: z.number().int().positive().max(FOLDER_SONGS_MAX_LIMIT).optional().default(50),
      }),
    },
    async (args) => {
      try {
        return jsonResult(await listSongsInFolder(requireMcpContext(authInfo), args));
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_search_lyrics",
    {
      title: "Search song lyrics (ignore chords)",
      description:
        'Search lyrics after stripping ChordPro chords and directives. Default sort=relevance (matchedField=lyrics). Query "Pois só Tu és o Deus eterno" matches "Pois [D9]só Tu és o [C#m]Deus eterno".',
      inputSchema: z.object({
        query: z.string().min(1).describe("Plain lyrics / phrase without chord markers"),
        folder: z.string().optional().describe("Folder id filter"),
        sort: z.enum(["relevance", "title"]).optional().default("relevance"),
        page: z.number().int().positive().optional().default(1),
        limit: z.number().int().positive().max(100).optional().default(20),
        includeContent: z.boolean().optional().default(false),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.access");
        const result = await songService(ctx).searchLyrics({
          query: args.query,
          folder: args.folder,
          page: 1,
          limit: 100,
        });
        const ranked =
          args.sort === "title"
            ? result.songs
                .slice()
                .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }))
                .map((song) => ({ song, matchedField: "lyrics" as const, score: 0 }))
            : rankSongsByLyricRelevance(result.songs, args.query);
        const total = ranked.length;
        const totalPages = Math.ceil(total / args.limit) || 1;
        const start = (args.page - 1) * args.limit;
        const pageSongs = ranked.slice(start, start + args.limit);
        const nextPage = args.page < totalPages ? args.page + 1 : null;
        return jsonResult({
          total,
          page: args.page,
          totalPages,
          nextPage,
          query: args.query,
          sort: args.sort,
          songs: pageSongs.map(({ song: s, matchedField, score }) => {
            const base = serializeSong(s);
            const extra = { matchedField, relevanceScore: score };
            if (!args.includeContent) {
              const { content: _c, ...rest } = base;
              return {
                ...rest,
                ...extra,
                contentPreview: s.content.slice(0, 200),
              };
            }
            const clipped = clipContent(s.content, SEARCH_CONTENT_MAX);
            return {
              ...base,
              ...extra,
              content: clipped.content,
              truncated: clipped.truncated,
              contentLength: clipped.contentLength,
            };
          }),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_get",
    {
      title: "Get song",
      description:
        "Retrieve a song by id, including full ChordPro content and its named versions (variants: id/name). Soft-deleted songs return code TRASHED (not NOT_FOUND); pass includeTrashed=true for a read-only trash view.",
      inputSchema: z.object({
        songId: z.string().uuid(),
        includeTrashed: z
          .boolean()
          .optional()
          .default(false)
          .describe("When true, return soft-deleted songs instead of TRASHED"),
      }),
    },
    async ({ songId, includeTrashed }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.access");
        const song = await loadSong(ctx, songId, { includeTrashed });
        const clipped = clipContent(song.content, FULL_CONTENT_MAX);
        const keyWarning = keyCanonicalWarning(extractKeyDirective(song.content));
        return jsonResult({
          song: {
            ...serializeSong(song),
            content: clipped.content,
            truncated: clipped.truncated,
            contentLength: clipped.contentLength,
            variants: songVersionSummaries(song.content),
            deleted: Boolean(song.deleted),
            purgeAt: song.purgeAt?.toISOString() ?? null,
          },
          validation: validateChordProContent(song.content),
          warnings: keyWarning ? [keyWarning] : [],
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_get_many",
    {
      title: "Get many songs",
      description:
        "Batch-fetch up to 20 songs by id. Separates missing into trashed[], notFound[], forbidden[] (missing[] kept as union for compatibility). Set includeContent=false for metadata-only.",
      inputSchema: z.object({
        songIds: z.array(z.string().uuid()).min(1).max(20),
        includeContent: z.boolean().optional().default(true),
        includeTrashed: z.boolean().optional().default(false),
      }),
    },
    async ({ songIds, includeContent, includeTrashed }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.access");
        const songs = [];
        const missing: string[] = [];
        const trashed: string[] = [];
        const notFound: string[] = [];
        const forbidden: string[] = [];
        for (const id of songIds) {
          try {
            const song = await loadSong(ctx, id, { includeTrashed });
            if (!includeContent) {
              const { content: _c, ...rest } = serializeSong(song);
              songs.push({
                ...rest,
                deleted: Boolean(song.deleted),
                contentPreview: song.content.slice(0, 200),
              });
            } else {
              const clipped = clipContent(song.content, FULL_CONTENT_MAX);
              songs.push({
                ...serializeSong(song),
                deleted: Boolean(song.deleted),
                content: clipped.content,
                truncated: clipped.truncated,
                contentLength: clipped.contentLength,
                variants: songVersionSummaries(song.content),
              });
            }
          } catch (err) {
            if (err instanceof ResourceAccessError && err.canonicalCode === "TRASHED") {
              trashed.push(id);
              missing.push(id);
            } else if (err instanceof ResourceAccessError && err.canonicalCode === "NOT_FOUND") {
              notFound.push(id);
              missing.push(id);
            } else {
              const msg = err instanceof Error ? err.message.toLowerCase() : "";
              if (msg.includes("permission") || msg.includes("forbidden")) {
                forbidden.push(id);
              } else {
                notFound.push(id);
              }
              missing.push(id);
            }
          }
        }
        return jsonResult({
          songs,
          missing,
          trashed,
          notFound,
          forbidden,
          count: songs.length,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_find_duplicates",
    {
      title: "Find duplicate songs",
      description:
        "Read-only scan for likely duplicate songs using distinctive title tokens, lyrics, chord progressions, artist, and song/CCLI numbers. Returns score, confidence (likely/possible/weak), reasons, and per-signal breakdown. Does not invent or merge content.",
      inputSchema: z.object({
        minScore: z.number().min(0.5).max(1).optional().default(0.72),
        limit: z.number().int().positive().max(100).optional().default(50),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.access");
        const rows = await ctx.db.song.findMany({
          where: { deleted: false },
          select: {
            id: true,
            title: true,
            artist: true,
            content: true,
            song_number: true,
            ccliSongNumber: true,
          },
          take: 400,
          orderBy: { title: "asc" },
        });
        const { pairs, scanned } = findSongDuplicates(rows, {
          minScore: args.minScore,
          limit: args.limit,
        });
        return jsonResult({
          pairs,
          scanned,
          totalInSample: rows.length,
          hint: "Read-only. Confirm with the user before deleting or merging — never invent lyrics.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_validate_many",
    {
      title: "Validate many songs",
      description:
        "Batch ChordPro + mirrored-metadata validation for up to 20 song ids. Does not save.",
      inputSchema: z.object({
        songIds: z.array(z.string().uuid()).min(1).max(20),
      }),
    },
    async ({ songIds }) =>
      timedToolResult("songs_validate_many", async () => {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.access");
        const results: Array<{
          songId: string;
          title?: string;
          ok: boolean;
          missing?: boolean;
          validation?: unknown;
          metadataWarnings?: string[];
        }> = [];
        for (const id of songIds) {
          try {
            const song = await songService(ctx).getById(id);
            const validation = validateChordProContent(song.content);
            const metadataWarnings = mirroredMetadataWarnings({
              title: song.title,
              artist: song.artist,
              song_number: song.song_number,
              content: song.content,
            });
            results.push({
              songId: id,
              title: song.title,
              ok: validation.ok && metadataWarnings.length === 0,
              validation,
              metadataWarnings,
            });
          } catch {
            results.push({ songId: id, ok: false, missing: true });
          }
        }
        return {
          results,
          okCount: results.filter((r) => r.ok).length,
          failCount: results.filter((r) => !r.ok).length,
        };
      }),
  );

  server.registerTool(
    "songs_create_draft",
    {
      title: "Create song draft",
      description:
        "Build and validate a new song proposal without saving. Present to the user before songs_save.",
      inputSchema: z.object({
        title: z.string().min(1),
        artist: z.string().optional(),
        content: z.string().optional(),
        folderId: z.string().uuid().nullable().optional(),
        tags: z.array(z.string()).optional(),
        song_number: z.number().positive().nullable().optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.create");
        const content =
          args.content?.trim() ||
          `{title: ${args.title}}\n{artist: ${args.artist || "Unknown"}}\n{key: G}\n\n`;
        const meta = metadataFromChordPro(content);
        const validation = validateChordProContent(content);
        const proposal = {
          title: args.title || meta.title || "Untitled",
          artist: args.artist ?? meta.artist ?? "Unknown",
          content,
          folderId: args.folderId ?? null,
          tags: args.tags ?? [],
          song_number: args.song_number ?? meta.song_number ?? null,
        };
        const metadataWarnings = mirroredMetadataWarnings({
          title: proposal.title,
          artist: proposal.artist,
          song_number: proposal.song_number,
          content,
        });
        return jsonResult({
          status: "draft",
          proposal,
          validation: {
            ...validation,
            ok: validation.ok && metadataWarnings.length === 0,
            metadataWarnings,
          },
          next: "Not persisted. Call songs_save mode=create after user approval. Never describe a draft as a saved song.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_propose_edit",
    {
      title: "Propose song edit",
      description:
        "Load a song, apply content/metadata changes, validate, and return a diff proposal (not saved).",
      inputSchema: z.object({
        songId: z.string().uuid(),
        content: z.string().optional(),
        title: z.string().optional(),
        artist: z.string().optional(),
        tags: z.array(z.string()).optional(),
        folderId: z.string().uuid().nullable().optional(),
        song_number: z.number().positive().nullable().optional(),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.update");
        const current = await songService(ctx).getById(args.songId);
        const result = buildSongEditProposal(current, args);
        if (!result.ok) {
          return jsonResult(
            {
              error: true,
              code: "validation_error",
              canonicalCode: "VALIDATION_ERROR",
              message: result.message,
              retryable: false,
              conflicts: result.conflicts,
              hint: "Align the conflicting metadata arguments with the ChordPro directives, or omit one of them.",
            },
            true,
          );
        }
        return jsonResult({
          proposal: result.proposal,
          validation: result.validation,
          diff: result.diff,
          next: "Call songs_save with mode=update after user approval.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_propose_fix",
    {
      title: "Propose song fix",
      description:
        "Lint/format an existing song and propose corrections without inventing lyrics. Does not save. Studio stages Accept/Decline.",
      inputSchema: z.object({
        songId: z.string().uuid(),
        applyFormat: z.boolean().optional().default(true),
      }),
    },
    async ({ songId, applyFormat }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.update");
        const current = await songService(ctx).getById(songId);
        const before = validateChordProContent(current.content);
        let proposed = current.content;
        let formatChanges: unknown[] = [];
        if (applyFormat) {
          const formatted = formatChordPro(current.content, {
            expandDirectiveAliases: true,
            normalizeNotationAliases: true,
          });
          proposed = formatted.content;
          formatChanges = formatted.changes;
        }
        const after = validateChordProContent(proposed);
        return jsonResult({
          songId,
          issuesBefore: {
            diagnostics: before.diagnostics,
            parseErrors: before.parseErrors,
          },
          proposal: {
            id: current.id,
            title: current.title,
            artist: current.artist,
            content: proposed,
            tags: current.tags,
            folderId: current.folderId,
            song_number: current.song_number,
            updatedAt: current.updatedAt.toISOString(),
          },
          formatChanges,
          validation: after,
          diff: summarizeDiff(current.content, proposed),
          notes: [
            "Do not invent missing lyrics or chords.",
            "In Studio, Accept in the editor then user Save; songs_save only if asked to persist via MCP.",
          ],
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_propose_transpose",
    {
      title: "Propose transpose",
      description:
        "One-shot: load song, source-preserving transpose, return staged proposal + diff. Pass exactly one of toKey or semitones.",
      inputSchema: z
        .object({
          songId: z.string().uuid(),
          toKey: z.string().optional().describe("Target key, e.g. D or Bb"),
          semitones: z.number().int().optional().describe("Signed semitone shift, e.g. 2 or -5"),
        })
        .superRefine((v, ctx) => {
          const hasKey = v.toKey != null && String(v.toKey).trim() !== "";
          const hasSemi = v.semitones != null;
          if (hasKey === hasSemi) {
            ctx.addIssue({
              code: "custom",
              message: "Provide exactly one of toKey or semitones",
            });
          }
        }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.update");
        const current = await songService(ctx).getById(args.songId);
        const result =
          args.toKey != null && String(args.toKey).trim() !== ""
            ? transposeChordProSource(current.content, { toKey: args.toKey })
            : transposeChordProSource(current.content, {
                semitones: args.semitones ?? 0,
              });
        return jsonResult({
          proposal: {
            id: current.id,
            title: current.title,
            artist: current.artist,
            content: result.content,
            tags: current.tags,
            folderId: current.folderId,
            song_number: current.song_number,
            updatedAt: current.updatedAt.toISOString(),
          },
          transpose: result,
          validation: validateChordProContent(result.content),
          diff: summarizeDiff(current.content, result.content),
          next: "Studio stages Accept/Decline; songs_save only after explicit persist request.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_draft_propagate_chords",
    {
      title: "Draft propagate chords",
      description:
        "Copy chords from the first chorded verse onto later verses (anchored to words/syllables; lines that already have chords are untouched). Returns a DRAFT, not a proposal: read `review` (lines marked `check` need fixing) and `skipped`, correct the draft yourself, then submit the final content with songs_propose_edit.",
      inputSchema: z.object({ songId: z.string().uuid() }),
    },
    async ({ songId }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.update");
        const current = await songService(ctx).getById(songId);
        const { content: draftContent, ...report } = propagateVerseChords(current.content);
        return jsonResult({
          draft: {
            id: current.id,
            title: current.title,
            artist: current.artist,
            content: draftContent,
            updatedAt: current.updatedAt.toISOString(),
          },
          ...report,
          validation: validateChordProContent(draftContent),
          diff: summarizeDiff(current.content, draftContent),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_save",
    {
      title: "Save song",
      description:
        "Persist a validated song create or update after explicit user approval (MCP hosts). Studio users usually Accept in the editor then Save there.",
      inputSchema: z.object({
        mode: z.enum(["create", "update"]),
        songId: z.string().uuid().optional(),
        updatedAt: z
          .string()
          .optional()
          .describe("ISO timestamp for optimistic concurrency on update"),
        title: z.string().min(1),
        artist: z.string().optional(),
        content: z.string(),
        folderId: z.string().uuid().nullable().optional(),
        tags: z.array(z.string()).optional(),
        song_number: z.number().positive().nullable().optional(),
        allowInvalid: z
          .boolean()
          .optional()
          .default(false)
          .describe("Allow save despite ChordPro lint errors"),
        clientRequestId: z.string().optional().describe("Idempotency key to dedupe retries"),
      }),
    },
    async (args) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requireWriteEntitlement(ctx);
        const { clientRequestId, ...payload } = args;
        return await withClientRequestId(
          ctx.orgId,
          clientRequestId,
          async () => {
            const validation = validateChordProContent(args.content);
            const metadataWarnings = mirroredMetadataWarnings({
              title: args.title,
              artist: args.artist,
              song_number: args.song_number,
              content: args.content,
            });
            if ((!validation.ok || metadataWarnings.length > 0) && !args.allowInvalid) {
              return jsonResult(
                {
                  error: true,
                  code: "validation_error",
                  canonicalCode: "VALIDATION_ERROR",
                  message:
                    metadataWarnings.length > 0
                      ? "Database metadata does not match ChordPro directives"
                      : "ChordPro validation failed",
                  retryable: false,
                  validation: { ...validation, metadataWarnings },
                  hint:
                    metadataWarnings.length > 0
                      ? "Align title/artist/song_number with ChordPro (or set allowInvalid=true after user confirmation)."
                      : "Fix issues or set allowInvalid=true after user confirmation.",
                },
                true,
              );
            }

            const keyWarning = keyCanonicalWarning(extractKeyDirective(args.content));
            const keyWarnings = keyWarning ? [keyWarning] : [];

            if (args.mode === "create") {
              requirePermission(ctx, "song.create");
              const created = await songService(ctx).create({
                title: args.title,
                artist: args.artist,
                content: args.content,
                folderId: args.folderId,
                tags: args.tags,
                song_number: args.song_number,
              });
              return jsonResult({
                status: "saved",
                saved: true,
                song: serializeSong(created),
                validation: { ...validation, metadataWarnings },
                warnings: keyWarnings,
              });
            }

            requirePermission(ctx, "song.update");
            if (!args.songId || !args.updatedAt) {
              return jsonResult(
                {
                  error: true,
                  code: "validation_error",
                  message: "songId and updatedAt are required for update",
                  retryable: false,
                },
                true,
              );
            }
            try {
              const updated = await songService(ctx).update(args.songId, new Date(args.updatedAt), {
                title: args.title,
                artist: args.artist,
                content: args.content,
                folderId: args.folderId,
                tags: args.tags,
                song_number: args.song_number,
              });
              return jsonResult({
                status: "saved",
                saved: true,
                song: serializeSong(updated),
                validation: { ...validation, metadataWarnings },
                warnings: keyWarnings,
              });
            } catch (error) {
              let current: unknown;
              try {
                current = serializeSong(await songService(ctx).getById(args.songId));
              } catch {
                /* ignore */
              }
              return errorResult(error, { current, field: "updatedAt" });
            }
          },
          payload,
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_move",
    {
      title: "Move song",
      description: "Move a song to another folder (or root). Requires updatedAt.",
      inputSchema: z.object({
        songId: z.string().uuid(),
        updatedAt: z.string(),
        folderId: z.string().uuid().nullable(),
      }),
    },
    async ({ songId, updatedAt, folderId }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.update");
        requireWriteEntitlement(ctx);
        try {
          const moved = await songService(ctx).move(songId, new Date(updatedAt), folderId);
          return jsonResult({
            moved: true,
            song: serializeSong(moved),
          });
        } catch (error) {
          let current: unknown;
          try {
            current = serializeSong(await songService(ctx).getById(songId));
          } catch {
            /* ignore */
          }
          return errorResult(error, { current, field: "updatedAt" });
        }
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_delete",
    {
      title: "Delete song",
      description:
        "Soft-delete a song (moves to trash). Requires explicit user confirmation before calling.",
      inputSchema: z.object({
        songId: z.string().uuid(),
      }),
    },
    async ({ songId }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.delete");
        requireWriteEntitlement(ctx);
        await songService(ctx).delete(songId);
        return jsonResult({ deleted: true, songId });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "songs_restore",
    {
      title: "Restore song",
      description: "Restore a soft-deleted song from trash.",
      inputSchema: z.object({ songId: z.string().uuid() }),
    },
    async ({ songId }) => {
      try {
        const ctx = requireMcpContext(authInfo);
        requirePermission(ctx, "song.update");
        requireWriteEntitlement(ctx);
        const song = await songService(ctx).restore(songId);
        return jsonResult({
          restored: true,
          song: song ? serializeSong(song as never) : { id: songId },
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );
}
