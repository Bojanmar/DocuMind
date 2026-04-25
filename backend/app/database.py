from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings


settings = get_settings()
engine = create_engine(settings.sqlalchemy_database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_pgvector(db: Session) -> bool:
    result = db.execute(
        text("select exists(select 1 from pg_extension where extname = 'vector')")
    ).scalar_one()
    return bool(result)


def init_db() -> None:
    from app import models  # noqa: F401

    try:
        _create_schema()
    except OperationalError as exc:
        if "does not exist" not in str(exc):
            raise
        _ensure_database_exists()
        _create_schema()


def _create_schema() -> None:
    with engine.begin() as conn:
        conn.execute(text("create extension if not exists vector"))
    Base.metadata.create_all(bind=engine)


def _ensure_database_exists() -> None:
    url = make_url(settings.sqlalchemy_database_url)
    database_name = url.database
    if not database_name:
        return
    maintenance_url = url.set(database="postgres")
    maintenance_engine = create_engine(maintenance_url, isolation_level="AUTOCOMMIT")
    quoted_name = '"' + database_name.replace('"', '""') + '"'
    with maintenance_engine.begin() as conn:
        exists = conn.execute(
            text("select 1 from pg_database where datname = :name"),
            {"name": database_name},
        ).scalar()
        if not exists:
            conn.execute(text(f"create database {quoted_name}"))
