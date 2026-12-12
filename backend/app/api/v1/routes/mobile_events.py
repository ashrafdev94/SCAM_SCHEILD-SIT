from __future__ import annotations

import asyncio

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.mobile import Device, MobileEvent
from app.models.user import User
from app.schemas.mobile import MobileEventBatchRequest, MobileEventCreate, MobileEventRead
from app.services import analysis_service, mobile_event_service

router = APIRouter(prefix="/mobile", tags=["mobile"])


@router.post("/events", response_model=MobileEventRead, status_code=201)
def submit_mobile_event(
    payload: MobileEventCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> MobileEventRead:
    try:
        ev = mobile_event_service.process_mobile_event(
            db,
            user,
            event_type=payload.event_type,
            content=payload.content,
            sender=payload.sender,
            source_app=payload.source_app,
            device_public_id=payload.device_public_id,
            client_event_id=payload.client_event_id,
            event_timestamp=payload.event_timestamp,
            is_demo=payload.is_demo,
        )
    except analysis_service.AnalysisError as exc:
        raise HTTPException(exc.status_code, exc.message) from exc
    return MobileEventRead.model_validate(ev)


@router.post("/events/batch", response_model=list[MobileEventRead])
def submit_mobile_events_batch(
    payload: MobileEventBatchRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[MobileEventRead]:
    out: list[MobileEventRead] = []
    for item in payload.events:
        try:
            ev = mobile_event_service.process_mobile_event(
                db,
                user,
                event_type=item.event_type,
                content=item.content,
                sender=item.sender,
                source_app=item.source_app,
                device_public_id=item.device_public_id,
                client_event_id=item.client_event_id,
                event_timestamp=item.event_timestamp,
                is_demo=item.is_demo,
            )
            out.append(MobileEventRead.model_validate(ev))
        except analysis_service.AnalysisError:
            continue
    return out


@router.get("/sync", response_model=list[MobileEventRead])
def sync_mobile_events(
    include_demo: bool = Query(default=True),
    event_type: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[MobileEventRead]:
    query = db.query(MobileEvent).filter(MobileEvent.user_id == user.id)
    if not include_demo:
        query = query.filter(MobileEvent.is_demo.is_(False))
    if event_type:
        query = query.filter(MobileEvent.event_type == event_type.upper())
    rows = query.order_by(desc(MobileEvent.created_at)).limit(limit).all()
    return [MobileEventRead.model_validate(r) for r in rows]


@router.get("/permissions")
def get_all_device_permissions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    devices = (
        db.query(Device)
        .options(selectinload(Device.permissions))
        .filter(Device.user_id == user.id)
        .all()
    )
    return {
        "devices": [
            {
                "device_public_id": d.public_id,
                "device_name": d.device_name,
                "platform": d.platform,
                "permissions": [
                    {
                        "permission_key": p.permission_key,
                        "status": p.status,
                        "purpose": p.purpose,
                    }
                    for p in d.permissions
                ],
            }
            for d in devices
        ]
    }


@router.get("/stream")
async def stream_mobile_events(user: User = Depends(get_current_user)) -> StreamingResponse:
    """Server-Sent Events stream for real-time Web <-> Mobile threat synchronization."""
    queue = mobile_event_service.subscribe_user_stream(user.id)

    async def event_generator():
        try:
            yield 'data: {"type":"connected"}\n\n'
            while True:
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=20.0)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            mobile_event_service.unsubscribe_user_stream(user.id, queue)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
