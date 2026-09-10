from django.contrib.auth import authenticate
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from common.permissions import IsAdmin

from .models import Doctor
from .payouts import PayDoctorSerializer, doctor_payout_summary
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
    """List doctors or create one (admin only).

    By default only active doctors are returned (for booking/checkout pickers).
    Pass `?all=1` to include inactive doctors for the management page.
    """
    if request.method == "GET":
        queryset = Doctor.objects.all()
        if request.query_params.get("all") not in ("1", "true", "True"):
            queryset = queryset.filter(is_active=True)
        return Response(DoctorSerializer(queryset, many=True).data)

    # POST — creating doctors is an admin action.
    if getattr(request.user, "role", None) != "ADMIN":
        return Response({"detail": IsAdmin.message}, status=status.HTTP_403_FORBIDDEN)

    serializer = DoctorSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT"])
@permission_classes([IsAdmin])
def doctor_detail(request, pk):
    """Retrieve or update a single doctor (admin only)."""
    doctor = get_object_or_404(Doctor, pk=pk)

    if request.method == "GET":
        return Response(DoctorSerializer(doctor).data)

    serializer = DoctorSerializer(doctor, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([IsAdmin])
def doctor_payouts(request):
    """Per-doctor commission accrued vs. paid vs. owed (admin only)."""
    return Response(doctor_payout_summary())


@api_view(["POST"])
@permission_classes([IsAdmin])
def pay_doctor(request, pk):
    """Pay a doctor — records an expense and moves cash out of the box (admin only)."""
    doctor = get_object_or_404(Doctor, pk=pk)
    serializer = PayDoctorSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(doctor)
    return Response(doctor_payout_summary(), status=status.HTTP_201_CREATED)
