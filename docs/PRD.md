# knowledgeArchive: Product Requirements

> Capture anything. Understand it. Organize it. Connect it. Never lose it.
> **The user owns their knowledge. AI helps organize it; the user stays in control.**

## Problem
People find useful things all day: videos, repositories, articles, job tips, stock ideas, cars, songs, thoughts. Today these end up in bookmarks, screenshots, chat-to-self messages and notes apps, and are never found again.

## Users
Individuals who learn and collect continuously (developers, job seekers, self-directed learners, hobbyists) and want one place to keep and rediscover what they find.

## Core concepts
| Concept | Meaning |
|---|---|
| Resource | Anything saved: website, video, repo, article, post, note, idea, image, file, music, or a user-defined type. Keeps its original URL. |
| Source | Where it was found: Instagram, X, YouTube, LinkedIn, a friend… Detected from the link, editable, user-extendable. |
| Tools | Software or tools involved (Blender, Figma…). Optional, user-extendable. |
| Custom fields | Optional label/value pairs the user adds per item (Steps, Price, Deadline…). |
| Lens | How the map groups items: category, type, source, tool or tag, optionally combined (e.g. Tool → Category). The same item appears in every group it belongs to. |
| Category | User-owned hierarchy (unlimited depth). Starter set is a suggestion only. A resource can sit in many categories without being duplicated. |
| Connection | Typed link between two resources: related to, inspired by, parent of, part of, alternative to, depends on, follow-up to. Separate from the category tree, so the knowledge graph isn't forced into a strict tree. |
| Collection | Hand-picked set of resources that cuts across categories. |
| Inbox | Where every capture waits until the user approves where it goes. |
| AI proposal | Structured suggestion (title, summary, categories, tags, connections). Never applied without approval. |

## Experience principles
1. **Dashboard first.** Land on an overview, not a giant graph.
2. **Capture from anywhere** in two seconds (right rail on desktop, floating button and bottom sheet on mobile, ⌘K search).
3. **Human approval.** AI never silently changes approved knowledge.
4. **Local first.** Works offline. Sync is a background detail with a visible status.
5. **Honest UI.** No fabricated metadata, transcripts or AI answers. Unfinished features are labelled with their phase.

## Functional requirements (summary)
- **Dashboard:** totals (resources, categories, pending, connections), recently added, knowledge-map preview, category cards, pending review, revisit forgotten items, ask-your-knowledge panel, capture panel.
- **Capture:** URL (with type detection for YouTube, GitHub, articles, images, files), plain text (notes and `idea:`), files and screenshots. Duplicate URL detection. Graceful handling when metadata is unavailable; all fields stay editable.
- **Inbox:** edit title, description, tags and categories; approve; discard. Phase 3 adds AI proposals with per-field accept/reject and connection selection.
- **Resource detail:** title, type, URL, description, AI summary, tags, categories, connections, notes, attachments, dates. Actions: open original, copy URL, edit, delete, move, connect, add to collection, reminder.
- **Knowledge graph (XYFlow):** tree, graph and list views over the same data; lazy expansion; focus mode; search highlight; minimap; detail panel.
- **Search:** keyword search over titles, descriptions, notes, tags, categories and URLs, with filters. Semantic search via pgvector later.
- **Sync:** IndexedDB (Dexie) locally; PostgreSQL in the cloud; idempotent push/pull; conflicts preserved, never silently lost.
- **AI:** provider abstraction (Gemini and OpenAI), validated JSON output, explicit consent with a clear statement of what leaves the device.

## Non-functional
Responsive (desktop, tablet, touch-first mobile), dark and light themes, accessible labels and keyboard support, reduced-motion support, row-level ownership checks on every API call, no hardcoded secrets.

## Out of scope for v1
Team workspaces, public sharing, browser extension (scaffolded later in `apps/extension`).
