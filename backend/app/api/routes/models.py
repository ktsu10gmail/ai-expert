from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx
import os
import asyncio
import uuid
from datetime import datetime

router = APIRouter()

OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")

# ── In-memory job store ───────────────────────────────────────────────────────
# Survives browser disconnects — lives as long as FastAPI process is running
# Structure: { job_id: { status, model, message, started_at, finished_at } }
_pull_jobs: dict = {}


class PullRequest(BaseModel):
    model: str


# ── Background pull task ──────────────────────────────────────────────────────
async def _run_pull(job_id: str, model_name: str):
    """
    Runs in the background independently of any browser connection.
    Updates _pull_jobs[job_id] as progress changes.
    """
    _pull_jobs[job_id]["status"]  = "running"
    _pull_jobs[job_id]["message"] = f"Downloading {model_name} from Ollama library..."

    try:
        # Stream the pull so we can report layer-by-layer progress
        async with httpx.AsyncClient(timeout=3600.0) as client:
            async with client.stream(
                "POST",
                f"{OLLAMA_HOST}/api/pull",
                json={"name": model_name, "stream": True},
            ) as response:
                response.raise_for_status()
                last_status = ""
                async for line in response.aiter_lines():
                    if not line:
                        continue
                    import json as _json
                    try:
                        chunk = _json.loads(line)
                    except Exception:
                        continue

                    status_msg = chunk.get("status", "")
                    completed  = chunk.get("completed", 0)
                    total      = chunk.get("total", 0)

                    if total and completed:
                        pct = round((completed / total) * 100)
                        _pull_jobs[job_id]["message"] = (
                            f"{status_msg}: {pct}%  "
                            f"({round(completed/1_073_741_824,2)} / "
                            f"{round(total/1_073_741_824,2)} GB)"
                        )
                    elif status_msg and status_msg != last_status:
                        _pull_jobs[job_id]["message"] = status_msg
                        last_status = status_msg

                    # Ollama signals completion with status == "success"
                    if chunk.get("status") == "success":
                        break

        _pull_jobs[job_id]["status"]      = "done"
        _pull_jobs[job_id]["message"]     = f'"{model_name}" downloaded successfully!'
        _pull_jobs[job_id]["finished_at"] = datetime.utcnow().isoformat()

    except Exception as e:
        _pull_jobs[job_id]["status"]      = "error"
        _pull_jobs[job_id]["message"]     = f"Pull failed: {str(e)}"
        _pull_jobs[job_id]["finished_at"] = datetime.utcnow().isoformat()


# ── Routes ────────────────────────────────────────────────────────────────────

@router.get("/")
async def list_models():
    """List all models currently stored in the Ollama volume."""
    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.get(f"{OLLAMA_HOST}/api/tags")
            response.raise_for_status()
            data = response.json()
            models = []
            for m in data.get("models", []):
                models.append({
                    "name":        m.get("name", ""),
                    "size_gb":     round(m.get("size", 0) / 1_073_741_824, 2),
                    "modified_at": m.get("modified_at", ""),
                })
            return {"models": models}
        except Exception as e:
            raise HTTPException(status_code=503, detail=f"Ollama unreachable: {str(e)}")


@router.post("/pull")
async def pull_model(request: PullRequest):
    """
    Start a background pull job. Returns immediately with a job_id.
    The download continues even if the browser is closed.
    Poll GET /api/models/pull/status/{job_id} for progress.
    """
    if not request.model.strip():
        raise HTTPException(status_code=400, detail="Model name cannot be empty.")

    model_name = request.model.strip()

    # Prevent duplicate pulls of the same model
    for job in _pull_jobs.values():
        if job["model"] == model_name and job["status"] == "running":
            return {
                "job_id":  job["job_id"],
                "model":   model_name,
                "status":  "running",
                "message": "Already downloading — reattached to existing job.",
            }

    job_id = str(uuid.uuid4())
    _pull_jobs[job_id] = {
        "job_id":     job_id,
        "model":      model_name,
        "status":     "queued",
        "message":    "Starting download...",
        "started_at": datetime.utcnow().isoformat(),
        "finished_at": None,
    }

    # Fire and forget — runs independently of this request
    asyncio.create_task(_run_pull(job_id, model_name))

    return {
        "job_id":  job_id,
        "model":   model_name,
        "status":  "queued",
        "message": "Download started in background. You can close the browser.",
    }


@router.get("/pull/status/{job_id}")
async def pull_status(job_id: str):
    """Poll the status of a background pull job."""
    if job_id not in _pull_jobs:
        raise HTTPException(status_code=404, detail="Job not found.")
    return _pull_jobs[job_id]


@router.get("/pull/status")
async def all_pull_statuses():
    """Return all pull jobs — so UI can show any active downloads on load."""
    return {"jobs": list(_pull_jobs.values())}


@router.delete("/delete/{model_name:path}")
async def delete_model(model_name: str):
    """Delete a model from the Ollama volume."""
    async with httpx.AsyncClient(timeout=30.0) as client:
        try:
            response = await client.request(
                "DELETE",
                f"{OLLAMA_HOST}/api/delete",
                json={"name": model_name}
            )
            response.raise_for_status()
            return {"status": "deleted", "model": model_name}
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Delete failed: {str(e)}")
