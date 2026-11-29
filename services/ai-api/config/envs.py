import os
from typing import TypedDict
from dotenv import load_dotenv

load_dotenv()

class ENVConfig(TypedDict):
    PORT: int
    APP_VERSION: str
    NEST_API: str
    OPENAI_API_KEY: str
    OPENAI_BASE_URL: str
    OPENAI_MODEL_FLASH: str
    OPENAI_MODEL_THINKING: str
    OPENAI_MAX_TOKENS: int
    OPENAI_THINKING_MAX_TOKENS: int
    OPENAI_FLASH_TEMPERATURE: float | None
    LLM_PROVIDER: str
    LLM_ROUTES: str
    MISTRAL_API_KEY: str
    MISTRAL_BASE_URL: str
    MISTRAL_MODEL_FLASH: str
    MISTRAL_MODEL_THINKING: str
    MISTRAL_MAX_TOKENS: int
    MISTRAL_THINKING_MAX_TOKENS: int
    MISTRAL_FLASH_TEMPERATURE: float | None
    MISTRAL_THINKING_TEMPERATURE: float | None
    EMBEDDING_PROVIDER: str
    MISTRAL_EMBEDDING_MODEL: str
    HF_TOKEN: str
    HF_EMBEDDING_MODEL: str
    HF_EMBEDDING_URL: str
    EMBEDDING_DIM: int
    WEB_URL: str
    ADMIN_URL: str
    TAVILY_API_KEY: str
    REDIS_URL: str
    TASK_BACKEND: str
    AI_API_PUBLIC_URL: str
    QSTASH_TOKEN: str
    QSTASH_URL: str
    QSTASH_CURRENT_SIGNING_KEY: str
    QSTASH_NEXT_SIGNING_KEY: str
    QSTASH_CHAT_PARALLELISM: int


ENVS: ENVConfig = {
    "PORT": int(os.getenv("PORT", 3003)),
    "APP_VERSION": os.getenv("APP_VERSION", "v1"),
    "NEST_API": os.getenv("NEST_API", "http://api:3002/api/v1"),
    "OPENAI_API_KEY": os.getenv("OPENAI_API_KEY", ""),
    "OPENAI_BASE_URL": os.getenv("OPENAI_BASE_URL") or "https://api.openai.com/v1",
    "OPENAI_MODEL_FLASH": os.getenv("OPENAI_MODEL_FLASH") or "gpt-4.1-mini",
    "OPENAI_MODEL_THINKING": os.getenv("OPENAI_MODEL_THINKING") or "gpt-5-mini",
    "OPENAI_MAX_TOKENS": int(os.getenv("OPENAI_MAX_TOKENS") or 8192),
    "OPENAI_THINKING_MAX_TOKENS": int(os.getenv("OPENAI_THINKING_MAX_TOKENS") or 16000),
    "OPENAI_FLASH_TEMPERATURE": float(os.getenv("OPENAI_FLASH_TEMPERATURE"))
    if os.getenv("OPENAI_FLASH_TEMPERATURE")
    else None,
    "LLM_PROVIDER": (os.getenv("LLM_PROVIDER") or "openai").strip().lower(),
    "LLM_ROUTES": os.getenv("LLM_ROUTES", ""),
    "MISTRAL_API_KEY": os.getenv("MISTRAL_API_KEY", ""),
    "MISTRAL_BASE_URL": os.getenv("MISTRAL_BASE_URL") or "https://api.mistral.ai/v1",
    "MISTRAL_MODEL_FLASH": os.getenv("MISTRAL_MODEL_FLASH") or "mistral-small-latest",
    "MISTRAL_MODEL_THINKING": os.getenv("MISTRAL_MODEL_THINKING") or "magistral-medium-latest",
    "MISTRAL_MAX_TOKENS": int(os.getenv("MISTRAL_MAX_TOKENS") or 8192),
    "MISTRAL_THINKING_MAX_TOKENS": int(os.getenv("MISTRAL_THINKING_MAX_TOKENS") or 16000),
    "MISTRAL_FLASH_TEMPERATURE": float(os.getenv("MISTRAL_FLASH_TEMPERATURE") or 0.3),
    "MISTRAL_THINKING_TEMPERATURE": float(os.getenv("MISTRAL_THINKING_TEMPERATURE") or 0.7),
    "EMBEDDING_PROVIDER": (os.getenv("EMBEDDING_PROVIDER") or "mistral").strip().lower(),
    "MISTRAL_EMBEDDING_MODEL": os.getenv("MISTRAL_EMBEDDING_MODEL") or "mistral-embed",
    "HF_TOKEN": os.getenv("HF_TOKEN", ""),
    "HF_EMBEDDING_MODEL": os.getenv("HF_EMBEDDING_MODEL") or "BAAI/bge-m3",
    "HF_EMBEDDING_URL": os.getenv("HF_EMBEDDING_URL")
    or "https://router.huggingface.co/hf-inference/models/{model}/pipeline/feature-extraction",
    "EMBEDDING_DIM": int(os.getenv("EMBEDDING_DIM") or 1024),
    "WEB_URL": os.getenv("WEB_URL", "http://web:3000"),
    "ADMIN_URL": os.getenv("ADMIN_URL", "http://localhost/admin"),
    "TAVILY_API_KEY": os.getenv("TAVILY_API_KEY", ""),
    "REDIS_URL": os.getenv("REDIS_URL", "redis://redis:6379/0"),
    "TASK_BACKEND": (os.getenv("TASK_BACKEND") or "inline").strip().lower(),
    "AI_API_PUBLIC_URL": os.getenv("AI_API_PUBLIC_URL", ""),
    "QSTASH_TOKEN": os.getenv("QSTASH_TOKEN", ""),
    "QSTASH_URL": os.getenv("QSTASH_URL", ""),
    "QSTASH_CURRENT_SIGNING_KEY": os.getenv("QSTASH_CURRENT_SIGNING_KEY", ""),
    "QSTASH_NEXT_SIGNING_KEY": os.getenv("QSTASH_NEXT_SIGNING_KEY", ""),
    "QSTASH_CHAT_PARALLELISM": int(os.getenv("QSTASH_CHAT_PARALLELISM") or 10),
}


