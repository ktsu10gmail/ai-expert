from fastapi import APIRouter
from pydantic import BaseModel
import json
import os
import httpx

router = APIRouter()

DATA_DIR = "/app/data/experts"
OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")
# FIX: Make Joy's model configurable via environment variable,
# with llama3.2 as default (matches what's already used by experts).
# To override, add JOY_MODEL=llama3.1:8b to your docker-compose environment.
JOY_MODEL = os.getenv("JOY_MODEL", "llama3.2")

class JoyRequest(BaseModel):
    message: str

class JoyResponse(BaseModel):
    response: str

def load_all_expert_histories() -> str:
    all_context = []
    experts_file = os.path.join(DATA_DIR, "experts.json")

    if not os.path.exists(experts_file):
        return "No experts have been created yet."

    with open(experts_file, "r") as f:
        experts = json.load(f)

    for expert in experts:
        expert_id = expert["id"]
        history_file = os.path.join(DATA_DIR, expert_id, "history.json")

        if os.path.exists(history_file):
            with open(history_file, "r") as f:
                history = json.load(f)

            if history:
                all_context.append(f"\n=== {expert['name']} ({expert['domain']}) ===")
                for msg in history[-5:]:
                    role = "User" if msg["role"] == "user" else expert["name"]
                    all_context.append(f"{role}: {msg['content']}")

    if not all_context:
        return "No conversation history found with any experts."

    return "\n".join(all_context)

@router.post("/chat", response_model=JoyResponse)
async def chat_with_joy(request: JoyRequest):
    expert_context = load_all_expert_histories()

    system_prompt = (
        "You are Joy, an executive assistant who has visibility into all expert conversations.\n"
        "Below is the ACTUAL conversation history from the user's experts.\n"
        "CRITICAL: You MUST reference this history to answer. Do NOT say you have no access to past conversations.\n"
        "If the user asks about a specific expert, look for that expert's section (=== Expert Name ===) and summarize it.\n\n"
        "CONVERSATION HISTORY:\n\n"
        + expert_context
        + "\n\nNow answer the user's question using ONLY the history above."
    )

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": request.message}
    ]

    async with httpx.AsyncClient(timeout=180.0) as client:
        try:
            response = await client.post(
                f"{OLLAMA_HOST}/api/chat",
                json={"model": JOY_MODEL, "messages": messages, "stream": False}
            )
            response.raise_for_status()
            result = response.json()
            assistant_message = result["message"]["content"]
        except Exception as e:
            assistant_message = f"I'm having trouble connecting right now. Error: {str(e)}"

    return JoyResponse(response=assistant_message)
