from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import experts, chat, joy, models

app = FastAPI(title="AI Expert API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(experts.router, prefix="/api/experts", tags=["experts"])
app.include_router(joy.router,     prefix="/api/joy",     tags=["joy"])
app.include_router(chat.router,    prefix="/api/chat",    tags=["chat"])
app.include_router(models.router,  prefix="/api/models",  tags=["models"])

@app.get("/api/health")
async def health_check():
    return {"status": "healthy"}
