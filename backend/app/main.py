import os
import uuid
import json
import logging

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.vocabulary.router import router as vocabulary_router

from app.voice_service import (
    transcribe_audio,
    generate_speech,
)

from app.prompts import SCENARIOS
from app.languages import LANGUAGES, LanguageCode

from app.gemini_service import (
    generate_scenario_response,
    GeminiResponse,
)



app = FastAPI(
    title="BhashaBridge API",
    description="AI-powered Indian language learning companion",
    version="0.4.0",
)

app.include_router(vocabulary_router)

# Allowed frontend origins for local development
allowed_origins = [
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

# Add production frontend URL
production_origin = os.getenv("FRONTEND_URL")

if production_origin:
    allowed_origins.append(production_origin.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Temporary in-memory session storage.
# Sessions disappear when the backend restarts.
sessions: dict[str, dict] = {}

class SessionCreateRequest(BaseModel):
    language: LanguageCode = "mr"
    scenario_id: str = Field(
        description="Selected scenario ID",
        examples=["renting"],
    )
    role_id: str = Field(
        description="Selected role ID",
        examples=["landlord"],
    )


class ChatRequest(BaseModel):
    session_id: str
    message: str = Field(
        min_length=1,
        max_length=1000,
        description="Message from the language learner",
    )


class SessionResponse(BaseModel):
    language: LanguageCode
    session_id: str
    scenario_id: str
    role_id: str
    response: dict

class SpeechRequest(BaseModel):
    text: str


@app.get("/")
def home():
    return {"message": "Welcome to BhashaBridge API"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


# --------------------------------------------------
# GET ALL AVAILABLE SCENARIOS
# --------------------------------------------------

@app.get("/languages")
def get_languages():
    return [{"id": code, **locale} for code, locale in LANGUAGES.items()]


def serialize_response(result: GeminiResponse, language: LanguageCode) -> dict:
    data = result.model_dump()
    if language == "mr":
        data["marathi_response"] = data["target_language_response"]
        for reply in data["suggested_replies"]:
            reply["marathi"] = reply["text"]
    return data


@app.get("/scenarios")
def get_scenarios():

    return [
        {
            "id": scenario_id,
            "title": scenario["title"],
            "description": scenario["description"],
            "roles": [
                {
                    "id": role_id,
                    "label": role_id.replace("_", " ").title(),
                }
                for role_id in scenario["roles"]
            ],
        }
        for scenario_id, scenario in SCENARIOS.items()
    ]


# --------------------------------------------------
# CREATE A NEW CONVERSATION SESSION
# --------------------------------------------------

@app.post("/sessions", response_model=SessionResponse)
def create_session(request: SessionCreateRequest):

    language = request.language
    scenario_id = request.scenario_id
    role_id = request.role_id

    # Validate scenario.
    if scenario_id not in SCENARIOS:
        raise HTTPException(
            status_code=400,
            detail="Invalid scenario selected.",
        )

    # Validate role.
    if role_id not in SCENARIOS[scenario_id]["roles"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid role selected for this scenario.",
        )

    session_id = str(uuid.uuid4())

    # Store scenario, role and conversation history together.
    sessions[session_id] = {
        "language": language,
        "scenario_id": scenario_id,
        "role_id": role_id,
        "history": [],
    }

    try:
        # Generate the opening message.
        result = generate_scenario_response(
            scenario_id=scenario_id,
            role_id=role_id,
            language=language,
            history=[],
            start_conversation=True,
        )

        # Store AI's target-language response in conversation history.
        sessions[session_id]["history"].append({
            "role": "model",
            "text": result.target_language_response,
        })

        return SessionResponse(
            session_id=session_id,
            scenario_id=scenario_id,
            role_id=role_id,
            language=language,
            response=serialize_response(result, language),
        )

    except Exception as error:

        print(f"Gemini API error: {error}")

        sessions.pop(session_id, None)

        raise HTTPException(
            status_code=502,
            detail="Unable to start a conversation. Please try again.",
        )


# --------------------------------------------------
# CONTINUE AN EXISTING CONVERSATION
# --------------------------------------------------

@app.post("/chat", response_model=SessionResponse)
def chat(request: ChatRequest):

    # Check whether session exists.
    if request.session_id not in sessions:
        raise HTTPException(
            status_code=404,
            detail="Session not found. Please start a new conversation.",
        )

    session = sessions[request.session_id]

    language = session["language"]
    scenario_id = session["scenario_id"]
    role_id = session["role_id"]
    history = session["history"]

    # Save learner's latest message.
    history.append({
        "role": "user",
        "text": request.message,
    })

    try:

        result = generate_scenario_response(
            scenario_id=scenario_id,
            role_id=role_id,
            language=language,
            history=history,
        )

        # Save AI's target-language reply.
        history.append({
            "role": "model",
            "text": result.target_language_response,
        })

        return SessionResponse(
            session_id=request.session_id,
            scenario_id=scenario_id,
            role_id=role_id,
            language=language,
            response=serialize_response(result, language),
        )

    except Exception as error:

        # Remove failed user message from history.
        history.pop()

        print(f"Gemini API error: {error}")

        raise HTTPException(
            status_code=502,
            detail="Unable to generate a response. Please try again.",
        )


# --------------------------------------------------
# DOWNLOAD CONVERSATION HISTORY
# --------------------------------------------------

@app.get("/sessions/{session_id}/download")
def download_session(session_id: str):

    if session_id not in sessions:
        raise HTTPException(
            status_code=404,
            detail="Session not found.",
        )

    session = sessions[session_id]

    conversation = {
        "session_id": session_id,
        "language": session["language"],
        "scenario_id": session["scenario_id"],
        "role_id": session["role_id"],
        "messages": session["history"],
    }

    json_content = json.dumps(
        conversation,
        ensure_ascii=False,
        indent=4,
    )

    return Response(
        content=json_content,
        media_type="application/json",
        headers={
            "Content-Disposition": (
                f'attachment; filename="bhashabridge_{session_id}.json"'
            )
        },
    )



@app.post("/voice/transcribe")
def voice_transcribe(file: UploadFile = File(...)):

    supported_types = {
        "audio/wav",
        "audio/x-wav",
        "audio/webm",
        "audio/ogg",
        "audio/mp4",
        "audio/mpeg"
    }

    mime_type = (
        file.content_type or ""
    ).split(";")[0].strip().lower()

    if mime_type not in supported_types:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported audio type: {mime_type}"
        )

    # Limit uploaded audio to 10 MB.
    max_size = 10 * 1024 * 1024

    audio_bytes = file.file.read(max_size + 1)

    if not audio_bytes:
        raise HTTPException(
            status_code=400,
            detail="Audio file is empty"
        )

    if len(audio_bytes) > max_size:
        raise HTTPException(
            status_code=413,
            detail="Audio file exceeds 10 MB"
        )

    if mime_type == "audio/x-wav":
        mime_type = "audio/wav"

    try:

        transcript = transcribe_audio(
            audio_bytes=audio_bytes,
            mime_type=mime_type
        )

        return {
            "transcript": transcript
        }

    except Exception:

        logging.exception("Transcription failed")

        raise HTTPException(
            status_code=502,
            detail="Speech transcription failed"
        )



@app.post("/voice/speak")
def voice_speak(request: SpeechRequest):

    text = request.text.strip()

    if not text:
        raise HTTPException(
            status_code=400,
            detail="Text cannot be empty"
        )

    if len(text) > 2000:
        raise HTTPException(
            status_code=400,
            detail="Text exceeds 2000 characters"
        )

    try:

        audio_bytes = generate_speech(text)

        return Response(
            content=audio_bytes,
            media_type="audio/wav",
            headers={
                "Content-Disposition":
                    'inline; filename="response.wav"'
            }
        )

    except Exception:

        logging.exception("Speech generation failed")

        raise HTTPException(
            status_code=502,
            detail="Speech generation failed"
        )
