
import os
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from google import genai
from pydantic import BaseModel, Field

from app.prompts import SCENARIOS


ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ENV_PATH)

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY is missing from backend/.env")

client = genai.Client(api_key=API_KEY)


class GeminiResponse(BaseModel):
    marathi_response: str = Field(
        description="The character's spoken reply in Marathi"
    )
    hindi_explanation: str = Field(
        description="Hindi meaning of the Marathi reply"
    )
    correction: Optional[str] = Field(
        default=None,
        description="Corrected Marathi version of the learner's sentence, if needed"
    )
    natural_phrase: Optional[str] = Field(
        default=None,
        description="A more natural Marathi expression, if useful"
    )


ROLE_LABELS = {
    "landlord": "a landlord",
    "broker": "a property broker",
    "bus_conductor": "a bus conductor",
    "auto_driver": "an auto-rickshaw driver",
    "cab_driver": "a cab driver",
    "local_resident": "a local Pune resident",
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
) -> GeminiResponse:
    """
    Generate a Marathi roleplay response for the selected scenario and role.

    History format:
    [
        {"role": "user", "text": "Learner's message"},
        {"role": "model", "text": "AI's Marathi reply"}
    ]
    """

    scenario = SCENARIOS.get(scenario_id)

    if not scenario:
        raise ValueError(f"Unknown scenario: {scenario_id}")

    if role_id not in scenario["roles"]:
        raise ValueError(
            f"Role '{role_id}' is not available in scenario '{scenario_id}'"
        )

    role_label = ROLE_LABELS.get(role_id)

    if not role_label:
        raise ValueError(f"Unknown role: {role_id}")

    system_prompt = f"""
{scenario["system_prompt"]}

YOUR SELECTED ROLE:
You must act specifically as {role_label}.

SCENARIO:
{scenario["title"]}

IMPORTANT:
- Stay in character throughout the conversation.
- Do not switch to another role.
- Speak in simple, natural conversational Marathi.
- The learner may communicate in Hindi, Marathi, or a mixture.
- Understand the learner's intended meaning before correcting them.
- If the learner speaks Hindi, help them express the same meaning in Marathi.
- If the learner attempts Marathi, correct genuine mistakes gently.
- Keep the conversation interactive and realistic.
- Ask one question at a time.
- Provide the Hindi explanation of your Marathi reply.
- Return only the structured response requested.
"""

    if start_conversation:
        opening_instruction = scenario["opening_instruction"]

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

    else:
        contents = [
            {
                "role": message["role"],
                "parts": [{"text": message["text"]}],
            }
            for message in history
        ]

    response = client.models.generate_content(
        model=MODEL,
        contents=contents,
        config={
            "system_instruction": system_prompt,
            "response_mime_type": "application/json",
            "response_schema": GeminiResponse,
        },
    )

    if response.parsed:
        return response.parsed

    if response.text:
        return GeminiResponse.model_validate_json(response.text)

    raise RuntimeError("Gemini returned an empty response")
