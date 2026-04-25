from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql://postgres:postgres@localhost:5432/local_doc_ai"
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    postgres_db: str = "local_doc_ai"
    postgres_user: str = "postgres"
    postgres_password: str = "postgres"

    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.1"
    ollama_generate_timeout: float = 300.0
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"

    chunk_size: int = 900
    chunk_overlap: int = 180

    model_config = SettingsConfigDict(env_file=("../.env", ".env"), env_file_encoding="utf-8", extra="ignore")

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.database_url.startswith("postgresql://"):
            return self.database_url.replace("postgresql://", "postgresql+psycopg://", 1)
        return self.database_url


@lru_cache
def get_settings() -> Settings:
    return Settings()
