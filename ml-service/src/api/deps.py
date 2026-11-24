from fastapi import Header, HTTPException, status
from ..config import INTERNAL_API_KEY


async def verify_internal_key(x_internal_key: str = Header(None, alias="X-Internal-Key")):
    """
    Validates the internal service authentication key.
    Prevents unauthorized external access to ML inference and metrics.
    """
    if not x_internal_key or x_internal_key != INTERNAL_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing internal service authentication key (X-Internal-Key)",
        )
    return x_internal_key
