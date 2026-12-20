
import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel, Field

from app.languages import LANGUAGES, LanguageCode
from app.prompts import SCENARIOS, LEARNING_ASSISTANCE_PROMPT


# Load environment variables
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ENV_PATH)

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY is missing from backend/.env")

client = genai.Client(api_key=API_KEY)


# Suggested reply schema
class Pronunciation(BaseModel):
    english: str = Field(description="Readable Latin-script pronunciation, not translation")
    hindi: str = Field(description="Devanagari pronunciation, not Hindi translation")


class SuggestedReply(BaseModel):
    pronunciation: Pronunciation
    text: str = Field(
        description="Suggested reply in natural target language"
    )
    hindi: str = Field(
        description="Hindi translation of the suggested reply"
    )
    english: str = Field(
        description="English translation of the suggested reply"
    )


# Structured Gemini response schema
class GeminiResponse(BaseModel):
    pronunciation: Pronunciation
    correction_pronunciation: Optional[Pronunciation] = None
    natural_phrase_pronunciation: Optional[Pronunciation] = None

    target_language_response: str = Field(
        description="The character's spoken reply in target language"
    )

    hindi_explanation: str = Field(
        description="Hindi translation of the target language reply"
    )

    english_translation: str = Field(
        description="English translation of the target language reply"
    )

    correction: Optional[str] = Field(
        default=None,
        description="Corrected target language version of the learner's sentence, if needed"
    )

    natural_phrase: Optional[str] = Field(
        default=None,
        description="A more natural target language expression, if useful"
    )

    suggested_replies: list[SuggestedReply] = Field(
        description=(
            "Three contextual target language replies that the learner "
            "could use, with Hindi and English translations"
        )
    )


# Supported roleplay characters
ROLE_LABELS = {
    "landlord": "a landlord",
    "broker": "a property broker",
    "bus_conductor": "a bus conductor",
    "auto_driver": "an auto-rickshaw driver",
    "cab_driver": "a cab driver",
    "local_resident": "a local resident",
    "grocery_shopkeeper": "a grocery shopkeeper",
    "medical_store": "a medical store staff member",
    "electronics_salesperson": "an electronics salesperson",
    "hospital_receptionist": "a hospital receptionist",
    "police_officer": "a police officer",
    "helpful_local": "a helpful local resident",
}


def generate_scenario_response(
    scenario_id: str,
    role_id: str,
    history: list[dict[str, str]],
    start_conversation: bool = False,
    language: LanguageCode = "mr",
) -> GeminiResponse:
    """
    Generate a target language roleplay response for the selected
    scenario and role, including translations, corrections,
    natural expressions and contextual suggested replies.

    History format:
    [
        {"role": "user", "text": "Learner's message"},
        {"role": "model", "text": "AI's target language reply"}
    ]
    """

    locale = LANGUAGES[language]
    name = locale["name"]
    region = locale["region"]

    # Validate scenario
    scenario = SCENARIOS.get(scenario_id)

    if not scenario:
        raise ValueError(f"Unknown scenario: {scenario_id}")

    # Validate role
    if role_id not in scenario["roles"]:
        raise ValueError(
            f"Role '{role_id}' is not available in scenario '{scenario_id}'"
        )

    role_label = ROLE_LABELS.get(role_id)

    if not role_label:
        raise ValueError(f"Unknown role: {role_id}")

    # Build scenario-specific system prompt
    system_prompt = f"""
{scenario["system_prompt"]}

YOUR SELECTED ROLE:
You must act specifically as {role_label}.

SCENARIO:
{scenario["title"]}

IMPORTANT:
- Stay in character throughout the conversation.
- Do not switch to another role.
- Speak in simple, natural conversational {name}, using {locale["script"]} script.
- Set the roleplay in {region}.
- The learner may communicate in Hindi, English, {name}, or a mixture.
- Understand the learner's intended meaning before correcting them.
- If the learner speaks Hindi or English, help them express the same meaning in {name}.
- If the learner attempts {name}, correct genuine mistakes gently.
- Keep the conversation interactive and realistic.
- Ask one question at a time.
- Keep spoken responses short and beginner-friendly.
- Provide accurate Hindi and English translations.
- Provide contextual suggested replies from the learner's perspective.
- Return only the structured response requested.
"""

    # Append common learning assistance instructions
    system_prompt += "\n\n" + LEARNING_ASSISTANCE_PROMPT.format(**locale)

    # Start a new conversation
    if start_conversation:
        opening_instruction = scenario["opening_instruction"]

        system_prompt += (
            "\n\nThis is the opening turn. "
            "The learner has not spoken yet. "
            "Do not invent a learner mistake. "
            "Return empty correction and natural_phrase fields. "
            "Still provide translations and three suggested replies."
        )

        contents = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            f"Start the roleplay now. "
                            f"You are {role_label}. "
                            f"{opening_instruction}"
                        )
                    }
                ],
            }
        ]

    # Continue an existing conversation
    else:
        contents = [
            {
                "role": message["role"],
                "parts": [{"text": message["text"]}],
            }
            for message in history
        ]

    # Generate conversation and learning assistance
    # using a single Gemini API call
    response = client.models.generate_content(
        model=MODEL,
        contents=contents,
        config={
            "system_instruction": system_prompt,
            "response_mime_type": "application/json",
            "response_schema": GeminiResponse,
        },
    )

    # Return validated structured response
    if response.parsed:
        return response.parsed

    # Fallback JSON validation
    if response.text:
        return GeminiResponse.model_validate_json(response.text)

    raise RuntimeError("Gemini returned an empty response")
