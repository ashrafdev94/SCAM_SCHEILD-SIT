from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str
    accept_terms: bool

    @model_validator(mode="after")
    def validate_passwords(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        if not self.accept_terms:
            raise ValueError("You must accept the terms and privacy notice.")
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str

    @model_validator(mode="after")
    def validate_passwords(self):
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str

    @model_validator(mode="after")
    def validate_passwords(self):
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match.")
        return self


class DeleteAccountRequest(BaseModel):
    password: str


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    role: str
    phone_number: str | None = None
    phone_verified: bool = False
    is_verified: bool
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    user: UserRead
    csrf_token: str
    access_token: str | None = None
    message: str = "Authenticated"


class PhoneOtpRequest(BaseModel):
    phone_number: str = Field(min_length=8, max_length=24)


class PhoneOtpVerifyRequest(BaseModel):
    phone_number: str = Field(min_length=8, max_length=24)
    otp_code: str = Field(min_length=4, max_length=10)
    full_name: str | None = Field(default=None, min_length=2, max_length=120)


class FirebasePhoneAuthRequest(BaseModel):
    id_token: str = Field(min_length=20, max_length=4096)
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
