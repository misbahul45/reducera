from __future__ import annotations

import pytest
from langchain_core.messages import AIMessage, AIMessageChunk, HumanMessage

from config.model_router import (
    DEFAULT_TASK_MODES,
    ModelRouter,
    OutcomeLog,
    RoutingPolicy,
    estimate_complexity,
)
from errors.types import LLMError


class ScriptedModel:
    def __init__(self, *steps):
        self.steps = list(steps)
        self.calls = 0

    def invoke(self, messages, **kwargs):
        self.calls += 1
        step = self.steps.pop(0)
        if isinstance(step, Exception):
            raise step
        return step


class Factory:
    def __init__(self, flash=None, thinking=None):
        self.models = {"flash": flash, "thinking": thinking}
        self.requests = []

    def __call__(self, mode, route=None):
        self.requests.append((mode, route))
        return self.models[mode]


def policy(**overrides):
    base = dict(version="routing-v1", task_modes=dict(DEFAULT_TASK_MODES))
    base.update(overrides)
    return RoutingPolicy(**base)


def router(factory, **policy_overrides):
    return ModelRouter(policy(**policy_overrides), model_factory=factory)


MESSAGES = [HumanMessage(content="Jelaskan jurnal penyesuaian")]


class TestComplexity:
    def test_a_short_question_is_simple(self):
        assert estimate_complexity("Apa itu debit?") < 0.3

    def test_long_multi_part_input_with_tools_and_context_is_complex(self):
        query = "Bandingkan metode FIFO dan rata-rata, hitung dampaknya pada laba, lalu jelaskan jurnal koreksinya. " * 4

        assert estimate_complexity(query, tool_count=3, context_chars=9000, history_turns=8) > 0.7

    def test_the_score_is_bounded_and_deterministic(self):
        huge = "x " * 50000
        first = estimate_complexity(huge, tool_count=99, context_chars=10**7, history_turns=500)

        assert first == estimate_complexity(huge, tool_count=99, context_chars=10**7, history_turns=500)
        assert 0.0 <= first <= 1.0
        assert estimate_complexity("") == 0.0


class TestDecide:
    def test_documented_tasks_map_to_their_documented_modes(self):
        r = router(Factory())

        assert r.decide("tutor_reply", query="halo").mode == "flash"
        assert r.decide("hint", query="halo").mode == "flash"
        assert r.decide("quiz_generation", query="halo").mode == "flash"
        assert r.decide("free_text_judge", query="halo").mode == "flash"
        assert r.decide("lesson_content", query="halo").mode == "thinking"
        assert r.decide("path_planning", query="halo").mode == "thinking"
        assert r.decide("scenario_drafting", query="halo").mode == "thinking"

    def test_an_unknown_task_uses_the_default_mode(self):
        assert router(Factory(), default_mode="flash").decide("mystery", query="x").mode == "flash"

    def test_a_complex_flash_task_is_promoted_to_thinking(self):
        r = router(Factory(), escalate_above=0.5)

        decision = r.decide("tutor_reply", query="x", complexity=0.8)

        assert decision.mode == "thinking"
        assert "complexity" in decision.reason

    def test_a_simple_thinking_task_is_never_demoted(self):
        decision = router(Factory(), escalate_above=0.5).decide("lesson_content", query="x", complexity=0.0)

        assert decision.mode == "thinking"

    def test_the_decision_carries_the_policy_version(self):
        assert router(Factory()).decide("hint", query="x").policy_version == "routing-v1"


class TestInvoke:
    def test_returns_clean_text_and_the_route_is_the_task_name(self):
        flash = ScriptedModel(AIMessage(content=[{"type": "thinking", "thinking": "rahasia"}, {"type": "text", "text": "Jawaban."}]))
        factory = Factory(flash=flash)

        result = router(factory).invoke("tutor_reply", MESSAGES, query="Apa itu debit?")

        assert result.text == "Jawaban."
        assert (result.mode, result.escalated) == ("flash", False)
        assert factory.requests == [("flash", "tutor_reply")]

    def test_a_flash_failure_escalates_once_to_thinking(self):
        flash = ScriptedModel(RuntimeError("gateway down"))
        thinking = ScriptedModel(AIMessage(content="Jawaban dalam."))

        result = router(Factory(flash, thinking)).invoke("tutor_reply", MESSAGES, query="x")

        assert result.text == "Jawaban dalam."
        assert (result.mode, result.escalated) == ("thinking", True)
        assert [a.mode for a in result.attempts] == ["flash", "thinking"]
        assert result.attempts[0].ok is False

    def test_a_rejected_flash_answer_escalates(self):
        flash = ScriptedModel(AIMessage(content="ngawur"))
        thinking = ScriptedModel(AIMessage(content="benar"))

        result = router(Factory(flash, thinking)).invoke(
            "quiz_generation", MESSAGES, query="x", validator=lambda text: text == "benar"
        )

        assert (result.text, result.escalated) == ("benar", True)

    def test_an_empty_answer_counts_as_a_failure(self):
        flash = ScriptedModel(AIMessage(content="   "))
        thinking = ScriptedModel(AIMessage(content="isi"))

        result = router(Factory(flash, thinking)).invoke("hint", MESSAGES, query="x")

        assert result.text == "isi"

    def test_escalation_can_be_switched_off_by_policy(self):
        flash = ScriptedModel(RuntimeError("down"))

        with pytest.raises(LLMError) as raised:
            router(Factory(flash, ScriptedModel()), allow_failure_escalation=False).invoke("hint", MESSAGES, query="x")

        assert raised.value.details["attempts"][0]["mode"] == "flash"

    def test_the_escalation_budget_caps_thinking_calls(self):
        flash = ScriptedModel(RuntimeError("down"))
        thinking = ScriptedModel()

        with pytest.raises(LLMError):
            router(Factory(flash, thinking), max_escalations=0).invoke("hint", MESSAGES, query="x")

        assert thinking.calls == 0

    def test_both_modes_failing_raises_a_typed_error_without_leaking_the_cause(self):
        flash = ScriptedModel(RuntimeError("sk-secret-token leaked"))
        thinking = ScriptedModel(RuntimeError("also sk-secret-token"))

        with pytest.raises(LLMError) as raised:
            router(Factory(flash, thinking)).invoke("hint", MESSAGES, query="x")

        assert "sk-secret-token" not in str(raised.value.details)
        assert len(raised.value.details["attempts"]) == 2

    def test_a_thinking_task_is_not_downgraded_when_it_fails(self):
        flash = ScriptedModel()
        thinking = ScriptedModel(RuntimeError("down"))

        with pytest.raises(LLMError):
            router(Factory(flash, thinking)).invoke("lesson_content", MESSAGES, query="x")

        assert flash.calls == 0

    def test_outcomes_are_recorded_for_the_fast_loop(self):
        log = OutcomeLog(capacity=10)
        flash = ScriptedModel(RuntimeError("down"))
        thinking = ScriptedModel(AIMessage(content="ok"))
        r = ModelRouter(policy(), model_factory=Factory(flash, thinking), outcomes=log)

        r.invoke("tutor_reply", MESSAGES, query="x", complexity=0.4)

        recorded = log.snapshot()
        assert len(recorded) == 1
        assert (recorded[0].task, recorded[0].first_mode, recorded[0].final_mode) == ("tutor_reply", "flash", "thinking")
        assert (recorded[0].escalated, recorded[0].ok, recorded[0].complexity) == (True, True, 0.4)

    def test_the_outcome_log_is_bounded(self):
        log = OutcomeLog(capacity=2)
        r = ModelRouter(policy(), model_factory=Factory(ScriptedModel(*[AIMessage(content="a")] * 3)), outcomes=log)

        for _ in range(3):
            r.invoke("hint", MESSAGES, query="x")

        assert len(log.snapshot()) == 2


class TestStringPrompt:
    def test_a_plain_string_prompt_is_sent_as_one_human_message(self):
        seen = []

        class Recorder(ScriptedModel):
            def invoke(self, messages, **kwargs):
                seen.append(messages)
                return super().invoke(messages, **kwargs)

        result = router(Factory(flash=Recorder(AIMessage(content="ok")))).invoke("hint", "Jelaskan debit", query="Jelaskan debit")

        assert result.text == "ok"
        assert [type(m) for m in seen[0]] == [HumanMessage]
        assert seen[0][0].content == "Jelaskan debit"

    def test_the_newer_utility_tasks_are_flash(self):
        r = router(Factory())

        for task in ("learner_analysis", "context_summary", "translation", "personality_quiz"):
            assert r.decide(task, query="x").mode == "flash"


class TestTelemetry:
    def test_the_answering_attempt_reports_its_model_and_token_usage(self):
        flash = ScriptedModel(AIMessage(content="Jawaban.", usage_metadata={"input_tokens": 120, "output_tokens": 45, "total_tokens": 165}))
        flash.model_name = "gateway-flash"

        result = router(Factory(flash=flash)).invoke("tutor_reply", MESSAGES, query="x")

        assert result.model == "gateway-flash"
        assert (result.tokens_in, result.tokens_out) == (120, 45)
        assert result.latency_ms >= 0

    def test_tokens_are_summed_over_every_attempt_and_the_model_is_the_one_that_answered(self):
        flash = ScriptedModel(AIMessage(content="ngawur", usage_metadata={"input_tokens": 100, "output_tokens": 10, "total_tokens": 110}))
        flash.model_name = "gateway-flash"
        thinking = ScriptedModel(AIMessage(content="Jawaban dalam.", usage_metadata={"input_tokens": 100, "output_tokens": 300, "total_tokens": 400}))
        thinking.model_name = "gateway-thinking"

        result = router(Factory(flash, thinking)).invoke("tutor_reply", MESSAGES, query="x", validator=lambda text: text != "ngawur")

        assert result.model == "gateway-thinking"
        assert (result.tokens_in, result.tokens_out) == (200, 310)
        assert result.latency_ms == pytest.approx(sum(a.latency_ms for a in result.attempts))

    def test_a_provider_without_usage_leaves_tokens_unknown_instead_of_zero(self):
        result = router(Factory(flash=ScriptedModel(AIMessage(content="ok")))).invoke("hint", MESSAGES, query="x")

        assert result.tokens_in is None
        assert result.tokens_out is None
        assert result.model == ""


class StreamingModel:
    def __init__(self, *runs, invoked="Jawaban utuh."):
        self.runs = list(runs)
        self.invoked = invoked
        self.invocations = 0

    def stream(self, messages, **kwargs):
        run = self.runs.pop(0)
        for piece in run:
            if isinstance(piece, Exception):
                raise piece
            yield AIMessageChunk(content=piece)

    def invoke(self, messages, **kwargs):
        self.invocations += 1
        return AIMessage(content=self.invoked)


class TestStreaming:
    def test_the_listener_hears_the_text_grow_and_the_result_is_the_whole_reply(self):
        heard = []
        model = StreamingModel(["Debit ", "adalah ", "sisi kiri."])

        result = router(Factory(flash=model)).invoke("tutor_reply", MESSAGES, query="x", on_text=heard.append)

        assert heard == ["", "Debit", "Debit adalah", "Debit adalah sisi kiri."]
        assert result.text == "Debit adalah sisi kiri."
        assert model.invocations == 0

    def test_without_a_listener_the_model_is_called_in_one_piece(self):
        model = StreamingModel(["tidak dipakai"], invoked="Satu potong.")

        result = router(Factory(flash=model)).invoke("tutor_reply", MESSAGES, query="x")

        assert result.text == "Satu potong."
        assert model.invocations == 1

    def test_a_stream_that_breaks_falls_back_to_one_piece_and_tells_the_listener_to_rewind(self):
        heard = []
        model = StreamingModel(["Awal ", RuntimeError("socket closed")], invoked="Jawaban utuh.")

        result = router(Factory(flash=model)).invoke("tutor_reply", MESSAGES, query="x", on_text=heard.append)

        assert result.text == "Jawaban utuh."
        assert heard == ["", "Awal", ""]
        assert model.invocations == 1

    def test_a_stream_without_chunks_falls_back_to_one_piece(self):
        model = StreamingModel([], invoked="Tanpa potongan.")

        result = router(Factory(flash=model)).invoke("tutor_reply", MESSAGES, query="x", on_text=lambda text: None)

        assert result.text == "Tanpa potongan."

    def test_a_listener_that_raises_never_breaks_the_reply(self):
        def broken(text):
            raise RuntimeError("write refused")

        model = StreamingModel(["Tetap ", "jalan."])

        result = router(Factory(flash=model)).invoke("tutor_reply", MESSAGES, query="x", on_text=broken)

        assert result.text == "Tetap jalan."

    def test_an_escalated_attempt_rewinds_the_listener_before_the_second_model_speaks(self):
        heard = []
        flash = ScriptedModel(RuntimeError("gateway down"))
        thinking = StreamingModel(["Jawaban dalam."])

        result = router(Factory(flash, thinking)).invoke("tutor_reply", MESSAGES, query="x", on_text=heard.append)

        assert result.text == "Jawaban dalam."
        assert heard[0] == ""
        assert heard[-1] == "Jawaban dalam."
