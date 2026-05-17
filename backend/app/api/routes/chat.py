from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import json
import os
import httpx
from datetime import datetime
import re

router = APIRouter()

DATA_DIR = "/app/data/experts"
OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    expert_id: str
    message: str
    url_context: Optional[str] = None

class ChatResponse(BaseModel):
    response: str
    expert_id: str

def get_expert_history_file(expert_id: str) -> str:
    return os.path.join(DATA_DIR, expert_id, "history.json")

def load_history(expert_id: str) -> List[dict]:
    filepath = get_expert_history_file(expert_id)
    if os.path.exists(filepath):
        with open(filepath, "r") as f:
            return json.load(f)
    return []

def save_history(expert_id: str, history: List[dict]):
    filepath = get_expert_history_file(expert_id)
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    with open(filepath, "w") as f:
        json.dump(history, f, indent=2)


def fix_inline_formatting(text: str) -> str:
    """
    Fix model habit of putting bold/italic words on their own lines
    with punctuation (commas, periods) also on separate lines.

    Handles patterns like:
      "like\n**science**\n,\n**history**\n, or\n**programming**\n, knowing..."
    =>  "like **science**, **history**, or **programming**, knowing..."

    And simple case:
      "choose a\n**domain**\nthat interests"
    =>  "choose a **domain** that interests"
    """
    lines = text.split("\n")

    # Step 1: Join bold/italic tokens that are on their own line
    # with the punctuation that follows them on the next line
    # Pattern: bold_line + punct_line => bold_line + punct
    merged = []
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        # Is this line ONLY a bold or italic token?
        is_bold = bool(re.match(r'^\*{1,2}[^*\n]+\*{1,2}$', stripped))
        is_italic = bool(re.match(r'^_[^_\n]+_$', stripped))
        is_inline_token = is_bold or is_italic

        if is_inline_token and i + 1 < len(lines):
            next_stripped = lines[i + 1].strip()
            # Next line starts with punctuation (comma, period, semicolon, colon, "or", "and")
            starts_with_punct = bool(re.match(r'^[,;:.]\s*', next_stripped))
            starts_with_connector = bool(re.match(r'^(,\s*(or|and|but|nor|yet|so)\b|,)', next_stripped))

            if starts_with_punct or starts_with_connector:
                # Merge: bold + punctuation into one token
                merged.append(stripped + next_stripped)
                i += 2
                continue

        merged.append(line)
        i += 1

    # Step 2: Now stitch inline tokens back into surrounding sentences
    lines = merged
    result = []
    i = 0

    inline_re = re.compile(r'^\*{1,2}[^*\n]+\*{1,2}[,;:. ]*(\s*(or|and|but))?[,;:. ]*$')
    orphan_punct_re = re.compile(r'^[,;:.]\s*(.*)$')

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        is_inline_token = bool(inline_re.match(stripped))

        if is_inline_token and result:
            prev = result[-1].rstrip()
            # Check if prev line ends mid-sentence (not a list item or blank)
            prev_is_sentence = (
                bool(prev)
                and not prev.startswith(("-", "#", "```"))
                and not prev.endswith((":", "."))
            )

            if prev_is_sentence:
                # Look ahead: is next line a continuation or another inline token?
                if i + 1 < len(lines):
                    next_stripped = lines[i + 1].strip()
                    next_is_inline = bool(inline_re.match(next_stripped))
                    next_is_text = (
                        bool(next_stripped)
                        and not next_stripped.startswith(("-", "#", "```"))
                    )

                    if next_is_inline:
                        # Chain: stitch this inline token to prev, leave next for next iteration
                        result[-1] = prev + " " + stripped
                        i += 1
                        continue
                    elif next_is_text:
                        # End of chain: stitch inline + next text to prev
                        result[-1] = prev + " " + stripped + " " + next_stripped
                        i += 2
                        continue
                    else:
                        result[-1] = prev + " " + stripped
                        i += 1
                        continue
                else:
                    result[-1] = prev + " " + stripped
                    i += 1
                    continue

        # Orphan punctuation line — attach to previous
        m = orphan_punct_re.match(stripped)
        if m and result and len(stripped) < 20:
            result[-1] = result[-1].rstrip() + stripped
            i += 1
            continue

        result.append(line)
        i += 1

    fixed = "\n".join(result)

    # Fix ": text" artifact at start of line
    fixed = re.sub(r'\n:\s+', ': ', fixed)
    # Collapse 3+ newlines
    fixed = re.sub(r'\n{3,}', '\n\n', fixed)

    return fixed.strip()


def load_expert(expert_id: str) -> Optional[dict]:
    experts_file = os.path.join(DATA_DIR, "experts.json")
    if os.path.exists(experts_file):
        with open(experts_file, "r") as f:
            experts = json.load(f)
            for expert in experts:
                if expert["id"] == expert_id:
                    return expert
    return None


@router.post("/", response_model=ChatResponse)
async def chat_with_expert(request: ChatRequest):
    expert = load_expert(request.expert_id)
    if not expert:
        raise HTTPException(status_code=404, detail="Expert not found")

    history = load_history(request.expert_id)

    messages = [
        {
            "role": "system",
            "content": (
                expert["system_prompt"] +
                "\n\nCRITICAL FORMATTING RULES - FOLLOW EXACTLY:\n"
                "- NEVER use HTML tags like <h1>, <p>, <br>, <ul>, <li> etc.\n"
                "- NEVER put bold or italic text on its own line. It must always sit INLINE inside a sentence.\n"
                "- WRONG: 'like\n**science**\n, or\n**history**'\n"
                "- CORRECT: 'like **science**, or **history**'\n"
                "- Write in plain flowing paragraphs. Only start a new line for a new paragraph.\n"
                "- Use a bullet list (- item) only when listing 3 or more distinct items.\n"
                "- Never use headings (## or #) in conversational replies.\n"
                "- Keep responses concise and well structured."
            )
        }
    ]

    for msg in history[-10:]:
        messages.append({"role": msg["role"], "content": msg["content"]})

    user_content = request.message
    if request.url_context:
        user_content = f"[Reference URL: {request.url_context}]\n\n{request.message}"

    messages.append({"role": "user", "content": user_content})

    async with httpx.AsyncClient(timeout=120.0) as client:
        try:
            response = await client.post(
                f"{OLLAMA_HOST}/api/chat",
                json={
                    "model": expert.get("model", "llama3.2"),
                    "messages": messages,
                    "stream": False
                }
            )
            response.raise_for_status()
            result = response.json()
            assistant_message = result["message"]["content"]
            assistant_message = fix_inline_formatting(assistant_message)

        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Ollama error: {str(e)}")

    history.append({
        "role": "user",
        "content": request.message,
        "timestamp": datetime.now().isoformat(),
        "url_context": request.url_context
    })
    history.append({
        "role": "assistant",
        "content": assistant_message,
        "timestamp": datetime.now().isoformat()
    })
    save_history(expert_id=request.expert_id, history=history)

    return ChatResponse(response=assistant_message, expert_id=request.expert_id)


@router.get("/history/{expert_id}")
async def get_chat_history(expert_id: str):
    history = load_history(expert_id)
    return {"history": history, "expert_id": expert_id}


@router.delete("/history/{expert_id}")
async def delete_chat_history(expert_id: str):
    filepath = get_expert_history_file(expert_id)
    if os.path.exists(filepath):
        with open(filepath, "w") as f:
            json.dump([], f)
    return {"message": "History cleared", "expert_id": expert_id}
