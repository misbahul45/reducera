from __future__ import annotations

from unittest.mock import MagicMock

from v1.learning.reply_stream import ReplyStreamer, streamable
from v1.learning.sources import KIND_MATERIAL, KIND_WEB, Source
from v1.learning.stages import STAGE_COMPOSING, STAGE_WRITING, processing

SOURCES = [
    Source(index=1, kind=KIND_MATERIAL, title="Materi satu", text="isi materi satu", lesson_id="lesson-1"),
    Source(index=2, kind=KIND_WEB, title="Halaman web", text="ringkasan", url="https://example.com/a"),
]
RESTART = processing("Menyusun jawaban…", STAGE_COMPOSING)


class Clock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now


def build(write=None, clock=None):
    write = write or MagicMock()
    clock = clock or Clock()
    return ReplyStreamer("message-1", object(), SOURCES, write, RESTART, clock=clock, interval=0.4), write, clock


def bodies(write):
    return [call.args[2] for call in write.call_args_list]


def test_the_first_words_go_out_at_once_as_a_writing_message():
    streamer, write, _ = build()

    streamer("Debit adalah sisi kiri")

    assert bodies(write) == [{"text": "Debit adalah sisi kiri", "stage": STAGE_WRITING, "status": "PROCESSING", "citations": []}]


def test_updates_inside_the_interval_are_held_back_and_the_next_one_carries_everything():
    streamer, write, clock = build()

    streamer("Debit")
    clock.now = 0.1
    streamer("Debit adalah")
    clock.now = 0.5
    streamer("Debit adalah sisi kiri")

    assert [body["text"] for body in bodies(write)] == ["Debit", "Debit adalah sisi kiri"]


def test_an_unchanged_text_is_not_sent_twice():
    streamer, write, clock = build()

    streamer("Debit")
    clock.now = 1.0
    streamer("Debit")

    assert write.call_count == 1


def test_markers_are_checked_against_the_sources_and_renumbered_in_order_of_use():
    streamer, write, _ = build()

    streamer("Ini dari web [2] dan ini dari materi [1] serta tebakan [7].")

    body = bodies(write)[0]
    assert body["text"] == "Ini dari web [1] dan ini dari materi [2] serta tebakan."
    assert [(item["index"], item["title"]) for item in body["citations"]] == [(1, "Halaman web"), (2, "Materi satu")]


def test_a_marker_that_is_still_being_typed_is_not_shown():
    streamer, write, _ = build()

    streamer("Dikutip dari materi [1")

    assert bodies(write)[0]["text"] == "Dikutip dari materi"
    assert bodies(write)[0]["citations"] == []


def test_the_action_block_never_reaches_the_learner_even_half_written():
    for partial in ("Silakan coba <", "Silakan coba <act", "Silakan coba <actions", 'Silakan coba <actions>[{"type":"QUIZ"'):
        streamer, write, _ = build()

        streamer(partial)

        assert bodies(write)[0]["text"] == "Silakan coba"


def test_a_reply_that_is_only_an_action_block_sends_nothing():
    streamer, write, _ = build()

    streamer('<actions>[{"type":"QUIZ","count":5}]</actions>')

    write.assert_not_called()


def test_an_empty_text_before_anything_was_sent_changes_nothing():
    streamer, write, _ = build()

    streamer("")

    write.assert_not_called()


def test_a_restart_after_words_were_shown_puts_the_composing_stage_back():
    streamer, write, clock = build()

    streamer("Awal jawaban")
    clock.now = 0.01
    streamer("")
    streamer("Jawaban baru")

    assert bodies(write) == [
        {"text": "Awal jawaban", "stage": STAGE_WRITING, "status": "PROCESSING", "citations": []},
        RESTART,
        {"text": "Jawaban baru", "stage": STAGE_WRITING, "status": "PROCESSING", "citations": []},
    ]


def test_refused_citations_are_retried_as_plain_text_without_dangling_markers():
    write = MagicMock(side_effect=[RuntimeError("422"), None])
    streamer, _, _ = build(write=write)

    streamer("Dari materi [1].")

    first, second = bodies(write)
    assert "citations" in first
    assert second == {"text": "Dari materi.", "stage": STAGE_WRITING, "status": "PROCESSING"}


def test_a_write_that_keeps_failing_never_raises_into_the_model_call():
    write = MagicMock(side_effect=RuntimeError("api down"))
    streamer, _, _ = build(write=write)

    streamer("Dari materi [1].")


def test_streamable_hides_only_what_is_unfinished():
    assert streamable("Halo [1] dunia") == "Halo [1] dunia"
    assert streamable("Halo dunia [1, 2") == "Halo dunia"
    assert streamable("Halo <ACTIONS>[]</ACTIONS> lagi") == "Halo  lagi"
    assert streamable("a < b dan c > d") == "a < b dan c > d"
