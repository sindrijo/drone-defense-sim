# Spec: Project Story Mode — Git Timeline + Chat Playback

## Context

DroneWall was built in a single intensive session — 48 commits over ~2 days, with 15 Claude Code conversation transcripts (3,344 lines) capturing every decision. The goal is a **"making-of" presentation mode** that lets viewers watch the project evolve commit-by-commit while seeing the human-AI conversation that drove each change.

The main app stays untouched at its default route. Story mode is a separate full-page experience activated via URL parameter.

---

## Architecture Overview

```
/?story          → Story mode (full-page overlay, timeline + chat)
/                → Normal app (unchanged)
```

Story mode is a **decorator layer** — it renders the normal app dimmed/blurred in the background (or in an iframe) and overlays the timeline UI on top. The app itself doesn't know about story mode; all story logic lives in dedicated components.

### Data Pipeline (build-time)

```
scripts/generate-timeline-data.js    ← Node script, runs at prebuild
  ├─ reads: git log (commit hashes, messages, dates, diffs summary)
  ├─ reads: .claude/projects/.../*.jsonl (session transcripts)
  ├─ correlates commits ↔ messages by timestamp
  └─ writes: src/lib/timeline-data.json
```

**Why build-time?** The `.jsonl` transcripts live outside the source tree (in `.claude/`) and git log requires a repo. Neither is available at runtime in production. Pre-generating a single JSON file keeps the runtime simple and the bundle small.

### Component Tree

```
App.svelte
  ├─ (existing app layout — unchanged)
  └─ {#if storyMode}
       <StoryOverlay>
         <TimelineSlider />        ← Horizontal commit scrubber
         <CommitCard />             ← Current commit info
         <ChatTicker />             ← Bottom strip with chat bubbles
       </StoryOverlay>
     {/if}
```

---

## Data Schema

### `src/lib/timeline-data.json`

```json
{
  "commits": [
    {
      "hash": "69c2790",
      "message": "chore: initial commit",
      "date": "2026-02-12T22:14:25+01:00",
      "type": "chore",
      "filesChanged": 5,
      "insertions": 420,
      "deletions": 0
    }
  ],
  "messages": [
    {
      "id": "uuid",
      "sessionId": "067c817f-...",
      "timestamp": "2026-02-13T01:05:31.721Z",
      "role": "user",
      "text": "Make the histogram bars green instead of amber",
      "tools": []
    },
    {
      "id": "uuid",
      "sessionId": "067c817f-...",
      "timestamp": "2026-02-13T01:05:48.000Z",
      "role": "assistant",
      "text": "I'll update the histogram bar colors...",
      "tools": ["Edit", "Read"]
    }
  ],
  "sessions": [
    {
      "id": "067c817f-...",
      "slug": "cheerful-twirling-pearl",
      "startTime": "2026-02-13T01:05:31.721Z",
      "messageCount": 40
    }
  ]
}
```

### Extraction Rules

From `.jsonl` transcripts:
- **Include**: lines where `type === "user"` or `type === "assistant"`
- **Skip**: `type === "progress"`, `"system"`, `"custom-title"`, `"file-history-snapshot"`
- **User messages**: Extract `.message.content[].text` where `block.type === "text"`. Skip `tool_result` blocks (those are system responses to tool calls, not human speech).
- **Assistant messages**: Extract text blocks and list tool names used. Thinking blocks are excluded. Messages with *only* tool calls and no text get a generated summary like *"[Read 3 files, edited App.svelte]"*.
- **Abbreviation**: Assistant text is truncated/summarized for the ticker (first ~120 chars + "..."). Full text available on expand.

### Commit ↔ Message Correlation

Commits and messages both have timestamps. The script assigns each commit a **window** of messages: all messages between the previous commit's timestamp and this commit's timestamp. This creates a natural "here's the conversation that led to this commit" grouping.

---

## Components

### `StoryOverlay.svelte`
- Full-viewport overlay with semi-transparent dark backdrop
- Contains the timeline slider (top), commit card (center), and chat ticker (bottom)
- Close button / Escape key returns to normal app
- Manages playback state: `currentIndex`, `playing`, `speed`

### `TimelineSlider.svelte`
- Horizontal bar spanning the viewport width
- One dot per commit, color-coded by type (feat=green, fix=red, style=blue, etc.)
- Draggable scrubber thumb
- Current position highlighted with a vertical marker
- Commit message shown as tooltip on hover
- Click a dot to jump to that commit

### `CommitCard.svelte`
- Floating card showing the current commit's details:
  - Commit type badge (feat/fix/style/etc.)
  - Full commit message
  - Date/time
  - Files changed / insertions / deletions
- Animates in/out when commit changes

### `ChatTicker.svelte`
- Fixed strip at the bottom of the viewport
- Shows message bubbles for the current commit's conversation window
- Human messages: left-aligned, one style
- AI messages: right-aligned, different style (abbreviated by default)
- Auto-scrolls during playback
- Click a bubble to expand full text

### Autoplay Behavior
- Play/pause button on the timeline
- Speed control (1x, 2x, 4x)
- During playback:
  1. Chat messages for current commit appear one by one (typing effect optional)
  2. Once all messages shown, advance to next commit
  3. Brief pause between commits
- Pause on user interaction (click/drag), resume on play

---

## Activation

- **URL**: `?story` — activates story mode on load
- **Debug panel**: Add a "Story" button alongside the theme buttons
- **Keyboard**: `Escape` exits story mode
- **State**: `storyMode` reactive flag in `App.svelte`, similar to `debug`/`currentTheme` pattern

---

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `scripts/generate-timeline-data.js` | Create | Build-time data extraction |
| `src/lib/timeline-data.json` | Generated | Bundled timeline data |
| `src/components/StoryOverlay.svelte` | Create | Main story mode container |
| `src/components/TimelineSlider.svelte` | Create | Commit timeline scrubber |
| `src/components/CommitCard.svelte` | Create | Commit detail card |
| `src/components/ChatTicker.svelte` | Create | Chat bubble strip |
| `src/App.svelte` | Modify | Add `?story` param, render StoryOverlay |
| `package.json` | Modify | Add `prebuild` script |

---

## v2 Ideas (future, out of scope for v1)

- **iframe app snapshots**: Pre-build the app at milestone commits, embed historical versions in iframes behind the overlay so the user sees the app evolving visually
- **`history/chat.txt` integration**: Interleave the pre-project design conversation as a "prologue" before the coding sessions begin
- **Live diff view**: Show syntax-highlighted diffs when clicking commits
- **Restore sim state**: Extract simulation params from each commit and let viewers run the sim as it was at that point
- **Shareable deep links**: `?story&commit=6b2a60e` to link to a specific moment
- **Narration**: Text-to-speech for autoplay (the chat messages *are* the narration)
- **Session boundaries**: Visual markers when a new Claude Code session begins

---

## Verification (v1)

1. `bun run build` succeeds (prebuild script generates timeline-data.json)
2. `/` loads normal app, no story mode artifacts visible
3. `/?story` opens story mode overlay
4. Timeline shows 48 commit dots in chronological order
5. Clicking a commit shows its card + associated chat messages
6. Autoplay advances through commits with chat bubbles appearing
7. Escape / close button returns to normal app
8. `?story` works alongside other params: `?story&debug&theme=phosphor`
