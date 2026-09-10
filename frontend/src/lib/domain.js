export const VIP_TIER_CODES = ['BRONZE', 'SILVER', 'GOLD', 'ELITE']
export const PAYMENT_STATUS_CODES = ['PAID', 'PARTIAL', 'UNPAID']
export const APPOINTMENT_STATUS_CODES = ['SCHEDULED', 'COMPLETED', 'CANCELLED']
export const CASE_STATUS_CODES = ['OPEN', 'CLOSED', 'CANCELLED']
export const INVENTORY_UNITS = ['VIALS', 'ML', 'UNITS', 'PIECES']
export const EXPENSE_CATEGORY_CODES = ['RENT', 'UTILITIES', 'SALARY', 'MATERIALS', 'DOCTOR_PAYOUT', 'OTHER']

// Doctor Payout expenses are only ever created automatically from the
// "Pay doctor" action (Doctors page) — never offer it in the manual form,
// so staff can't accidentally create an untracked duplicate.
export const MANUAL_EXPENSE_CATEGORY_CODES = EXPENSE_CATEGORY_CODES.filter((code) => code !== 'DOCTOR_PAYOUT')
