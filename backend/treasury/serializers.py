from rest_framework import serializers

from .models import CashBox


class CashBoxSerializer(serializers.ModelSerializer):
    class Meta:
        model = CashBox
        fields = ["currency", "opening_balance"]
        read_only_fields = ["currency"]
