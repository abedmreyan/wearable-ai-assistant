"""Configuration settings for the audio processor."""
import os
from pydantic_settings import BaseSettings
from typing import Literal


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # DeepSeek API
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"
    
    # Azure Storage
    azure_storage_connection_string: str = ""
    azure_storage_container: str = "audio-uploads"
    
    # Azure Cosmos DB
    cosmos_endpoint: str = ""
    cosmos_key: str = ""
    cosmos_database: str = "wearable-ai"
    
    # Hugging Face (for pyannote)
    hf_token: str = ""
    
    # Model Settings
    whisper_model: Literal["tiny", "base", "small", "medium", "large-v3"] = "base"
    device: Literal["cpu", "cuda"] = "cpu"
    compute_type: Literal["int8", "float16", "float32"] = "int8"
    
    # Server Settings
    host: str = "0.0.0.0"
    port: int = 8000
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()

