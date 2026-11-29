from unittest.mock import MagicMock, patch

import pytest
import requests

from config import vector_store as module
from config.vector_store import UPSERT_BATCH_SIZE, ApiVectorStore, VectorItem
from errors.types import CrossServiceError


def response(status=200, data=None, text=""):
    result = MagicMock()
    result.status_code = status
    result.json.return_value = {"data": data}
    result.text = text
    return result


def item(index):
    return VectorItem(chunk_id=f"c:{index}", text=f"t{index}", embedding=[1, 2, 3], metadata={"source": "s"})


@pytest.fixture
def send():
    with patch.object(module, "send_signed") as mocked, patch.object(module.time, "sleep"):
        yield mocked


def test_an_unknown_collection_is_refused():
    with pytest.raises(ValueError):
        ApiVectorStore("other")


def test_upsert_sends_items_in_batches_and_sums_the_stored_counts(send):
    sizes = []

    def reply(method, url, **kwargs):
        sizes.append(len(kwargs["json_body"]["items"]))
        return response(200, {"upserted": len(kwargs["json_body"]["items"])})

    send.side_effect = reply

    stored = ApiVectorStore("knowledge").upsert([item(i) for i in range(UPSERT_BATCH_SIZE * 2 + 6)])

    assert stored == UPSERT_BATCH_SIZE * 2 + 6
    assert sizes == [UPSERT_BATCH_SIZE, UPSERT_BATCH_SIZE, 6]


def test_upsert_payload_uses_the_internal_contract_and_plain_floats(send):
    send.return_value = response(200, {"upserted": 1})

    ApiVectorStore("memory").upsert([item(1)])

    method, url = send.call_args.args
    body = send.call_args.kwargs["json_body"]
    assert method == "POST" and url.endswith("/internal/vectors/upsert")
    assert body == {
        "collection": "memory",
        "items": [{"chunk_id": "c:1", "text": "t1", "embedding": [1.0, 2.0, 3.0], "metadata": {"source": "s"}}],
    }
    assert all(isinstance(value, float) for value in body["items"][0]["embedding"])


def test_upsert_of_nothing_makes_no_request(send):
    assert ApiVectorStore("knowledge").upsert([]) == 0
    send.assert_not_called()


def test_search_sends_the_filter_only_when_there_is_one(send):
    send.return_value = response(200, {"matches": []})
    store = ApiVectorStore("knowledge")

    store.search([0.1], 5)
    assert "filter" not in send.call_args.kwargs["json_body"]

    store.search([0.1], 5, {"eq": ["status", "PUBLISHED"]})
    body = send.call_args.kwargs["json_body"]
    assert body["filter"] == {"eq": ["status", "PUBLISHED"]}
    assert body["collection"] == "knowledge" and body["top_k"] == 5 and body["embedding"] == [0.1]


def test_search_maps_matches_to_plain_dicts(send):
    send.return_value = response(
        200,
        {"matches": [{"chunk_id": "a:0", "score": 0.75, "text": "teks", "metadata": {"concept_ids": ["c1"]}}]},
    )

    found = ApiVectorStore("knowledge").search([0.1], 3)

    assert found == [{"chunk_id": "a:0", "score": 0.75, "text": "teks", "metadata": {"concept_ids": ["c1"]}}]


def test_prune_sends_the_source_and_the_ids_to_keep(send):
    send.return_value = response(200, {"pruned": 2})

    pruned = ApiVectorStore("knowledge").prune("src", ["src:0", "src:1"])

    assert pruned == 2
    assert send.call_args.kwargs["json_body"] == {"collection": "knowledge", "source": "src", "keep_chunk_ids": ["src:0", "src:1"]}


def test_a_transient_status_is_retried_then_succeeds(send):
    send.side_effect = [response(503), response(200, {"pruned": 0})]

    assert ApiVectorStore("knowledge").prune("src", []) == 0
    assert send.call_count == 2


def test_a_connection_error_is_retried_then_succeeds(send):
    send.side_effect = [requests.ConnectionError("down"), response(200, {"pruned": 0})]

    assert ApiVectorStore("knowledge").prune("src", []) == 0
    assert send.call_count == 2


def test_retries_are_bounded(send):
    send.return_value = response(503)

    with pytest.raises(CrossServiceError) as caught:
        ApiVectorStore("knowledge").prune("src", [])

    assert send.call_count == module.MAX_ATTEMPTS
    assert caught.value.details["attempts"] == module.MAX_ATTEMPTS


def test_rejected_credentials_are_not_retried(send):
    send.return_value = response(401)

    with pytest.raises(CrossServiceError) as caught:
        ApiVectorStore("knowledge").prune("src", [])

    assert send.call_count == 1
    assert caught.value.details["reason"] == "service_credentials_rejected"


def test_a_validation_failure_is_not_retried_and_keeps_the_body(send):
    send.return_value = response(400, text="embedding must be 1024 finite numbers")

    with pytest.raises(CrossServiceError) as caught:
        ApiVectorStore("knowledge").search([0.1], 3)

    assert send.call_count == 1
    assert "1024" in caught.value.details["body"]


def test_a_missing_service_secret_is_reported_without_retrying(send):
    send.side_effect = RuntimeError("INTERNAL_AI_API_SECRET is not configured")

    with pytest.raises(CrossServiceError) as caught:
        ApiVectorStore("knowledge").prune("src", [])

    assert send.call_count == 1
    assert caught.value.details["reason"] == "service_secret_missing"
