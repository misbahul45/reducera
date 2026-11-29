import logging
from unittest.mock import MagicMock, patch

import pytest

from config.retrieval_governance import Governance, GovernanceError, RetrievalScope, build_vector_filter

_PATCHES = [
    patch("config.embedding_pipeline.build_embedding_model", new=MagicMock()),
    patch("config.embedding_pipeline.build_chat_model", new=MagicMock()),
    patch("config.embedding_pipeline.SemanticSplitterNodeParser", new=MagicMock()),
    patch("config.embedding_pipeline.SentenceSplitter", new=MagicMock()),
]


@pytest.fixture(autouse=True)
def _heavy_collaborators():
    for p in _PATCHES:
        p.start()
    yield
    for p in _PATCHES:
        p.stop()


def _pipeline(**kwargs):
    from config.embedding_pipeline import EmbeddingPipeline

    pipeline = EmbeddingPipeline(**kwargs)
    pipeline.embed_model = MagicMock()
    pipeline.embed_model.get_query_embedding.return_value = [0.5, 0.5]
    pipeline.embed_model.get_text_embedding_batch.side_effect = lambda texts: [[float(i), 1.0] for i, _ in enumerate(texts)]
    pipeline.vector_store = MagicMock()
    pipeline.vector_store.search.return_value = []
    return pipeline


def _hit(chunk_id, score=0.9, text="isi", **extra):
    return {"chunk_id": chunk_id, "score": score, "text": text, "metadata": {"chunk_id": chunk_id, **extra}}


SCOPE = RetrievalScope("u-1", "ACCOUNTING")


def test_default_translation_disabled():
    assert _pipeline().enable_translation is False


def test_explicit_translation_flag_respected():
    assert _pipeline(enable_translation=True).enable_translation is True
    assert _pipeline(enable_translation=False).enable_translation is False


def test_translate_short_circuits_when_disabled():
    assert _pipeline(enable_translation=False).translate("hello world") == "hello world"


def test_retrieve_returns_empty_when_disabled():
    pipeline = _pipeline(enable_retrieval=False)

    assert pipeline.retrieve("query", scope=SCOPE) == []
    pipeline.embed_model.get_query_embedding.assert_not_called()
    pipeline.vector_store.search.assert_not_called()


def test_llm_prompt_uses_thinking_model_only_when_thinking_is_enabled():
    pipeline = _pipeline(enable_thinking=True)
    pipeline.llm = MagicMock()
    pipeline.llm_thinking = MagicMock()
    pipeline.llm_thinking.invoke.return_value.content = " deep "
    pipeline.llm.invoke.return_value.content = " fast "

    assert pipeline.llm_prompt("q") == "deep"

    pipeline.enable_thinking = False
    assert pipeline.llm_prompt("q") == "fast"


def test_a_retrieval_without_a_scope_is_refused_before_the_store_is_touched():
    pipeline = _pipeline()

    with pytest.raises(TypeError):
        pipeline.retrieve("query")
    with pytest.raises(GovernanceError):
        pipeline.retrieve("query", scope=None)

    pipeline.embed_model.get_query_embedding.assert_not_called()
    pipeline.vector_store.search.assert_not_called()


def test_the_scope_filter_and_the_query_embedding_reach_the_store():
    pipeline = _pipeline()
    pipeline.vector_store.search.return_value = [_hit("a:0")]

    pipeline.retrieve("query", scope=SCOPE, top_k=5)

    embedding, top_k, sent = pipeline.vector_store.search.call_args.args
    assert embedding == [0.5, 0.5]
    assert top_k == 5
    assert sent == build_vector_filter(SCOPE)
    pipeline.embed_model.get_query_embedding.assert_called_once_with("query")


def test_a_scope_without_concepts_runs_one_search_and_returns_text_score_and_metadata():
    pipeline = _pipeline()
    pipeline.vector_store.search.return_value = [_hit("a:0", 0.8, "teks", concept_ids=["c1"])]

    results = pipeline.retrieve("query", scope=SCOPE)

    assert pipeline.vector_store.search.call_count == 1
    assert results == [{"score": 0.8, "text": "teks", "metadata": {"chunk_id": "a:0", "concept_ids": ["c1"]}}]


def test_enough_concept_hits_make_the_second_search_unnecessary():
    pipeline = _pipeline()
    pipeline.vector_store.search.return_value = [_hit("a:0"), _hit("b:0"), _hit("c:0")]

    results = pipeline.retrieve("query", scope=RetrievalScope("u-1", "ACCOUNTING", concept_ids=("c1",)), top_k=10)

    assert pipeline.vector_store.search.call_count == 1
    assert [r["metadata"]["chunk_id"] for r in results] == ["a:0", "b:0", "c:0"]
    sent = pipeline.vector_store.search.call_args.args[2]
    assert {"any": ["concept_ids", ["c1"]]} in sent["and"]


def test_few_concept_hits_are_topped_up_with_domain_wide_hits_without_repeats_and_concept_hits_first():
    pipeline = _pipeline()
    pipeline.vector_store.search.side_effect = [
        [_hit("a:0")],
        [_hit("a:0"), _hit("b:0"), _hit("c:0"), _hit("d:0")],
    ]

    results = pipeline.retrieve("query", scope=RetrievalScope("u-1", "ACCOUNTING", concept_ids=("c1",)), top_k=3)

    assert [r["metadata"]["chunk_id"] for r in results] == ["a:0", "b:0", "c:0"]
    first, second = (call.args[2] for call in pipeline.vector_store.search.call_args_list)
    assert len(first["and"]) == 4 and len(second["and"]) == 3


def test_the_widening_search_reuses_the_query_embedding():
    pipeline = _pipeline()
    pipeline.vector_store.search.side_effect = [[], []]

    pipeline.retrieve("query", scope=RetrievalScope("u-1", "ACCOUNTING", concept_ids=("c1",)))

    assert pipeline.vector_store.search.call_count == 2
    pipeline.embed_model.get_query_embedding.assert_called_once_with("query")


def test_the_second_search_never_widens_the_access_rule():
    pipeline = _pipeline()
    pipeline.vector_store.search.side_effect = [[], []]

    pipeline.retrieve("query", scope=RetrievalScope("u-1", "ACCOUNTING", concept_ids=("c1",)))

    for call in pipeline.vector_store.search.call_args_list:
        conditions = call.args[2]["and"]
        assert conditions[0] == {"eq": ["status", "PUBLISHED"]}
        assert conditions[2]["or"][1]["and"][1] == {"eq": ["owner_id", "u-1"]}


def test_the_retrieval_log_names_ids_and_never_the_query_or_the_text(caplog):
    pipeline = _pipeline()
    pipeline.vector_store.search.return_value = [_hit("a:0", text="RAHASIA ISI CHUNK")]

    with caplog.at_level(logging.INFO, logger="embedding_pipeline"):
        pipeline.retrieve("pertanyaan rahasia pelajar", scope=SCOPE)

    logged = " ".join(r.getMessage() for r in caplog.records)
    assert "a:0" in logged and "u-1" in logged and "ACCOUNTING" in logged
    assert "RAHASIA" not in logged and "pertanyaan" not in logged


GOVERNANCE = Governance(doc_kind="concept-outline", domain_id="ACCOUNTING", status="PUBLISHED", access_scope="PLATFORM", concept_ids=("c1",))


def _upsert(pipeline, metadata=None, governance=GOVERNANCE, chunks=("satu", "dua")):
    pipeline.smart_chunker = MagicMock(chunk=MagicMock(return_value=list(chunks)))
    stored = pipeline.upsert_document("isi dokumen", "golden:c1", metadata=metadata, governance=governance)
    return stored, pipeline.vector_store.upsert.call_args.args[0] if pipeline.vector_store.upsert.called else []


def test_a_write_without_governance_is_refused_before_anything_is_embedded():
    pipeline = _pipeline()
    pipeline.smart_chunker = MagicMock()

    with pytest.raises(TypeError):
        pipeline.upsert_document("isi", "golden:c1", metadata={})
    with pytest.raises(GovernanceError):
        pipeline.upsert_document("isi", "golden:c1", metadata={}, governance=None)

    pipeline.smart_chunker.chunk.assert_not_called()
    pipeline.embed_model.get_text_embedding_batch.assert_not_called()
    pipeline.vector_store.upsert.assert_not_called()


def test_every_chunk_carries_the_governance_keys_and_its_own_chunk_id():
    _, items = _upsert(_pipeline(), metadata={"source_kind": "golden-graph"})

    assert [item.chunk_id for item in items] == ["golden:c1:0", "golden:c1:1"]
    assert [item.metadata["chunk_id"] for item in items] == ["golden:c1:0", "golden:c1:1"]
    for item in items:
        assert item.metadata["status"] == "PUBLISHED" and item.metadata["access_scope"] == "PLATFORM"
        assert item.metadata["concept_ids"] == ["c1"] and item.metadata["schema_version"] == 1
        assert item.metadata["source_kind"] == "golden-graph" and item.metadata["source"] == "golden:c1"


def test_a_caller_cannot_override_a_governance_key_through_the_free_metadata():
    _, items = _upsert(
        _pipeline(),
        metadata={"status": "DRAFT", "access_scope": "OWNER", "owner_id": "u-9", "concept_ids": ["evil"], "chunk_id": "x"},
    )

    assert items[0].metadata["status"] == "PUBLISHED"
    assert items[0].metadata["access_scope"] == "PLATFORM"
    assert "owner_id" not in items[0].metadata
    assert items[0].metadata["concept_ids"] == ["c1"]
    assert items[0].metadata["chunk_id"] == "golden:c1:0"


def test_all_chunks_are_embedded_in_one_batch_and_stored_with_their_own_text_and_vector():
    pipeline = _pipeline()

    stored, items = _upsert(pipeline, chunks=("satu", "dua", "tiga"))

    pipeline.embed_model.get_text_embedding_batch.assert_called_once_with(["satu", "dua", "tiga"])
    assert stored == 3
    assert [item.text for item in items] == ["satu", "dua", "tiga"]
    assert [list(item.embedding) for item in items] == [[0.0, 1.0], [1.0, 1.0], [2.0, 1.0]]


def test_chunks_of_the_same_source_that_are_no_longer_produced_are_pruned():
    pipeline = _pipeline()

    _upsert(pipeline, chunks=("satu", "dua"))

    pipeline.vector_store.prune.assert_called_once_with("golden:c1", ["golden:c1:0", "golden:c1:1"])


def test_a_document_with_no_chunks_stores_nothing_and_clears_the_source():
    pipeline = _pipeline()

    stored, items = _upsert(pipeline, chunks=())

    assert stored == 0 and items == []
    pipeline.embed_model.get_text_embedding_batch.assert_not_called()
    pipeline.vector_store.upsert.assert_not_called()
    pipeline.vector_store.prune.assert_called_once_with("golden:c1", [])


def test_a_failure_of_the_store_surfaces_as_a_retrieval_error_not_a_raw_exception():
    from errors.types import RetrievalError

    pipeline = _pipeline()
    pipeline.vector_store.search.side_effect = RuntimeError("internal api error 402")

    with pytest.raises(RetrievalError) as caught:
        pipeline.retrieve("query", scope=SCOPE)

    assert "402" not in caught.value.message
    assert caught.value.details == {"reason": "RuntimeError"}


def test_a_failure_of_the_embedding_surfaces_as_a_retrieval_error_before_the_store_is_called():
    from errors.types import RetrievalError

    pipeline = _pipeline()
    pipeline.embed_model.get_query_embedding.side_effect = RuntimeError("Mistral embedding request failed with 402")

    with pytest.raises(RetrievalError) as caught:
        pipeline.retrieve("query", scope=SCOPE)

    assert "402" not in caught.value.message
    assert caught.value.details == {"reason": "RuntimeError"}
    pipeline.vector_store.search.assert_not_called()


def test_a_governance_error_is_not_turned_into_a_retrieval_error():
    pipeline = _pipeline()

    with pytest.raises(GovernanceError):
        pipeline.retrieve("query", scope="u-1")
