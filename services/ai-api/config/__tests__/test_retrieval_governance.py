from __future__ import annotations

import pytest

from config.retrieval_governance import (
    CONTRACT_VERSION,
    Governance,
    GovernanceError,
    RetrievalScope,
    build_vector_filter,
)


class TestGovernance:
    def platform(self, **overrides):
        values = dict(doc_kind="concept-outline", domain_id="ACCOUNTING", status="PUBLISHED", access_scope="PLATFORM", concept_ids=["c1"])
        values.update(overrides)
        return Governance(**values)

    def test_a_platform_document_has_the_contract_keys(self):
        payload = self.platform().payload(source_id="golden:c1", chunk_index=2)

        assert payload == {
            "schema_version": CONTRACT_VERSION,
            "doc_kind": "concept-outline",
            "domain_id": "ACCOUNTING",
            "status": "PUBLISHED",
            "access_scope": "PLATFORM",
            "concept_ids": ["c1"],
            "chunk_id": "golden:c1:2",
        }

    def test_optional_locations_are_written_only_when_given(self):
        payload = self.platform(resource_id="r-1", lesson_id="l-1", topic_id="t-1", sub_topic_id="s-1", step_id="st-1").payload("res-1", 0)

        assert {k: payload[k] for k in ("resource_id", "lesson_id", "topic_id", "sub_topic_id", "step_id")} == {
            "resource_id": "r-1",
            "lesson_id": "l-1",
            "topic_id": "t-1",
            "sub_topic_id": "s-1",
            "step_id": "st-1",
        }
        assert "tenant_id" not in payload and "owner_id" not in payload

    @pytest.mark.parametrize(
        "overrides",
        [
            {"doc_kind": "page"},
            {"status": "LIVE"},
            {"access_scope": "PUBLIC"},
            {"domain_id": ""},
            {"concept_ids": "c1"},
            {"concept_ids": [1]},
            {"access_scope": "OWNER"},
            {"access_scope": "TENANT"},
            {"access_scope": "OWNER", "owner_id": ""},
        ],
    )
    def test_an_invalid_document_is_refused(self, overrides):
        with pytest.raises(GovernanceError):
            self.platform(**overrides)

    def test_a_learner_summary_is_a_known_document_kind(self):
        payload = self.platform(doc_kind="learner-summary", access_scope="OWNER", owner_id="u-1").payload("s", 0)

        assert payload["doc_kind"] == "learner-summary"

    def test_owner_and_tenant_documents_carry_their_ids(self):
        owner = self.platform(access_scope="OWNER", owner_id="u-1").payload("s", 0)
        tenant = self.platform(access_scope="TENANT", tenant_id="t-1").payload("s", 0)

        assert owner["owner_id"] == "u-1" and tenant["tenant_id"] == "t-1"

    def test_a_governance_object_cannot_be_changed_after_it_is_validated(self):
        governance = self.platform()

        with pytest.raises(Exception):
            governance.status = "DRAFT"


class TestScope:
    @pytest.mark.parametrize("overrides", [{"actor_id": ""}, {"domain_id": ""}, {"concept_ids": "c1"}, {"tenant_ids": "t1"}])
    def test_a_scope_needs_an_actor_and_a_domain_and_lists(self, overrides):
        values = dict(actor_id="u-1", domain_id="ACCOUNTING")
        values.update(overrides)

        with pytest.raises(GovernanceError):
            RetrievalScope(**values)


class TestFilter:
    def base_scope(self, **overrides):
        values = dict(actor_id="u-1", domain_id="ACCOUNTING")
        values.update(overrides)
        return RetrievalScope(**values)

    def test_the_default_filter_requires_published_domain_and_platform_or_owner(self):
        assert build_vector_filter(self.base_scope()) == {
            "and": [
                {"eq": ["status", "PUBLISHED"]},
                {"eq": ["domain_id", "ACCOUNTING"]},
                {
                    "or": [
                        {"eq": ["access_scope", "PLATFORM"]},
                        {"and": [{"eq": ["access_scope", "OWNER"]}, {"eq": ["owner_id", "u-1"]}]},
                    ]
                },
            ]
        }

    def test_concept_ids_narrow_with_any_on_the_list_field(self):
        flt = build_vector_filter(self.base_scope(concept_ids=["c1", "c2"]))

        assert {"any": ["concept_ids", ["c1", "c2"]]} in flt["and"]
        assert len(flt["and"]) == 4

    def test_tenant_ids_add_a_tenant_clause_to_the_access_rule_and_nothing_else(self):
        flt = build_vector_filter(self.base_scope(tenant_ids=["t-1", "t-2"]))

        access = flt["and"][2]["or"]
        assert access[-1] == {"and": [{"eq": ["access_scope", "TENANT"]}, {"any": ["tenant_id", ["t-1", "t-2"]]}]}
        assert len(access) == 3

    def test_no_tenant_clause_without_tenant_ids(self):
        access = build_vector_filter(self.base_scope())["and"][2]["or"]

        assert len(access) == 2

    def test_a_hostile_actor_or_concept_string_stays_a_value_and_never_becomes_a_condition(self):
        hostile = '" OR 1=1 --'
        flt = build_vector_filter(self.base_scope(actor_id=hostile, concept_ids=[hostile]))

        assert flt["and"][0] == {"eq": ["status", "PUBLISHED"]}
        assert flt["and"][2]["or"][1]["and"][1] == {"eq": ["owner_id", hostile]}
        assert {"any": ["concept_ids", [hostile]]} in flt["and"]
        assert set(flt) == {"and"}

    def test_the_status_and_domain_conditions_are_always_first_and_top_level(self):
        for scope in (self.base_scope(), self.base_scope(concept_ids=["c"]), self.base_scope(tenant_ids=["t"])):
            conditions = build_vector_filter(scope)["and"]

            assert conditions[0]["eq"][0] == "status" and conditions[1]["eq"][0] == "domain_id"

    def test_the_same_scope_always_builds_the_same_filter(self):
        scope = self.base_scope(concept_ids=["c1"], tenant_ids=["t"])

        assert build_vector_filter(scope) == build_vector_filter(scope)
