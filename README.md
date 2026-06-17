---

## 🧭 How Navigation Links Are Detected

Navigation detection is done in `backend/crawler.py` using the `extract_nav_links()` function.

**Strategy (Priority Order):**

1. **CSS Selectors** — The following are tried in order, first match wins:
   - `<nav>` tag
   - `header nav`
   - `[role="navigation"]`
   - `#nav`, `#navigation`, `#main-nav`, `#primary-nav`
   - `.nav`, `.navigation`, `.main-nav`, `.navbar`, `.site-nav`

2. **Header fallback** — If no nav found, look inside `<header>` tag

3. **Full page fallback** — If still nothing, take first links from the page

**Why this approach?**
- Most modern websites use `<nav>` or `role="navigation"` for main menus
- Common class/ID names cover the rest (WordPress, Bootstrap, custom sites)
- This avoids footer/sidebar links which tend to use `<footer>` or `.footer`

**Assumptions documented:**
- "Main navigation" = first `<nav>` or `[role=navigation]` found on page
- Footer links inside `<footer>` tags are automatically excluded
- Max 20 pages crawled per audit to avoid abuse

---

## 🔌 Backend API

### POST /audit
Start a new audit.

**Request:**
```json
{ "url": "https://example.com" }
```

**Response:**
```json
{ "audit_id": "uuid-here", "status": "started", "url": "https://example.com" }
```

### GET /audit/{audit_id}
Get audit results. Poll this until `status` is `"completed"`.

**Response:**
```json
{
  "audit_id": "...",
  "url": "https://example.com",
  "status": "completed",
  "pages_crawled": 8,
  "summary": {
    "missing_title": 1,
    "missing_meta_description": 2,
    "multiple_h1": 1,
    "noindex_pages": 0,
    "non_200_pages": 1
  },
  "pages": [
    {
      "url": "https://example.com/pricing",
      "status_code": 200,
      "title_length": 44,
      "meta_description_length": 118,
      "h1_count": 1,
      "canonical_present": true,
      "noindex": false,
      "page_size_kb": 720.5,
      "internal_links": 14,
      "issues": ["META_DESCRIPTION_TOO_SHORT"]
    }
  ]
}
```

### GET /health
Health check endpoint.

---

## ✅ SEO Checks Performed

| Check | Rule |
|-------|------|
| Title tag | Must exist, 30–65 characters |
| Meta description | Must exist, 70–160 characters |
| H1 tag | Exactly one H1 per page |
| Canonical tag | Must be present |
| Indexability | Detect `noindex` in robots meta |
| HTTP status | Flag non-200 responses |
| Page size | Flag if > 2MB |
| Internal links | Count same-domain `<a>` links |

**Issue codes returned:**
- `MISSING_TITLE`, `TITLE_TOO_SHORT`, `TITLE_TOO_LONG`
- `MISSING_META_DESCRIPTION`, `META_DESCRIPTION_TOO_SHORT`, `META_DESCRIPTION_TOO_LONG`
- `MISSING_H1`, `MULTIPLE_H1`
- `MISSING_CANONICAL`
- `NOINDEX_PAGE`
- `NON_200_STATUS_{code}`
- `PAGE_TOO_LARGE`
- `FETCH_FAILED`

---

## 🎨 Frontend Architecture

- **Framework:** React 18 (Create React App)
- **State:** `useState` + `useEffect` polling (no Redux needed at this scale)
- **API calls:** Native `fetch()` — no extra libraries
- **Served by:** Nginx in Docker

**Screens:**
1. **Audit Start** — URL input + button + loading spinner
2. **Results** — Summary cards + expandable page list with issues

---

## ⚖️ Trade-offs & Limitations

| Limitation | Reason | Production Fix |
|-----------|--------|----------------|
| In-memory storage | Simple, no DB setup | PostgreSQL / Redis |
| No auth | Out of scope | JWT / API keys |
| Max 20 pages | Avoid abuse/timeouts | Configurable limit + queue |
| Sequential crawling | Simpler code | asyncio.gather() for parallel |
| No JS rendering | httpx fetches static HTML | Playwright / Puppeteer |
| Nav detection heuristic | No ML, rule-based | Train classifier on nav patterns |

---

## 🔮 How to Evolve Into a Full SEO Crawler

1. **Database** — Replace in-memory dict with PostgreSQL (audit history, trends)
2. **Job Queue** — Celery + Redis for async crawling at scale
3. **JavaScript Rendering** — Add Playwright for SPAs (React, Vue sites)
4. **Deeper Crawl** — Crawl beyond nav links, respect `sitemap.xml`
5. **Scheduled Audits** — Cron jobs to re-audit and track regressions
6. **More SEO Checks** — Core Web Vitals, schema markup, image alt text, hreflang
7. **Reporting** — PDF export, email reports, Slack alerts
8. **Multi-tenant** — User accounts, team workspaces, audit history

---

## 🛠️ Tech Stack

| Layer | Tech |
|-------|------|
| Backend | Python 3.11, FastAPI, httpx, BeautifulSoup4 |
| Frontend | React 18, nginx |
| Container | Docker, Docker Compose |

---

*Built for Zensor Solutions take-home assignment.*