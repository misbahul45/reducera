from unittest.mock import MagicMock

import pytest

from config.memory_embedding import MEMORY_QUERY, MemoryManager


@pytest.fixture
def manager():
    embed_model = MagicMock()
    embed_model.get_text_embedding.return_value = [0.1, 0.2]
    embed_model.get_query_embedding.return_value = [0.3, 0.4]
    instance = MemoryManager(embed_model)
    instance.vector_store = MagicMock()
    instance.vector_store.search.return_value = []
    return instance


def test_upsert_stores_the_cleaned_text_with_its_embedding(manager):
    manager.upsert("u-1", "  suka   grafik \n visual ", memory_type="preference")

    items = manager.vector_store.upsert.call_args.args[0]
    assert len(items) == 1
    assert items[0].text == "suka grafik visual"
    assert list(items[0].embedding) == [0.1, 0.2]
    assert items[0].chunk_id.startswith("memory:u-1:")
    manager.embed_model.get_text_embedding.assert_called_once_with("suka grafik visual")


def test_every_memory_gets_its_own_chunk_id(manager):
    manager.upsert("u-1", "satu")
    manager.upsert("u-1", "satu")

    first, second = (call.args[0][0].chunk_id for call in manager.vector_store.upsert.call_args_list)
    assert first != second


def test_the_owner_and_type_cannot_be_overridden_through_the_free_metadata(manager):
    manager.upsert("u-1", "isi", memory_type="goal", metadata={"userId": "u-9", "memory_type": "evil", "lessonId": "L-1"})

    metadata = manager.vector_store.upsert.call_args.args[0][0].metadata
    assert metadata["userId"] == "u-1"
    assert metadata["memory_type"] == "goal"
    assert metadata["lessonId"] == "L-1"
    assert "timestamp" in metadata


def test_retrieve_filters_by_user_and_embeds_the_fixed_memory_query(manager):
    manager.retrieve("u-1", top_k=4)

    embedding, top_k, flt = manager.vector_store.search.call_args.args
    assert embedding == [0.3, 0.4] and top_k == 4
    assert flt == {"and": [{"eq": ["userId", "u-1"]}]}
    manager.embed_model.get_query_embedding.assert_called_once_with(MEMORY_QUERY)


def test_retrieve_adds_the_memory_type_when_given(manager):
    manager.retrieve("u-1", memory_type="goal")

    assert manager.vector_store.search.call_args.args[2] == {"and": [{"eq": ["userId", "u-1"]}, {"eq": ["memory_type", "goal"]}]}


def test_retrieve_returns_score_text_and_metadata(manager):
    manager.vector_store.search.return_value = [
        {"chunk_id": "m:1", "score": 0.6, "text": "isi", "metadata": {"userId": "u-1"}},
    ]

    assert manager.retrieve("u-1") == [{"score": 0.6, "text": "isi", "metadata": {"userId": "u-1"}}]


def test_a_failure_gives_an_empty_result_instead_of_an_exception(manager):
    manager.vector_store.search.side_effect = RuntimeError("down")

    assert manager.retrieve("u-1") == []
    assert manager.retrieve_as_string("u-1") == ""


def test_retrieve_as_string_joins_the_texts(manager):
    manager.vector_store.search.return_value = [
        {"chunk_id": "m:1", "score": 0.6, "text": "satu", "metadata": {}},
        {"chunk_id": "m:2", "score": 0.5, "text": "dua", "metadata": {}},
    ]

    assert manager.retrieve_as_string("u-1") == "satu\ndua"
