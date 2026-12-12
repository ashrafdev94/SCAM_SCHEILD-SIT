"""OTP delivery provider abstraction.

Never pretends an OTP was sent when no SMS provider is configured in production.
"""
from __future__ import annotations

from dataclasses import dataclass

from app.core.config import settings


class OtpDeliveryError(Exception):
    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class OtpDeliveryResult:
    delivered: bool
    provider: str
    dev_otp: str | None = None


class OtpProvider:
    name = "base"

    def send_otp(self, phone_number: str, otp_code: str) -> OtpDeliveryResult:
        raise NotImplementedError


class DevSandboxOtpProvider(OtpProvider):
    name = "dev_sandbox"

    def send_otp(self, phone_number: str, otp_code: str) -> OtpDeliveryResult:
        return OtpDeliveryResult(delivered=True, provider=self.name, dev_otp=otp_code)


class UnconfiguredOtpProvider(OtpProvider):
    name = "unconfigured"

    def send_otp(self, phone_number: str, otp_code: str) -> OtpDeliveryResult:
        raise OtpDeliveryError(
            "SMS OTP provider is not configured on this server. Configure an SMS gateway or enable DEBUG sandbox mode.",
            503,
        )


def get_otp_provider() -> OtpProvider:
    if settings.debug:
        return DevSandboxOtpProvider()
    return UnconfiguredOtpProvider()
