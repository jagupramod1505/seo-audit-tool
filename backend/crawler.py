import httpx
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
from seo_checks import run_seo_checks

# Navigation selectors
NAV_SELECTORS = [
    "nav",
    "header nav",
    '[role="navigation"]',
    "#nav",
    "#navigation",
    "#main-nav",
    "#primary-nav",
    ".nav",
    ".navigation",
    ".main-nav",
    ".primary-nav",
    ".navbar",
    ".site-nav",
    ".header-nav",
]

HEADERS = {
    "User-Agent": "ZensorSEOBot/1.0 (SEO Audit Tool)"
}

def extract_nav_links(html: str, base_url: str) -> list[str]:
    """
    Extract main navigation links from homepage.

    Logic:
    1. Try common nav selectors (nav, header nav, [role=navigation], etc.)
    2. Take the first match as main nav
    3. Filter links to same domain
    4. Deduplicate links
    """
    soup = BeautifulSoup(html, "lxml")
    base_domain = urlparse(base_url).netloc
    
    nav_element = None
    
    # Try nav elements - take the first one found
    for selector in NAV_SELECTORS:
        nav_element = soup.select_one(selector)
        if nav_element:
            break
    
    # If no nav found, try links inside the header
    if not nav_element:
        nav_element = soup.find("header")
    
    # Still not found - fall back to first 10 links on the homepage
    if not nav_element:
        nav_element = soup
    
    links = set()
    for a in nav_element.find_all("a", href=True):
        href = a["href"].strip()
        
        # Skip empty, anchor-only, and javascript links
        if not href or href.startswith("#") or href.startswith("javascript:"):
            continue
        
        # Convert relative URLs to absolute
        full_url = urljoin(base_url, href)
        parsed = urlparse(full_url)
        
        # Only include links on the same domain
        if parsed.netloc == base_domain:
            # Strip fragment (#section) from URL
            clean_url = parsed._replace(fragment="").geturl()
            links.add(clean_url)
    
    # Always include the homepage itself
    links.add(base_url)
    
    return list(links)


async def fetch_page(client: httpx.AsyncClient, url: str) -> tuple[str, int, float]:
    """
    Fetch a single page and return its HTML, status code, and size in KB.
    """
    try:
        resp = await client.get(url, follow_redirects=True, timeout=15)
        html = resp.text
        size_kb = len(resp.content) / 1024
        return html, resp.status_code, size_kb
    except httpx.TimeoutException:
        return "", 408, 0
    except Exception:
        return "", 0, 0


async def crawl_site(start_url: str) -> dict:
    """
    Main crawl function:
    1. Fetch the homepage
    2. Extract nav links
    3. Run SEO checks on each page
    4. Build and return a summary
    """
    # Normalize URL - add https if scheme is missing
    if not start_url.startswith("http"):
        start_url = "https://" + start_url
    
    async with httpx.AsyncClient(headers=HEADERS, follow_redirects=True) as client:
        # Step 1: Fetch the homepage
        homepage_html, homepage_status, homepage_size = await fetch_page(client, start_url)
        
        if not homepage_html:
            raise Exception(f"Homepage fetch failed: {start_url}")
        
        # Step 2: Extract navigation links
        nav_links = extract_nav_links(homepage_html, start_url)
        
        # Limit to 20 pages to avoid excessive crawling
        nav_links = nav_links[:20]
        
        # Step 3: Fetch and audit each page
        pages = []
        for url in nav_links:
            if url == start_url:
                html, status, size = homepage_html, homepage_status, homepage_size
            else:
                html, status, size = await fetch_page(client, url)
            
            if html:
                page_result = run_seo_checks(html, url, status, size)
            else:
                # Page fetch failed - record a placeholder result
                page_result = {
                    "url": url,
                    "status_code": status or 0,
                    "title": "",
                    "title_length": 0,
                    "meta_description_length": 0,
                    "h1_count": 0,
                    "canonical_present": False,
                    "noindex": False,
                    "page_size_kb": 0,
                    "internal_links": 0,
                    "issues": ["FETCH_FAILED"],
                }
            pages.append(page_result)
        
        # Step 4: Build summary
        summary = build_summary(pages)
        
        return {
            "url": start_url,
            "pages_crawled": len(pages),
            "summary": summary,
            "pages": pages,
        }


def build_summary(pages: list[dict]) -> dict:
    """Iterate over all pages and count summary-level SEO issues."""
    missing_title = 0
    missing_meta_description = 0
    multiple_h1 = 0
    noindex_pages = 0
    non_200_pages = 0

    for page in pages:
        issues = page.get("issues", [])
        if "MISSING_TITLE" in issues:
            missing_title += 1
        if "MISSING_META_DESCRIPTION" in issues:
            missing_meta_description += 1
        if "MULTIPLE_H1" in issues:
            multiple_h1 += 1
        if page.get("noindex"):
            noindex_pages += 1
        if page.get("status_code", 200) != 200:
            non_200_pages += 1

    return {
        "missing_title": missing_title,
        "missing_meta_description": missing_meta_description,
        "multiple_h1": multiple_h1,
        "noindex_pages": noindex_pages,
        "non_200_pages": non_200_pages,
    }