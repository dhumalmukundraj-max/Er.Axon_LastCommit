# Er.AXON – AI-Powered Transparent Windows Error Assistant

Er.AXON is a production-ready Windows desktop application built with **Electron, React, TypeScript, Tailwind CSS, Node.js (Express), Google Gemini AI, Supabase (PostgreSQL, Auth, Realtime), and Tesseract.js OCR**.

Designed for **Goa Buildathon 2027**, Er.AXON makes Windows troubleshooting calm, visual, safe, and approachable for both beginners and developers.

---

## Core Modules

1. **Error Mentor (No Login Required)**
   - Capture any Windows display or application window (`desktopCapturer`)
   - Upload existing screenshots (PNG/JPG/WebP)
   - Extract text via client-side **Tesseract.js OCR** with confidence feedback
   - Paste Windows error messages or stack traces manually
   - Structured **Google Gemini AI** diagnostics: Title, Category, Explanation, Possible Causes, Severity, Confidence, Recommended Solutions, Step-by-Step Instructions, Safe Commands (with explanations & safety badges), and Prevention Tips
   - Ask follow-up troubleshooting questions
   - Local conversation history persisted in `localStorage`
   - Never auto-executes commands or modifies system settings

2. **Transparent Floating Windows Overlay**
   - Always-on-top, draggable, frameless glassmorphic Electron overlay window
   - Adjustable transparency slider
   - Minimize / expand compact controls
   - Quick screenshot capture & instant Gemini diagnosis right over any Windows app
   - Global shortcuts:
     - `Ctrl + Shift + A` – Toggle floating overlay
     - `Ctrl + Shift + S` – Quick screenshot capture into Error Mentor

3. **AI Chat (Authentication Required)**
   - Shared **Google Gemini AI** service with a separate general-purpose coding/technical system instruction
   - Multiple persistent conversations stored in Supabase PostgreSQL
   - Create, rename, search, and delete conversations
   - Markdown rendering with syntax-highlighted code blocks and copy buttons
   - Image and code/log file attachments

4. **Team Collaboration (Authentication Required)**
   - Create teams with auto-generated unique invite codes (`AXON-XXXXXXXX`)
   - Join teams using invite codes
   - Real-time messaging powered by **Supabase Realtime**
   - Share syntax-highlighted code snippets and files (private Supabase Storage bucket)
   - Member roster with profiles, admin controls (regenerate invite code, remove members), and leave team
   - Strict Row Level Security (RLS) access control

---

## Project Structure

```
Er.Axon/
├── electron/                    # Electron main process, preload, capture, overlay
│   ├── main.ts
│   ├── preload.ts
│   ├── capture.ts
│   ├── overlay.ts
│   └── tsconfig.json
├── server/                      # Node.js Express REST API (protects Gemini API key)
│   └── src/
│       ├── index.ts
│       ├── config/env.ts
│       ├── middleware/          # Auth JWT verification & multer upload validation
│       ├── services/            # Shared Gemini AI service & Supabase helpers
│       └── routes/              # health, mentor (public), chat, groups, profile
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql  # Tables, indexes, triggers, RLS policies, Realtime, Storage
├── src/                         # React + TypeScript + Tailwind CSS frontend
│   ├── components/
│   │   ├── dashboard/
│   │   ├── mentor/
│   │   ├── chat/
│   │   ├── team/
│   │   ├── auth/
│   │   ├── overlay/
│   │   ├── settings/
│   │   ├── layout/
│   │   └── common/
│   ├── contexts/                # AuthContext, SettingsContext, ToastContext
│   ├── lib/                     # api.ts, supabase.ts, ocr.ts, storage.ts
│   └── types/
├── tests/                       # Vitest unit tests
├── electron-builder.yml         # Windows NSIS & portable x64 packaging
├── .env.example                 # Environment variable template
└── package.json
```

---

## Prerequisites

- **Node.js 18+** (tested on Node v26)
- **npm 9+**
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/app/apikey)
- **Supabase Project** from [supabase.com](https://supabase.com/) (required for Auth, AI Chat, and Team Collaboration; Error Mentor works without Supabase!)

---

## Setup Instructions

### 1. Install Dependencies
```powershell
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your real credentials:
```powershell
Copy-Item .env.example .env
```

| Variable | Side | Purpose |
|---|---|---|
| `PORT` | Server | REST API port (default `4000`) |
| `GEMINI_API_KEY` | Server Only | Google Gemini API key (NEVER prefix with `VITE_`) |
| `GEMINI_MODEL` | Server Only | Model name (default `gemini-2.5-flash`) |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_ANON_KEY` | Server | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Only | Used server-side for token verification & invite-code lookup |
| `VITE_API_URL` | Frontend | Backend API URL (`http://127.0.0.1:4000`) |
| `VITE_SUPABASE_URL` | Frontend | Public Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Public Supabase anon key |

### 3. Apply Supabase Database Migration
1. Open your Supabase Dashboard → **SQL Editor**.
2. Paste and run the entire contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
3. This creates:
   - Tables: `profiles`, `conversations`, `messages`, `groups`, `group_members`, `group_messages`, `attachments`
   - Automatic `handle_new_user` trigger creating a `profiles` row on signup
   - Row Level Security (RLS) policies on all tables
   - `supabase_realtime` publication for `group_messages` and `group_members`
   - Private `er-axon-files` Storage bucket with authenticated upload/read/delete policies

---

## Running in Development

Start the **REST API backend**, **Vite frontend**, and **Electron desktop app** together:
```powershell
npm run dev
```

Or run them separately:
```powershell
npm run dev:server     # Express API on http://127.0.0.1:4000
npm run dev:web        # Vite UI on http://127.0.0.1:5173
npm run dev:electron   # Electron desktop shell + transparent overlay
```

---

## Testing & Typechecking

```powershell
npm test           # Run Vitest unit tests
npm run typecheck  # Typecheck frontend, backend, and Electron
npm run build      # Production build (dist/, dist-server/, dist-electron/)
```

---

## Packaging as a Windows Desktop Executable (.exe)

Build both **NSIS Installer** and **Portable `.exe`** (x64):
```powershell
npm run package:win
```

Output installers are placed in `release/`:
- `Er.AXON-1.0.0-x64.exe` (NSIS installer with Desktop & Start Menu shortcuts)
- `Er.AXON-1.0.0-portable.exe` (Standalone portable executable)

---

## Security Design

- **No exposed AI keys:** `GEMINI_API_KEY` is only ever loaded by the Node.js backend (`server/src/config/env.ts`).
- **Safe command handling:** Er.AXON never auto-executes CMD/PowerShell commands or modifies the Windows registry. Every command displays a safety badge and plain-language explanation.
- **Sandboxed Electron windows:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, minimal typed `preload.ts` bridge.
- **Strict authorization & RLS:** AI Chat and Team Collaboration require valid Supabase JWTs on every backend endpoint and enforce database-level RLS policies.
- **Upload validation:** MIME type whitelist, extension check, filename sanitization, and 10 MB size cap via `multer`.
- **Rate limiting & headers:** `helmet` security headers and `express-rate-limit` on all API and AI routes.
