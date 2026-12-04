# QueryCraft AI

An AI-powered Natural Language to MongoDB Query Engine that lets developers and analysts query MongoDB databases in plain English—with live schema inspection, strict read-only query validation, explicit query preview before execution, and a dark SaaS developer dashboard.

---

## 1. Project Introduction

**QueryCraft AI** translates natural-language questions into structured MongoDB queries (`find`, `countDocuments`, and `aggregate`), validates every generated query against the live database schema and a strict security allowlist, and executes them safely against a session-scoped MongoDB connection.

## 2. Problem Statement

Writing MongoDB queries and multi-stage aggregation pipelines manually requires deep familiarity with collection schemas, field types, and MongoDB operator syntax. Non-technical teammates and busy developers often spend unnecessary time constructing or debugging queries, while naive LLM-to-database tools risk destructive operations, NoSQL injection, unbounded scans, and credential leaks. QueryCraft AI solves this by combining schema-aware LLM generation with a defense-in-depth validation and execution engine.

## 3. Key Features

- **Session-Scoped Database Connection:** Connect and disconnect any MongoDB database (`mongodb://` or `mongodb+srv://`) per browser session using server-generated cryptographic `HttpOnly` cookies, with SSRF/DNS-pinning protection and credential masking.
- **Database Schema Explorer:** Inspect available collections, approximate document counts, recursively inferred field paths/types, and sample documents.
- **Natural Language Query Generation:** Provider-independent AI service (`aiService.js`) defaulting to Google Gemini (`gemini-3.8-flash` via `@google/genai`) with structured JSON output, human-readable explanations, and ambiguity clarification.
- **Query Preview & Explicit Execution:** Displays the original prompt, selected collection, operation type, validation status, generated JSON query, and AI explanation before the user explicitly clicks **Execute Query**.
- **Strict Read-Only Validation & Safety:** Allowlist-only validation for operations, operators, aggregation stages, and expressions; `$lookup` source/destination & nested pipeline validation; ReDoS regex protection; integer `1–100` limit enforcement with trailing `$limit: 100` on aggregations; and `maxTimeMS` timeouts.
- **Dynamic Results Dashboard:** Auto-generated columns for `find`, `countDocuments`, and `aggregate` results, expandable per-row JSON inspector, execution timing, and bounded pagination.
- **Session-Scoped Query History & Dashboard Stats:** Persistent query history stored in the app's internal MongoDB (with bounded in-memory fallback when `MONGODB_URI` is unset), per-session isolation, and one-click query reuse.

## 4. Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, React Router v7, Axios, Lucide React
- **Backend:** Node.js, Express.js, MongoDB Native Driver (`mongodb`), `express-rate-limit`, `cookie-parser`, `cors`, `dotenv`
- **AI Integration:** `@google/genai` (Google Gemini Interactions API) + OpenAI-compatible REST adapter
- **Testing:** Node.js built-in test runner (`node:test`)

## 5. System Architecture

```text
React + Vite Client (localhost:5173)
  │  (HttpOnly qc_sid cookie, Axios /api proxy)
  ▼
Express REST API (localhost:5000)
  ├── sessionMiddleware (256-bit cryptographic qc_sid)
  ├── rateLimiter (API & Query limiters)
  ├── /api/database/*
  │     ├── uriValidator (SSRF & DNS-pinning lookup)
  │     └── schemaService (collection & field/type inference)
  └── /api/query/*
        ├── aiService (provider-independent LLM JSON generation)
        ├── queryValidator (strict allowlists, schema checks, <= 100 cap)
        ├── queryExecutor (maxTimeMS, bounded pagination)
        └── queryHistoryModel (session-scoped AppDB history)
```

## 6. Project Directory Structure

```text
QueryCraft-AI/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ConnectionModal.jsx
│   │   │   ├── Layout.jsx
│   │   │   ├── ResultsDashboard.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   └── TopNav.jsx
│   │   ├── context/
│   │   │   └── ConnectionContext.jsx
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx
│   │   │   ├── QueryEditor.jsx
│   │   │   ├── QueryHistory.jsx
│   │   │   ├── SchemaExplorer.jsx
│   │   │   └── Settings.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── connectionController.js
│   │   ├── queryController.js
│   │   └── schemaController.js
│   ├── middleware/
│   │   ├── errorHandler.js
│   │   ├── rateLimiter.js
│   │   └── sessionMiddleware.js
│   ├── models/
│   │   └── queryHistoryModel.js
│   ├── routes/
│   │   ├── connectionRoutes.js
│   │   ├── queryRoutes.js
│   │   └── schemaRoutes.js
│   ├── services/
│   │   ├── aiService.js
│   │   ├── queryExecutor.js
│   │   ├── queryValidator.js
│   │   └── schemaService.js
│   ├── tests/
│   │   ├── queryHistory.test.js
│   │   └── queryValidator.test.js
│   ├── utils/
│   │   ├── seed.js
│   │   └── uriValidator.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── .gitignore
```

## 7. Installation Instructions

```bash
# Clone the repository
git clone https://github.com/Lost-From-Light110/QueryCraft-AI.git
cd QueryCraft-AI

# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../client
npm install
```

## 8. Environment Configuration

Copy `server/.env.example` to `server/.env` and configure the variables:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Application Internal Database (for persistent Query History)
MONGODB_URI=mongodb://localhost:27017/querycraft_app

# Security & Session Configuration
ALLOW_LOCAL_MONGODB=true
SESSION_TTL_MS=1800000
QUERY_MAX_LIMIT=100
QUERY_MAX_TIME_MS=5000

# LLM Provider Configuration (Provider-Independent)
LLM_PROVIDER=gemini
LLM_API_KEY=your_llm_api_key_here
LLM_MODEL=gemini-3.8-flash
```

## 9. Database Setup

To populate a sample database (`users`, `orders`, `products`) for demonstration:

```bash
cd server
npm run seed
```

By default, `seed.js` targets `mongodb://localhost:27017` (`querycraft_sample`). You can override this with `SEED_MONGODB_URI` and `SEED_DB_NAME` environment variables.

## 10. Running Instructions

Start the backend and frontend in separate terminals:

```bash
# Terminal 1: Backend
cd server
npm run dev

# Terminal 2: Frontend
cd client
npm run dev
```

Open **http://localhost:5173** in your browser.

To run automated backend tests and verify the frontend production build:

```bash
# Backend unit tests
cd server
npm test

# Frontend production build
cd client
npm run build
```

## 11. API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check and AppDB status |
| `GET` | `/api/database/status` | Session target DB & AppDB connection status |
| `POST` | `/api/database/connect` | Validate URI/DB name and connect session target DB |
| `POST` | `/api/database/disconnect` | Close and remove session target DB connection |
| `GET` | `/api/database/collections` | List collections and approximate counts |
| `GET` | `/api/database/schema/:collection` | Inspect fields, inferred types, and sample docs |
| `POST` | `/api/query/generate` | Generate structured MongoDB query + explanation + validation |
| `POST` | `/api/query/validate` | Validate a structured query against schema & allowlists |
| `POST` | `/api/query/execute` | Re-validate and execute query with `maxTimeMS` & pagination |
| `GET` | `/api/query/history` | Get session-scoped query history and statistics |
| `GET` | `/api/query/history/:id` | Get a single session-scoped query history item |

## 12. Example Natural-Language Queries

- `"Find all users older than 25."`
- `"Show the five most recent orders."`
- `"Find customers who have spent more than 10000."`
- `"Count the number of users in each city."`
- `"Find products with stock below 10."`
- `"Show the average order value."`
- `"Find users who registered in the last 7 days."`

## 13. Security Considerations

- **Session Isolation:** Server-generated 256-bit cryptographic `qc_sid` `HttpOnly` cookies isolate target database connections and query history per session. Client-supplied session headers are ignored.
- **SSRF & DNS Pinning:** `uriValidator.js` blocks cloud metadata/link-local IPs (`169.254.0.0/16`, `0.0.0.0`), gates private/loopback ranges behind `ALLOW_LOCAL_MONGODB`, resolves `mongodb+srv://` SRV records, fails closed on DNS errors, and pins validated IP addresses to `MongoClient` via a custom `lookup` hook.
- **Credential Hygiene:** Connection strings and passwords are never returned to the frontend, never stored in `localStorage` or Query History, and always masked in logs/errors.
- **Read-Only Query Enforcement:** Only `find`, `countDocuments`, and `aggregate` are allowed. Write commands, `$where`, `$function`, `$accumulator`, `$expr`, `$out`, and `$merge` are rejected.
- **Bounded Execution:** Limits are validated as integers `1–100`, expanding aggregation pipelines receive a trailing `{ $limit: 100 }`, pagination cannot bypass the 100-document cap, dangerous ReDoS regexes are rejected, and `maxTimeMS` is enforced on every query.

## 14. Screenshots

<img width="1919" height="901" alt="Screenshot 2026-12-04 192532" src="https://github.com/user-attachments/assets/5669dfd5-694e-493e-b9d0-0bfc8d175aeb" />
<img width="1919" height="904" alt="Screenshot 2026-12-04 192543" src="https://github.com/user-attachments/assets/fbcfc304-ecd7-4bf9-9c97-708d90860815" />
<img width="1919" height="901" alt="Screenshot 2026-12-04 192551" src="https://github.com/user-attachments/assets/42295f17-c8c1-4971-bc57-54f17c341cd4" />
<img width="1919" height="897" alt="Screenshot 2026-12-04 192600" src="https://github.com/user-attachments/assets/403e112e-4f2d-42a4-91a2-a42665ff0150" />
<img width="1919" height="896" alt="Screenshot 2026-12-04 192610" src="https://github.com/user-attachments/assets/27a8ecd4-f246-40b4-a238-177075fe656e" />


## 15. Future Improvements

- Multi-turn conversational query refinement in the Query Editor.
- Export query results to CSV/JSON files.
- Saved query bookmarks and shareable read-only query templates.
- Role-based authentication for multi-user team deployments.
