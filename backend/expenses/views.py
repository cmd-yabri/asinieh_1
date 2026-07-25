from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from common.permissions import IsAdmin

from .models import Expense
from .serializers import ExpenseSerializer


@api_view(["GET", "POST"])
@permission_classes([IsAdmin])
def expense_list(request):
    if request.method == "GET":
        return Response(ExpenseSerializer(Expense.objects.all(), many=True).data)

    serializer = ExpenseSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PUT", "DELETE"])
@permission_classes([IsAdmin])
def expense_detail(request, pk):
    expense = get_object_or_404(Expense, pk=pk)

    if request.method == "GET":
        return Response(ExpenseSerializer(expense).data)

    if request.method == "DELETE":
        expense.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = ExpenseSerializer(expense, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)
