from bs4 import BeautifulSoup
from urllib.parse import urlparse

def run_seo_checks(html: str, url: str, status_code: int, page_size_kb: float) -> dict:
    """
    Run all SEO checks on a single page.
    Returns: page data + issues list
    """
    issues = []
    soup = BeautifulSoup(html, "lxml")
    base_domain = urlparse(url).netloc

    # --- Title tag check ---
    title_tag = soup.find("title")
    title_text = title_tag.get_text(strip=True) if title_tag else ""
    title_length = len(title_text)

    if not title_text:
        issues.append("MISSING_TITLE")
    elif title_length < 30:
        issues.append("TITLE_TOO_SHORT")
    elif title_length > 65:
        issues.append("TITLE_TOO_LONG")

    # --- Meta description check ---
    meta_desc = soup.find("meta", attrs={"name": "description"})
    meta_desc_content = meta_desc.get("content", "").strip() if meta_desc else ""
    meta_desc_length = len(meta_desc_content)

    if not meta_desc_content:
        issues.append("MISSING_META_DESCRIPTION")
    elif meta_desc_length < 70:
        issues.append("META_DESCRIPTION_TOO_SHORT")
    elif meta_desc_length > 160:
        issues.append("META_DESCRIPTION_TOO_LONG")

    # --- H1 check ---
    h1_tags = soup.find_all("h1")
    h1_count = len(h1_tags)

    if h1_count == 0:
        issues.append("MISSING_H1")
    elif h1_count > 1:
        issues.append("MULTIPLE_H1")

    # --- Canonical check ---
    canonical = soup.find("link", attrs={"rel": "canonical"})
    canonical_present = canonical is not None

    if not canonical_present:
        issues.append("MISSING_CANONICAL")

    # --- Noindex check ---
    robots_meta = soup.find("meta", attrs={"name": "robots"})
    noindex = False
    if robots_meta:
        content = robots_meta.get("content", "").lower()
        if "noindex" in content:
            noindex = True
            issues.append("NOINDEX_PAGE")

    # --- HTTP status check ---
    if status_code != 200:
        issues.append(f"NON_200_STATUS_{status_code}")

    # --- Page size check ---
    if page_size_kb > 2048:
        issues.append("PAGE_TOO_LARGE")

    # --- Internal links count ---
    internal_links = 0
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if href.startswith("/") or base_domain in href:
            internal_links += 1

    return {
        "url": url,
        "status_code": status_code,
        "title": title_text,
        "title_length": title_length,
        "meta_description_length": meta_desc_length,
        "h1_count": h1_count,
        "canonical_present": canonical_present,
        "noindex": noindex,
        "page_size_kb": round(page_size_kb, 2),
        "internal_links": internal_links,
        "issues": issues,
    }