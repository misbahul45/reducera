from unittest.mock import MagicMock, patch

import numpy as np
import pytest

from config import providers
from config.envs import ENVS
from config.providers import HuggingFaceEmbedding, MistralEmbedding, resolve_embedding_endpoint

DIM = 4


def make_embedding(token="hf-test", dimensions=DIM):
    return HuggingFaceEmbedding(
        model_name="org/model",
        endpoint="https://hf.example/models/org/model",
        token=token,
        dimensions=dimensions,
    )


def response(status=200, payload=None):
    result = MagicMock()
    result.status_code = status
    result.json.return_value = payload
    return result


def test_endpoint_template_substitutes_model():
    url = resolve_embedding_endpoint(
        "https://router.example/models/{model}/pipeline/feature-extraction", "org/model"
    )
    assert url == "https://router.example/models/org/model/pipeline/feature-extraction"


def test_dedicated_endpoint_without_placeholder_is_unchanged():
    assert resolve_embedding_endpoint("https://dedicated.example/", "org/model") == "https://dedicated.example/"


def test_batch_uses_single_request_and_bearer_token():
    matrix = np.arange(2 * DIM, dtype=float).reshape(2, DIM).tolist()
    with patch.object(providers.requests, "post", return_value=response(200, matrix)) as post:
        vectors = make_embedding()._get_text_embeddings(["a", "b"])

    assert len(vectors) == 2 and len(vectors[0]) == DIM
    assert post.call_count == 1
    assert post.call_args.kwargs["json"] == {"inputs": ["a", "b"]}
    assert post.call_args.kwargs["headers"] == {"Authorization": "Bearer hf-test"}


def test_empty_batch_makes_no_request():
    with patch.object(providers.requests, "post") as post:
        assert make_embedding()._get_text_embeddings([]) == []
    post.assert_not_called()


def test_token_level_output_is_mean_pooled():
    tokens = np.ones((1, 3, DIM)).tolist()
    with patch.object(providers.requests, "post", return_value=response(200, tokens)):
        vector = make_embedding()._get_query_embedding("q")

    assert vector == [1.0] * DIM


def test_dimension_mismatch_is_rejected():
    matrix = np.zeros((1, DIM + 1)).tolist()
    with patch.object(providers.requests, "post", return_value=response(200, matrix)):
        with pytest.raises(RuntimeError, match="EMBEDDING_DIM"):
            make_embedding()._get_text_embedding("x")


def test_missing_token_fails_before_any_request():
    with patch.object(providers.requests, "post") as post:
        with pytest.raises(RuntimeError, match="HF_TOKEN"):
            make_embedding(token="")._get_text_embedding("x")
    post.assert_not_called()


def test_transient_status_is_retried_then_succeeds():
    ok = response(200, np.zeros((1, DIM)).tolist())
    with patch.object(providers.requests, "post", side_effect=[response(503), ok]) as post, patch.object(
        providers.time, "sleep"
    ):
        make_embedding()._get_text_embedding("x")

    assert post.call_count == 2


def test_client_error_is_not_retried():
    with patch.object(providers.requests, "post", return_value=response(401)) as post, patch.object(
        providers.time, "sleep"
    ):
        with pytest.raises(RuntimeError, match="401"):
            make_embedding()._get_text_embedding("x")

    assert post.call_count == 1


def test_retries_are_bounded():
    with patch.object(providers.requests, "post", return_value=response(503)) as post, patch.object(
        providers.time, "sleep"
    ):
        with pytest.raises(RuntimeError, match="attempts"):
            make_embedding()._get_text_embedding("x")

    assert post.call_count == providers.MAX_ATTEMPTS


def test_error_payload_is_rejected():
    with patch.object(providers.requests, "post", return_value=response(200, {"error": "loading"})):
        with pytest.raises(RuntimeError, match="error payload"):
            make_embedding()._get_text_embedding("x")


def set_chat_env(monkeypatch, temperature=None):
    monkeypatch.setitem(ENVS, "OPENAI_API_KEY", "sk-test")
    monkeypatch.setitem(ENVS, "OPENAI_BASE_URL", "https://llm.example/v1")
    monkeypatch.setitem(ENVS, "OPENAI_MODEL_FLASH", "fast-model")
    monkeypatch.setitem(ENVS, "OPENAI_MODEL_THINKING", "deep-model")
    monkeypatch.setitem(ENVS, "OPENAI_MAX_TOKENS", 321)
    monkeypatch.setitem(ENVS, "OPENAI_THINKING_MAX_TOKENS", 4321)
    monkeypatch.setitem(ENVS, "OPENAI_FLASH_TEMPERATURE", temperature)


def test_flash_is_the_default_mode_and_uses_flash_settings(monkeypatch):
    set_chat_env(monkeypatch)

    chat = providers.build_chat_model()

    assert chat.model_name == "fast-model"
    assert chat.openai_api_base == "https://llm.example/v1"
    assert chat.max_tokens == 321
    assert chat.temperature is None


def test_thinking_mode_uses_thinking_model_and_larger_token_budget(monkeypatch):
    set_chat_env(monkeypatch)

    chat = providers.build_chat_model("thinking")

    assert chat.model_name == "deep-model"
    assert chat.openai_api_base == "https://llm.example/v1"
    assert chat.max_tokens == 4321


def test_flash_temperature_is_applied_only_when_configured(monkeypatch):
    set_chat_env(monkeypatch, temperature=0.2)

    assert providers.build_chat_model("flash").temperature == 0.2


def test_thinking_mode_never_sends_a_temperature(monkeypatch):
    set_chat_env(monkeypatch, temperature=0.2)

    assert providers.build_chat_model("thinking").temperature is None


def test_embedding_model_reads_environment(monkeypatch):
    monkeypatch.setitem(ENVS, "EMBEDDING_PROVIDER", "huggingface")
    monkeypatch.setitem(ENVS, "HF_EMBEDDING_MODEL", "org/other")
    monkeypatch.setitem(ENVS, "HF_EMBEDDING_URL", "https://router.example/{model}/fe")
    monkeypatch.setitem(ENVS, "HF_TOKEN", "hf-x")
    monkeypatch.setitem(ENVS, "EMBEDDING_DIM", 8)

    model = providers.build_embedding_model()

    assert model.endpoint == "https://router.example/org/other/fe"
    assert model.dimensions == 8
    assert model.token == "hf-x"


def make_mistral(api_key="mk-test", dimensions=DIM):
    return MistralEmbedding(
        model_name="mistral-embed",
        endpoint="https://mistral.example/v1/embeddings",
        api_key=api_key,
        dimensions=dimensions,
    )


def mistral_payload(rows):
    return {"data": [{"index": index, "embedding": row} for index, row in enumerate(rows)]}


def test_mistral_batch_sends_model_input_and_bearer_key():
    rows = np.arange(2 * DIM, dtype=float).reshape(2, DIM).tolist()
    with patch.object(providers.requests, "post", return_value=response(200, mistral_payload(rows))) as post:
        vectors = make_mistral()._get_text_embeddings(["a", "b"])

    assert vectors == rows
    assert post.call_count == 1
    assert post.call_args.args[0] == "https://mistral.example/v1/embeddings"
    assert post.call_args.kwargs["json"] == {"model": "mistral-embed", "input": ["a", "b"]}
    assert post.call_args.kwargs["headers"] == {"Authorization": "Bearer mk-test"}


def test_mistral_rows_are_reordered_by_index():
    payload = {
        "data": [
            {"index": 1, "embedding": [2.0] * DIM},
            {"index": 0, "embedding": [1.0] * DIM},
        ]
    }
    with patch.object(providers.requests, "post", return_value=response(200, payload)):
        vectors = make_mistral()._get_text_embeddings(["first", "second"])

    assert vectors == [[1.0] * DIM, [2.0] * DIM]


def test_mistral_empty_batch_makes_no_request():
    with patch.object(providers.requests, "post") as post:
        assert make_mistral()._get_text_embeddings([]) == []
    post.assert_not_called()


def test_mistral_missing_key_fails_before_any_request():
    with patch.object(providers.requests, "post") as post:
        with pytest.raises(RuntimeError, match="MISTRAL_API_KEY"):
            make_mistral(api_key="")._get_text_embedding("x")
    post.assert_not_called()


def test_mistral_dimension_mismatch_is_rejected():
    payload = mistral_payload(np.zeros((1, DIM + 1)).tolist())
    with patch.object(providers.requests, "post", return_value=response(200, payload)):
        with pytest.raises(RuntimeError, match="EMBEDDING_DIM"):
            make_mistral()._get_text_embedding("x")


def test_mistral_row_count_mismatch_is_rejected():
    payload = mistral_payload(np.zeros((1, DIM)).tolist())
    with patch.object(providers.requests, "post", return_value=response(200, payload)):
        with pytest.raises(RuntimeError, match="unexpected payload"):
            make_mistral()._get_text_embeddings(["a", "b"])


def test_mistral_error_payload_is_rejected():
    with patch.object(providers.requests, "post", return_value=response(200, {"message": "bad"})):
        with pytest.raises(RuntimeError, match="unexpected payload"):
            make_mistral()._get_text_embedding("x")


def test_mistral_transient_status_is_retried_then_succeeds():
    ok = response(200, mistral_payload(np.zeros((1, DIM)).tolist()))
    with patch.object(providers.requests, "post", side_effect=[response(429), ok]) as post, patch.object(
        providers.time, "sleep"
    ):
        make_mistral()._get_text_embedding("x")

    assert post.call_count == 2


def test_mistral_client_error_is_not_retried():
    with patch.object(providers.requests, "post", return_value=response(401)) as post, patch.object(
        providers.time, "sleep"
    ):
        with pytest.raises(RuntimeError, match="401"):
            make_mistral()._get_text_embedding("x")

    assert post.call_count == 1


def test_mistral_retries_are_bounded():
    with patch.object(providers.requests, "post", return_value=response(503)) as post, patch.object(
        providers.time, "sleep"
    ):
        with pytest.raises(RuntimeError, match="attempts"):
            make_mistral()._get_text_embedding("x")

    assert post.call_count == providers.MAX_ATTEMPTS


def test_mistral_embedding_model_reads_environment(monkeypatch):
    monkeypatch.setitem(ENVS, "EMBEDDING_PROVIDER", "mistral")
    monkeypatch.setitem(ENVS, "MISTRAL_EMBEDDING_MODEL", "mistral-embed")
    monkeypatch.setitem(ENVS, "MISTRAL_BASE_URL", "https://mistral.example/v1/")
    monkeypatch.setitem(ENVS, "MISTRAL_API_KEY", "mk-x")
    monkeypatch.setitem(ENVS, "EMBEDDING_DIM", 1024)

    model = providers.build_embedding_model()

    assert isinstance(model, MistralEmbedding)
    assert model.endpoint == "https://mistral.example/v1/embeddings"
    assert model.api_key == "mk-x"
    assert model.dimensions == 1024
    assert model.embed_batch_size == providers.MISTRAL_EMBED_BATCH_SIZE


def test_unknown_embedding_provider_lists_the_supported_ones(monkeypatch):
    monkeypatch.setitem(ENVS, "EMBEDDING_PROVIDER", "nope")

    with pytest.raises(ValueError, match="'mistral' or 'huggingface'"):
        providers.build_embedding_model()


def test_the_mistral_key_is_used_when_it_is_set(monkeypatch):
    monkeypatch.setitem(ENVS, "MISTRAL_API_KEY", "mk-own")
    monkeypatch.setitem(ENVS, "OPENAI_API_KEY", "sk-other")
    monkeypatch.setitem(ENVS, "OPENAI_BASE_URL", "https://api.mistral.ai/v1")

    assert providers.mistral_api_key() == "mk-own"


def test_the_llm_key_is_reused_only_when_the_llm_gateway_is_mistral(monkeypatch):
    monkeypatch.setitem(ENVS, "MISTRAL_API_KEY", "")
    monkeypatch.setitem(ENVS, "OPENAI_API_KEY", "sk-llm")

    monkeypatch.setitem(ENVS, "OPENAI_BASE_URL", "https://api.mistral.ai/v1")
    assert providers.mistral_api_key() == "sk-llm"

    monkeypatch.setitem(ENVS, "OPENAI_BASE_URL", "https://api.openai.com/v1")
    assert providers.mistral_api_key() == ""
