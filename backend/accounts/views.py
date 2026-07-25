from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from common.permissions import IsAdmin

from .models import Doctor
from .serializers import DoctorSerializer, LoginSerializer, UserSerializer


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    """Authenticate a user and return a JWT access token plus the user profile."""
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    user = authenticate(
        username=serializer.validated_data["username"],
        password=serializer.validated_data["password"],
    )
    if user is None:
        return Response(
            {"detail": "Invalid username or password."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    refresh = RefreshToken.for_user(user)
    return Response(
        {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": UserSerializer(user).data,
        }
    )


@api_view(["GET", "POST"])
def doctors(request):
    """List doctors (any authenticated user) or create one (admin only)."""
    if request.method == "GET":
        return Response(DoctorSerializer(Doctor.objects.filter(is_active=True), many=True).data)

    # POST — creating doctors is an admin action.
    if getattr(request.user, "role", None) != "ADMIN":
        return Response(
            {"detail": IsAdmin.message},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = DoctorSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_201_CREATED)
