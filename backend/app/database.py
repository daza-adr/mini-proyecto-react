import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker

load_dotenv()

database_url_value = os.getenv("DATABASE_URL")
if not database_url_value:
    raise RuntimeError("Falta la variable de entorno DATABASE_URL para PostgreSQL.")

database_url = make_url(database_url_value)
if database_url.drivername not in {
    "postgres",
    "postgresql",
    "postgresql+psycopg",
    "postgresql+psycopg2",
}:
    raise RuntimeError("DATABASE_URL debe ser una URL válida de PostgreSQL.")

database_url = database_url.set(drivername="postgresql+psycopg")
database_url = database_url.update_query_dict({"sslmode": "require"})

engine = create_engine(database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
