import logging
from typing import Dict, Any
from config.embedding_pipeline import get_embedding_pipeline
from v1.resources.service import get_resource, extract_pdf, get_yt_transcript, callback_resource

from config.task_queue import task
from v1.domain.governance import resource_governance

pipeline = None

def get_pipeline():
    global pipeline
    if pipeline is None:
        pipeline = get_embedding_pipeline()
    return pipeline



def extract_content(type: str, resource):
    url = resource.file.get("url")
    if not url:
        raise ValueError(f"{type} URL missing in resource")

    if type == "PDF":
        return extract_pdf(url)

    if type == "VIDEO":
        return get_yt_transcript(url)

    if type == "IMAGE":
        return ""

    raise ValueError("Invalid type")


@task(name="v1.resources.workers.extract_task", retries=3)
def extract_task(type: str, resource_id: str, acting_user_id: str):
    logging.info(f"[TASK][EXTRACT] Start for {resource_id}")

    if type not in ["PDF", "IMAGE", "VIDEO"]:
        raise ValueError("Invalid type")

    resource = get_resource(resource_id)
    if not resource:
        raise ValueError("Resource not found")

    try:
        text = extract_content(type, resource)
        metadata_payload = dict(resource) 

        for k in ["content", "embeddingAt", "jobStatus", "jobId", "isEmbedded"]:
            metadata_payload.pop(k, None)

        get_pipeline().upsert_document(
            content=text,
            source_id=resource.id,
            metadata=metadata_payload,
            governance=resource_governance(dict(resource)),
        )

        callback_resource(
            resource_id,
            {"resourceId": resource_id, "content": text[:200], "type_worker": "EXTRACT", "status":"SUCCESS"}
        )

        logging.info(f"[TASK][EXTRACT] Done for {resource_id}")

        return {"text": text}

    except Exception as e:
        logging.error(f"[TASK][EMBEDDING][ERROR] {resource_id}: {e}")

        callback_resource(resource_id, {"status": "FAILED", "resourceId": resource_id})

        raise


@task(name="v1.resources.workers.embedding_task", retries=3)
def embedding_task(resource_data: Dict[str, Any], acting_user_id: str):
    resource_id = resource_data.get("id")
    if not resource_id:
        logging.error("[TASK][EMBEDDING][ERROR] resource_id missing")
        return

    content = resource_data.get("content")
    if not content:
        logging.warning(f"[TASK][EMBEDDING] Empty content for {resource_id}")
        return

    logging.info(f"[TASK][EMBEDDING] Start for {resource_id}")

    try:
        metadata_payload = dict(resource_data) 

        for k in ["content", "embeddingAt", "jobStatus", "jobId", "isEmbedded"]:
            metadata_payload.pop(k, None)

        get_pipeline().upsert_document(
            content=content,
            source_id=resource_id,
            metadata=metadata_payload,
            governance=resource_governance(resource_data),
        )

        callback_resource(
            resource_id,
            {"resourceId": resource_id, "status": "SUCCESS", "type_worker": "EMMBED"}
        )

        logging.info(f"[TASK][EMBEDDING] Done for {resource_id}")

        return {"status": "success", "resource_id": resource_id}

    except Exception as e:
        logging.error(f"[TASK][EMBEDDING][ERROR] {resource_id}: {e}")

        callback_resource(resource_id, {"status": "FAILED", "resourceId": resource_id})

        raise
