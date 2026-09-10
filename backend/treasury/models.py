from django.db import models


class CashBox(models.Model):
    """A physical cash drawer for one currency (USD or SYP).

    The two boxes are fully independent ledgers — money is never converted
    between them. The stored balance is the *opening* amount; the live balance
    is opening + payments received − expenses paid out (see treasury.ledger).
    """

    class Currency(models.TextChoices):
        USD = "USD", "USD"
        SYP = "SYP", "SYP"

    currency = models.CharField(max_length=3, choices=Currency.choices, unique=True)
    opening_balance = models.DecimalField(max_digits=18, decimal_places=2, default=0)

    class Meta:
        ordering = ["currency"]

    def __str__(self):
        return f"{self.currency} cash box"
