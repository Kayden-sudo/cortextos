"""
Vertex AI client factory for mmrag.py.

Set MMRAG_GEMINI_CLIENT_FACTORY=mmrag_vertex_factory:make_client in the env
to route all mmrag embedding/generation calls through Vertex AI instead of
the consumer Gemini API (which is geo-blocked on this host).

SA key: /root/.config/nika/nika-gateway-sa.json
Project: gen-lang-client-0347157169 / Location: europe-west1
"""

import os

_SA_KEY_PATH = os.environ.get(
    "MMRAG_VERTEX_SA_KEY",
    "/root/.config/nika/nika-gateway-sa.json",
)
_VERTEX_PROJECT = os.environ.get("MMRAG_VERTEX_PROJECT", "gen-lang-client-0347157169")
_VERTEX_LOCATION = os.environ.get("MMRAG_VERTEX_LOCATION", "us-central1")


def make_client(api_key):  # api_key ignored — Vertex uses SA credentials
    from google.oauth2 import service_account
    from google import genai

    creds = service_account.Credentials.from_service_account_file(
        _SA_KEY_PATH,
        scopes=["https://www.googleapis.com/auth/cloud-platform"],
    )
    return genai.Client(
        vertexai=True,
        project=_VERTEX_PROJECT,
        location=_VERTEX_LOCATION,
        credentials=creds,
    )
