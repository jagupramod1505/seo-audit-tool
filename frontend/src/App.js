import React, { useState, useEffect } from "react";

const API = process.env.REACT_APP_API_URL || "http://localhost:8000";

// Issue labels - human readable format
const ISSUE_LABELS = {
  MISSING_TITLE: "Title tag missing",
  TITLE_TOO_SHORT: "Title too short (<30 chars)",
  TITLE_TOO_LONG: "Title too long (>65 chars)",
  MISSING_META_DESCRIPTION: "Meta description missing",
  META_DESCRIPTION_TOO_SHORT: "Meta description too short (<70 chars)",
  META_DESCRIPTION_TOO_LONG: "Meta description too long (>160 chars)",
  MISSING_H1: "H1 tag missing",
  MULTIPLE_H1: "Multiple H1 tags found",
  MISSING_CANONICAL: "Canonical tag missing",
  NOINDEX_PAGE: "Page is noindexed",
  PAGE_TOO_LARGE: "Page size > 2MB",
  FETCH_FAILED: "Could not fetch page",
};

function App() {
  const [url, setUrl] = useState("");
  const [auditId, setAuditId] = useState(null);
  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({});

  // Start the audit
  const startAudit = async () => {
    if (!url.trim()) return;
    setError("");
    setAudit(null);
    setLoading(true);
    setExpanded({});

    try {
      const res = await fetch(`${API}/audit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (data.audit_id) {
        setAuditId(data.audit_id);
      } else {
        setError("Audit could not be started. Please try again.");
        setLoading(false);
      }
    } catch (e) {
      setError("Could not connect to backend. Check if Docker is running.");
      setLoading(false);
    }
  };

  // Poll every 2 seconds until the audit is complete or failed
  useEffect(() => {
    if (!auditId || !loading) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${API}/audit/${auditId}`);
        const data = await res.json();
        if (data.status === "completed" || data.status === "failed") {
          setAudit(data);
          setLoading(false);
          clearInterval(interval);
        }
      } catch (e) {
        // Still waiting...
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [auditId, loading]);

  const toggleExpand = (url) => {
    setExpanded((prev) => ({ ...prev, [url]: !prev[url] }));
  };

  const severityColor = (issues) => {
    if (!issues || issues.length === 0) return "#22c55e";
    if (issues.length <= 2) return "#f59e0b";
    return "#ef4444";
  };

  return (
    <div style={styles.app}>
      <div style={styles.container}>
        {/* Header */}
        <div style={styles.header}>
          <h1 style={styles.title}>🔍 Zensor SEO Audit</h1>
          <p style={styles.subtitle}>
            Find technical SEO issues on your website
          </p>
        </div>

        {/* Input Section */}
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Start Audit</h2>
          <div style={styles.inputRow}>
            <input
              style={styles.input}
              type="text"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && startAudit()}
              disabled={loading}
            />
            <button
              style={{
                ...styles.button,
                opacity: loading ? 0.6 : 1,
                cursor: loading ? "not-allowed" : "pointer",
              }}
              onClick={startAudit}
              disabled={loading}
            >
              {loading ? "Auditing..." : "Start Audit"}
            </button>
          </div>
          {error && <p style={styles.error}>{error}</p>}
        </div>

        {/* Loading */}
        {loading && (
          <div style={styles.card}>
            <div style={styles.loadingBox}>
              <div style={styles.spinner} />
              <div>
                <p style={styles.loadingText}>
                  Crawling navigation links...
                </p>
                <p style={styles.loadingSubtext}>
                  Fetching pages and running SEO checks. This may take a moment.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {audit && audit.status === "completed" && (
          <>
            {/* Summary Cards */}
            <div style={styles.card}>
              <h2 style={styles.sectionTitle}>
                📊 Summary — {audit.pages_crawled} pages crawled
              </h2>
              <p style={styles.auditUrl}>URL: {audit.url}</p>
              <div style={styles.summaryGrid}>
                <SummaryCard
                  label="Missing Titles"
                  value={audit.summary.missing_title}
                  bad={audit.summary.missing_title > 0}
                />
                <SummaryCard
                  label="Missing Meta Desc"
                  value={audit.summary.missing_meta_description}
                  bad={audit.summary.missing_meta_description > 0}
                />
                <SummaryCard
                  label="Multiple H1"
                  value={audit.summary.multiple_h1}
                  bad={audit.summary.multiple_h1 > 0}
                />
                <SummaryCard
                  label="Noindex Pages"
                  value={audit.summary.noindex_pages}
                  bad={audit.summary.noindex_pages > 0}
                />
                <SummaryCard
                  label="Non-200 Pages"
                  value={audit.summary.non_200_pages}
                  bad={audit.summary.non_200_pages > 0}
                />
              </div>
            </div>

            {/* Pages List */}
            <div style={styles.card}>
              <h2 style={styles.sectionTitle}>📄 Pages</h2>
              {audit.pages.map((page) => (
                <div key={page.url} style={styles.pageRow}>
                  <div
                    style={styles.pageHeader}
                    onClick={() => toggleExpand(page.url)}
                  >
                    <div style={styles.pageLeft}>
                      <span
                        style={{
                          ...styles.dot,
                          background: severityColor(page.issues),
                        }}
                      />
                      <span style={styles.pageUrl}>{page.url}</span>
                    </div>
                    <div style={styles.pageRight}>
                      <span
                        style={{
                          ...styles.statusBadge,
                          background:
                            page.status_code === 200 ? "#dcfce7" : "#fee2e2",
                          color:
                            page.status_code === 200 ? "#166534" : "#991b1b",
                        }}
                      >
                        {page.status_code}
                      </span>
                      <span style={styles.issueCount}>
                        {page.issues.length} issues
                      </span>
                      <span style={styles.expandIcon}>
                        {expanded[page.url] ? "▲" : "▼"}
                      </span>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {expanded[page.url] && (
                    <div style={styles.pageDetails}>
                      <div style={styles.detailsGrid}>
                        <Detail
                          label="Title Length"
                          value={`${page.title_length} chars`}
                        />
                        <Detail
                          label="Meta Desc Length"
                          value={`${page.meta_description_length} chars`}
                        />
                        <Detail label="H1 Count" value={page.h1_count} />
                        <Detail
                          label="Canonical"
                          value={page.canonical_present ? "✅ Yes" : "❌ No"}
                        />
                        <Detail
                          label="Noindex"
                          value={page.noindex ? "⚠️ Yes" : "✅ No"}
                        />
                        <Detail
                          label="Page Size"
                          value={`${page.page_size_kb} KB`}
                        />
                        <Detail
                          label="Internal Links"
                          value={page.internal_links}
                        />
                      </div>

                      {page.issues.length > 0 && (
                        <div style={styles.issuesList}>
                          <p style={styles.issuesTitle}>Issues Found:</p>
                          {page.issues.map((issue) => (
                            <span key={issue} style={styles.issueBadge}>
                              {ISSUE_LABELS[issue] || issue}
                            </span>
                          ))}
                        </div>
                      )}

                      {page.issues.length === 0 && (
                        <p style={styles.noIssues}>
                          ✅ No issues found on this page!
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {audit && audit.status === "failed" && (
          <div style={styles.card}>
            <p style={styles.error}>
              ❌ Audit failed: {audit.error || "Unknown error"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ label, value, bad }) {
  return (
    <div
      style={{
        ...styles.summaryCard,
        borderColor: bad && value > 0 ? "#ef4444" : "#e2e8f0",
        background: bad && value > 0 ? "#fff1f2" : "#f8fafc",
      }}
    >
      <div
        style={{
          ...styles.summaryValue,
          color: bad && value > 0 ? "#ef4444" : "#1e293b",
        }}
      >
        {value}
      </div>
      <div style={styles.summaryLabel}>{label}</div>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div style={styles.detailItem}>
      <span style={styles.detailLabel}>{label}: </span>
      <span style={styles.detailValue}>{value}</span>
    </div>
  );
}

const styles = {
  app: {
    minHeight: "100vh",
    background: "#f1f5f9",
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    padding: "24px 16px",
  },
  container: {
    maxWidth: 900,
    margin: "0 auto",
  },
  header: {
    textAlign: "center",
    marginBottom: 28,
  },
  title: {
    fontSize: 32,
    fontWeight: 700,
    color: "#0f172a",
    margin: 0,
  },
  subtitle: {
    color: "#64748b",
    marginTop: 8,
    fontSize: 16,
  },
  card: {
    background: "#fff",
    borderRadius: 12,
    padding: 24,
    marginBottom: 20,
    boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 600,
    color: "#0f172a",
    marginTop: 0,
    marginBottom: 16,
  },
  inputRow: {
    display: "flex",
    gap: 12,
  },
  input: {
    flex: 1,
    padding: "10px 14px",
    borderRadius: 8,
    border: "1.5px solid #cbd5e1",
    fontSize: 15,
    outline: "none",
  },
  button: {
    background: "#3b82f6",
    color: "#fff",
    border: "none",
    borderRadius: 8,
    padding: "10px 22px",
    fontSize: 15,
    fontWeight: 600,
  },
  error: {
    color: "#ef4444",
    marginTop: 10,
    fontSize: 14,
  },
  loadingBox: {
    display: "flex",
    alignItems: "center",
    gap: 18,
  },
  spinner: {
    width: 36,
    height: 36,
    border: "4px solid #e2e8f0",
    borderTop: "4px solid #3b82f6",
    borderRadius: "50%",
    animation: "spin 1s linear infinite",
    flexShrink: 0,
  },
  loadingText: {
    margin: 0,
    fontWeight: 600,
    color: "#1e293b",
  },
  loadingSubtext: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: 14,
  },
  auditUrl: {
    color: "#64748b",
    fontSize: 14,
    marginTop: -8,
    marginBottom: 16,
  },
  summaryGrid: {
    display: "flex",
    gap: 12,
    flexWrap: "wrap",
  },
  summaryCard: {
    flex: "1 1 130px",
    border: "1.5px solid #e2e8f0",
    borderRadius: 10,
    padding: "14px 16px",
    textAlign: "center",
  },
  summaryValue: {
    fontSize: 32,
    fontWeight: 700,
  },
  summaryLabel: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 4,
  },
  pageRow: {
    border: "1px solid #e2e8f0",
    borderRadius: 8,
    marginBottom: 10,
    overflow: "hidden",
  },
  pageHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 16px",
    cursor: "pointer",
    background: "#f8fafc",
  },
  pageLeft: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: "50%",
    flexShrink: 0,
  },
  pageUrl: {
    fontSize: 14,
    color: "#0f172a",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  pageRight: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexShrink: 0,
  },
  statusBadge: {
    padding: "2px 8px",
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 600,
  },
  issueCount: {
    fontSize: 13,
    color: "#64748b",
  },
  expandIcon: {
    fontSize: 12,
    color: "#94a3b8",
  },
  pageDetails: {
    padding: "16px",
    borderTop: "1px solid #e2e8f0",
    background: "#fff",
  },
  detailsGrid: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px 24px",
    marginBottom: 14,
  },
  detailItem: {
    fontSize: 14,
  },
  detailLabel: {
    color: "#64748b",
  },
  detailValue: {
    color: "#0f172a",
    fontWeight: 500,
  },
  issuesList: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  issuesTitle: {
    margin: 0,
    fontSize: 13,
    color: "#64748b",
    width: "100%",
  },
  issueBadge: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: "3px 10px",
    borderRadius: 6,
    fontSize: 13,
    fontWeight: 500,
  },
  noIssues: {
    color: "#166534",
    fontSize: 14,
    margin: 0,
  },
};

// CSS animation for spinner
const styleSheet = document.createElement("style");
styleSheet.textContent = `@keyframes spin { to { transform: rotate(360deg); } }`;
document.head.appendChild(styleSheet);

export default App;