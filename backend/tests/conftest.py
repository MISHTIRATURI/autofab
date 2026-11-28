
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app as backend_app


@pytest.fixture
def client(tmp_path, monkeypatch):
    test_database = tmp_path / "test_autofab.db"

    monkeypatch.setattr(backend_app, "DB_PATH", test_database)

    backend_app.initialize_database()

    backend_app.app.config.update({
        "TESTING": True
    })

    with backend_app.app.test_client() as test_client:
        yield test_client
