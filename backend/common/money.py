"""Decimal helpers shared across apps.

Money in this system is *dual-currency parallel ledgers*: USD and SYP are
never converted into one another. These helpers only normalise precision;
they never mix the two currencies.
"""

from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

TWO_PLACES = Decimal("0.01")
ZERO = Decimal("0.00")


def to_money(value) -> Decimal:
    """Coerce an arbitrary input to a 2-decimal Decimal, defaulting to 0.00."""
    if value in (None, ""):
        return ZERO
    try:
        return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
    except (InvalidOperation, ValueError, TypeError):
        raise ValueError(f"'{value}' is not a valid monetary amount.")


def commission(paid, material_cost, percent) -> Decimal:
    """Doctor commission for a single currency.

    profit = paid - material_cost (floored at zero), commission = profit * %.
    A loss never produces a negative commission — the doctor simply gets 0.
    """
    profit = to_money(paid) - to_money(material_cost)
    if profit <= ZERO:
        return ZERO
    rate = Decimal(str(percent)) / Decimal("100")
    return (profit * rate).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)
