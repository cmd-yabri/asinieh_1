"""Reusable DRF permission classes."""

from rest_framework.permissions import BasePermission


class IsAdmin(BasePermission):
    """Allow only authenticated users with the ADMIN role."""

    message = "Administrator access is required for this action."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and getattr(user, "role", None) == "ADMIN")
