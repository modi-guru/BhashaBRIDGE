
import os
import io
import re
import wave
import logging
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types


logger = logging.getLogger(__name__)

ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ENV_PATH)

API_KEY = os.environ["GEMINI_API_KEY"]
STT_MODEL = os.environ["GEMINI_STT_MODEL"]
TTS_MODEL = os.environ["GEMINI_TTS_MODEL"]
TTS_VOICE = os.getenv("GEMINI_TTS_VOICE", "Fola")


client = genai.Client(
    api_key=API_KEY,
    http_options=types.HttpOptions(
        api_version="v1beta"
    )
)


# ==========================================
# Speech-to-Text
# ==========================================

def transcribe_audio(
    audio_bytes: bytes,
    mime_type: str
) -> str:

    if not audio_bytes:
        raise ValueError("Audio input is empty")

    response = client.models.generate_content(
        model=STT_MODEL,
        contents=[
            types.Content(
                role="user",
                parts=[
                    types.Part.from_bytes(
                        data=audio_bytes,
                        mime_type=mime_type
                    )
                ]
            )
        ]
    )

    # Extract text parts directly to avoid
    # the non-text audio_transcription warning.

    transcript_parts = []

    for candidate in response.candidates or []:
        if candidate.content:
            for part in candidate.content.parts or []:
                if part.text:
                    transcript_parts.append(part.text)

            if transcript_parts:
                break

    transcript = "".join(transcript_parts).strip()

    if not transcript:
        raise RuntimeError(
            "No transcription received from Gemini"
        )

    return transcript


# ==========================================
# Text-to-Speech
# ==========================================

def generate_speech(text: str) -> bytes:

    if not text.strip():
        raise ValueError("Text input is empty")

    audio_data = bytearray()
    mime_type = ""

    config = types.GenerateContentConfig(
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(
                prebuilt_voice_config=types.PrebuiltVoiceConfig(
                    voice_name=TTS_VOICE
                )
            )
        )
    )

    for chunk in client.models.generate_content_stream(
        model=TTS_MODEL,
        contents=text,
        config=config
    ):

        for part in chunk.parts or []:

            if part.inline_data and part.inline_data.data:

                audio_data.extend(
                    part.inline_data.data
                )

                mime_type = (
                    part.inline_data.mime_type
                    or mime_type
                )

    if not audio_data:
        raise RuntimeError(
            "No audio received from Gemini"
        )

    audio_format = mime_type.lower().split(";")[0].strip()

    # Return directly if Gemini already sends WAV.

    if audio_format in ("audio/wav", "audio/x-wav"):
        return bytes(audio_data)

    # Convert raw PCM audio into WAV.

    if audio_format != "audio/l16":
        raise RuntimeError(
            f"Unsupported audio format: {mime_type}"
        )

    rate_match = re.search(
        r"rate\s*=\s*(\d+)",
        mime_type
    )

    channel_match = re.search(
        r"channels\s*=\s*(\d+)",
        mime_type
    )

    sample_rate = (
        int(rate_match.group(1))
        if rate_match else 24000
    )

    channels = (
        int(channel_match.group(1))
        if channel_match else 1
    )

    buffer = io.BytesIO()

    with wave.open(buffer, "wb") as wav_file:

        wav_file.setnchannels(channels)
        wav_file.setsampwidth(2)
        wav_file.setframerate(sample_rate)
        wav_file.writeframes(audio_data)

    return buffer.getvalue()
