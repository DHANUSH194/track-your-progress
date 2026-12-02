import logging

from fastapi import APIRouter, HTTPException

from models.model import PasswordResetRequest, PasswordUpdateRequest
from services.config import PASSWORD_RESET_REDIRECT_URL, create_auth_client

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/forgot-password")
def request_password_reset(payload: PasswordResetRequest):
    if not PASSWORD_RESET_REDIRECT_URL:
        raise HTTPException(
            status_code=503,
            detail="Password reset is not configured.",
        )

    try:
        create_auth_client().auth.reset_password_email(
            payload.email,
            {"redirect_to": PASSWORD_RESET_REDIRECT_URL},
        )
    except Exception as error:
        logger.exception("Could not send the password reset email")
        raise HTTPException(
            status_code=503,
            detail="Could not send the password reset email. Please try again later.",
        ) from error

    return {
        "message": "If an account exists for that email, password reset instructions will be sent."
    }


@router.post("/reset-password")
def update_password(payload: PasswordUpdateRequest):
    auth_client = create_auth_client()

    try:
        auth_client.auth.set_session(payload.access_token, payload.refresh_token)
        auth_client.auth.update_user({"password": payload.password})
    except Exception as error:
        status_code = getattr(error, "status", getattr(error, "status_code", None))
        if status_code in (400, 401, 403):
            raise HTTPException(
                status_code=400,
                detail="This password reset link is invalid or expired. Request a new one.",
            ) from error
        logger.exception("Could not update the password from a reset link")
        raise HTTPException(
            status_code=503,
            detail="The password reset service is temporarily unavailable.",
        ) from error

    return {"message": "Password updated. Sign in with your new password."}
