from rest_framework import serializers

from .models import Doctor


class UserSerializer(serializers.Serializer):
    """The user payload returned to the SPA after login."""

    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(read_only=True)
    role = serializers.CharField(read_only=True)


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(style={"input_type": "password"})


class DoctorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Doctor
        fields = ["id", "name", "commission_percent", "is_active"]

    def validate_commission_percent(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError("Commission percent must be between 0 and 100.")
        return value
