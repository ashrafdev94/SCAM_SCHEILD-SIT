from fastapi import APIRouter

from app.api.v1.routes import (
    admin,
    analyze,
    app_version,
    auth,
    communication_privacy,
    dashboard,
    devices,
    health,
    history,
    incidents,
    integrations,
    intel,
    mobile_events,
    notifications,
    push,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(analyze.router)
api_router.include_router(history.router)
api_router.include_router(dashboard.router)
api_router.include_router(intel.router)
api_router.include_router(incidents.router)
api_router.include_router(notifications.router)
api_router.include_router(devices.router)
api_router.include_router(mobile_events.router)
api_router.include_router(integrations.router)
api_router.include_router(push.router)
api_router.include_router(app_version.router)
api_router.include_router(communication_privacy.router)
api_router.include_router(admin.router)
