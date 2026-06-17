"""
Simple in-memory storage for audit results.

"""

_store: dict = {}

def save_audit(audit_id: str, data: dict):
    _store[audit_id] = data

def get_audit(audit_id: str) -> dict | None:
    return _store.get(audit_id)
