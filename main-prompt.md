# Django-React Local ERP Blueprint: Beauty Clinic Management System

You are an expert software architect and full-stack engineer. Generate the complete source code, project directory structure, and configuration instructions for a local, dual-user desktop ERP system tailored for a beauty clinic (botox, fillers, laser).

## 1. System Architecture & Network Environment
- **Backend:** Django with Django REST Framework (DRF). Use Function-Based Views (FBVs) and Custom Serializers. No generic Class-Based Views or ViewSets.
- **Frontend:** React (Vite) built as a Single Page Application (SPA).
- **Database:** PostgreSQL. The database is hosted on the Admin PC. The Receptionist PC connects directly to this database over the local network via the Admin PC's local IP address (e.g., `192.168.1.100:5432`).
- **Distribution:** Packaged as a Windows executable (`.exe`) via PyInstaller and packaged for distribution using InnoSetup.
- **WhatsApp Integration:** Evolution API (Self-hosted on the Admin PC via Docker). WhatsApp notifications are triggered via direct POST requests to the local Evolution API container.

---

## 2. Technical Specifications & Database Schema

### Models & Schema Design (Django)
Write fully-typed Django models incorporating the following fields and relationships:

1. **CustomUser (AbstractUser):**
   - Role choice field: `ADMIN` or `RECEPTIONIST`.

2. **Patient:**
   - Name, phone number (with country code), medical history notes, allergy warnings, creation timestamp.
   - Dynamic Property: `vip_tier` (Calculated dynamically based on cumulative USD/SYP lifetime payments, or cached via a signal).

3. **InventoryItem:**
   - Name, stock quantity (Decimal), unit (vials, ml, units, pieces), cost price USD, cost price SYP, minimum warning threshold.

4. **Service (Treatment):**
   - Name (e.g., Botox 1 Area, Filler 1ml).
   - Base Price USD, Base Price SYP.
   - Junction model `ServiceMaterial` linking `Service` to `InventoryItem` with a `quantity_used` field to determine default material costs automatically.

5. **Invoice / Visit:**
   - Patient (FK), Doctor (FK).
   - Date and time.
   - Total paid USD, total paid SYP (Separate fields, no conversion).
   - Material cost USD, material cost SYP (calculated at checkout based on actual items used).
   - Doctor commission USD, doctor commission SYP.
   - Payment status: `PAID`, `PARTIAL`, `UNPAID`.

6. **Expense:**
   - Category (Rent, Utilities, Salary, Material Purchases, Others).
   - Amount USD, Amount SYP.
   - Description, Date.

---

## 3. Core Business Logic Requirements

### A. Dual Currency Logic
- All payments and expenses must separate USD and SYP. Under no circumstances should the system attempt to automatically convert SYP to USD or vice versa. They must exist as parallel ledgers.
- Daily, Weekly, and Quarterly financial reports must output separate aggregates:
  - Total USD Revenue, Total SYP Revenue.
  - Total USD Expenses, Total SYP Expenses.
  - Total USD Doctor Payouts, Total SYP Doctor Payouts.
  - Net Profit USD, Net Profit SYP.

### B. Doctor Commission Model
- Doctors receive a defined percentage of the **profit** of their work.
- Profit is calculated as: `Revenue - Material Costs` (excluding fixed clinic overhead like rent or utilities).
- Commission calculation formula to run inside the checkout serializer:
  $$\text{Doctor Commission (Currency)} = (\text{Paid Amount} - \text{Material Cost}) \times \text{Doctor's Commission \%}$$
- If the paid amount is less than the material cost, the profit is zero (doctor gets 0, rather than a negative commission).

### C. VIP Ranking System
- Calculate total lifetime paid by patient across both currencies.
- Classify patients into Tiers:
  - **Bronze:** Default.
  - **Silver:** Spent > $500 USD OR > 7,500,000 SYP.
  - **Gold:** Spent > $2,000 USD OR > 30,000,000 SYP.
  - **VIP Elite:** Spent > $5,000 USD OR > 75,000,000 SYP.

### D. Automated Weekly Database Backups
- Write a custom Django management command or helper function using Python's `subprocess` to call `pg_dump`.
- The script should save compressed `.sql` files into a local `/backups/` folder. Include logic to auto-run this weekly or trigger it via a button on the Admin Dashboard.

---

## 4. Backend API: Custom Serializers & FBVs

Generate clean, robust Python code for:
- **Custom Serializers:** Write explicit DRF Serializers (extending `serializers.Serializer` or `serializers.ModelSerializer`) that handle manual validation, custom transactional logic for creating invoices, calculating commissions, and deducting stock from inventory. Use `transaction.atomic` blocks to ensure safety.
- **Function-Based Views (FBVs):** Write Django views using `@api_view(['POST', 'GET'])` and return `Response` objects. Provide endpoints for:
  - `create_patient`
  - `checkout_invoice` (with automated inventory deduction, doctor profit calculations, and VIP tier updates)
  - `get_dashboard_analytics` (returning daily appointments, low stock warnings, and daily/weekly/quarterly financial summaries for USD & SYP)
  - `send_whatsapp_notification` (integrating with local Evolution API REST endpoint to send customized post-treatment care plans, invoices, or appointment reminders)

---

## 5. Deployment & Packing Infrastructure

Include explicit configuration steps and setup files for:
1. **Host Configuration:** How to bind PostgreSQL on `0.0.0.0` in `postgresql.conf` and authorize connections from the receptionist's local IP in `pg_hba.conf`.
2. **PyInstaller Spec File:** To package the Django application, including migrations, templates, static folders, and sqlite/postgresql binary dependencies into a single Windows directory or executable.
3. **InnoSetup Configuration Script (`.iss`):** To bundle both the packaged Django executable, the React build folder, and a lightweight script to initialize PostgreSQL locally on the Admin PC during installation.