from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uuid
import asyncio
from crawler import crawl_site
from storage import save_audit, get_audit

app = FastAPI(title="SEO Audit API", version="1.0.0")

# Allow frontend to make cross-origin requests to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class AuditRequest(BaseModel):
    url: str

@app.post("/audit")
async def start_audit(req: AuditRequest):
    """
    Start an audit - crawl the homepage, extract nav links, and run SEO checks.
    """
    audit_id = str(uuid.uuid4())
    
    # Run the audit in the background so the response returns immediately
    asyncio.create_task(run_audit(audit_id, req.url))
    
    return {"audit_id": audit_id, "status": "started", "url": req.url}

@app.get("/audit/{audit_id}")
async def get_audit_results(audit_id: str):
    """
    Retrieve audit results by audit ID.
    """
    audit = get_audit(audit_id)
    if not audit:
        raise HTTPException(status_code=404, detail="Audit not found")
    return audit

@app.get("/health")
async def health():
    return {"status": "ok"}

async def run_audit(audit_id: str, url: str):
    """Run the audit in the background and persist the result."""
    try:
        # Mark audit as in progress
        save_audit(audit_id, {"url": url, "status": "running", "audit_id": audit_id})
        
        # Perform the actual crawl and SEO checks
        result = await crawl_site(url)
        result["audit_id"] = audit_id
        result["status"] = "completed"
        
        save_audit(audit_id, result)
    except Exception as e:
        save_audit(audit_id, {
            "audit_id": audit_id,
            "url": url,
            "status": "failed",
            "error": str(e)
        })