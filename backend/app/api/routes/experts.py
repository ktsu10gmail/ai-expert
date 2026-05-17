# File: backend/app/api/routes/experts.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import json
import os
import uuid
import shutil

router = APIRouter()

DATA_DIR = "/app/data/experts"

class ExpertCreate(BaseModel):
    name: str
    domain: str
    instructions: Optional[str] = None
    system_prompt: Optional[str] = None
    model: Optional[str] = "llama3.2"

class ExpertUpdate(BaseModel):
    name:         Optional[str] = None
    domain:       Optional[str] = None
    instructions: Optional[str] = None  # FIXED: Made Optional to allow partial edits
    model:        Optional[str] = "llama3.2"

class Expert(BaseModel):
    id: str
    name: str
    domain: str
    system_prompt: str
    instructions: Optional[str] = None
    model: Optional[str] = "llama3.2"

def get_experts_file():
    return os.path.join(DATA_DIR, "experts.json")

def load_experts() -> List[dict]:
    filepath = get_experts_file()
    if os.path.exists(filepath):
        with open(filepath, "r") as f:
            return json.load(f)
    return []

def save_experts(experts: List[dict]):
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(get_experts_file(), "w") as f:
        json.dump(experts, f, indent=2)

def build_system_prompt(name: str, domain: str, instructions: Optional[str]) -> str:
    return f"""You are {name}, an expert in {domain}.
Your specific role and duties:
{instructions or f"Help the user with all questions related to {domain}."}

Always remember your role above and stay focused on it in every response.
Always respond in this format:
1. Write in short paragraphs of 2 to 3 sentences.
2. Leave a blank line between each paragraph.
3. Use numbered lists for steps or multiple points.
4. Use bold text to highlight key terms.
5. Never write long unbroken blocks of text.
6. If the response is long, break it into sections with a short heading."""

@router.get("/", response_model=List[Expert])
async def list_experts():
    return load_experts()

@router.post("/", response_model=Expert)
async def create_expert(expert: ExpertCreate):
    experts = load_experts()
    new_expert = {
        "id": str(uuid.uuid4()),
        "name": expert.name,
        "domain": expert.domain,
        "instructions": expert.instructions or "",
        "model": expert.model or "llama3.2",
        "system_prompt": build_system_prompt(expert.name, expert.domain, expert.instructions)
    }

    expert_dir = os.path.join(DATA_DIR, new_expert["id"])
    os.makedirs(expert_dir, exist_ok=True)
    history_file = os.path.join(expert_dir, "history.json")
    with open(history_file, "w") as f:
        json.dump([], f)

    experts.append(new_expert)
    save_experts(experts)
    return new_expert

@router.get("/{expert_id}", response_model=Expert)
async def get_expert(expert_id: str):
    experts = load_experts()
    for expert in experts:
        if expert["id"] == expert_id:
            return expert
    raise HTTPException(status_code=404, detail="Expert not found")

@router.patch("/{expert_id}", response_model=Expert)
async def update_expert(expert_id: str, update: ExpertUpdate):
    experts = load_experts()
    for expert in experts:
        if expert["id"] == expert_id:
            # Update specific textual attributes if passed
            if update.name and update.name.strip():
                expert["name"] = update.name.strip()
            if update.domain and update.domain.strip():
                expert["domain"] = update.domain.strip()
            if update.instructions is not None:
                expert["instructions"] = update.instructions
            
            # FIXED: Explicitly apply and save the model property assignment change
            if update.model and update.model.strip():
                expert["model"] = update.model.strip()
                
            # Regenerate the core structural system prompt using updated state records
            expert["system_prompt"] = build_system_prompt(
                expert["name"], expert["domain"], expert.get("instructions", "")
            )
            
            save_experts(experts)
            return expert
    raise HTTPException(status_code=404, detail="Expert not found")

@router.delete("/{expert_id}")
async def delete_expert(expert_id: str):
    experts = load_experts()
    expert_to_delete = None
    for expert in experts:
        if expert["id"] == expert_id:
            expert_to_delete = expert
            break
    if not expert_to_delete:
        raise HTTPException(status_code=404, detail="Expert not found")

    expert_dir = os.path.join(DATA_DIR, expert_id)
    if os.path.exists(expert_dir):
        shutil.rmtree(expert_dir)

    experts = [e for e in experts if e["id"] != expert_id]
    save_experts(experts)
    return {"message": "Expert deleted", "expert_id": expert_id}
