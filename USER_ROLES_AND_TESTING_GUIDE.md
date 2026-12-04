# Mother Tree Seed Sourcing — User Roles & Testing Guide

**Maharashtra Forest Department** | *Mother Tree, Seed Lot & Nursery Traceability Platform*

This guide explains every user role, what each role can see and do, ready-to-use test login credentials, and a step-by-step walkthrough to test the complete platform end-to-end.

---

## 1. Test Login Credentials

> **Prerequisite:** Run `npm run seed` once (or sign in as Admin → **Master Data** → **Load / Restore Demo Sample Data**).

| Role | Name | Email | Password | Jurisdiction | Status |
|---|---|---|---|---|---|
| **Administrator (`ADMIN`)** | State Forest Administrator | `admin@gmail.com` | `admin123` | All Maharashtra (State) | Approved |
| **DCF (`DCF`)** | Dr. Rajesh Deshmukh | `dcf.gadchiroli@mahaforest.gov.in` | `Forest@123` | Gadchiroli District | Approved |
| **DCF (`DCF`)** | Amol Shinde | `dcf.pune@mahaforest.gov.in` | `Forest@123` | Pune District | Approved |
| **ACF (`ACF`)** | Sunita Kulkarni | `acf.gadchiroli@mahaforest.gov.in` | `Forest@123` | Gadchiroli District | Approved |
| **RFO (`RFO`)** | Vikram Patil | `rfo.allapalli@mahaforest.gov.in` | `Forest@123` | Gadchiroli / Allapalli Range | Approved |
| **Forester (`FORESTER`)** | Prakash Jadhav | `forester.allapalli@mahaforest.gov.in` | `Forest@123` | Gadchiroli / Allapalli / Allapalli North | Approved |
| **Beat Guard (`BEAT_GUARD`)** | Mahesh Madavi | `guard.allapalli@mahaforest.gov.in` | `Forest@123` | Gadchiroli / Allapalli / Allapalli North | Approved |
| **Pending User (`BEAT_GUARD`)** | Sneha Pawar | `pending.guard@mahaforest.gov.in` | `Forest@123` | Gadchiroli / Allapalli / Allapalli North | **Pending** |

---

## 2. User Roles & Their Responsibilities

### 1) Beat Guard (वनरक्षक) — *Beat Level*
- **Data Scope:** Views trees in their own **Beat**; reminders & seed stock in their **Range**; district-level dashboard KPIs.
- **What they do:**
  - **Tag Mother Tree (`/trees/capture`):** Capture photo (in-app camera + EXIF GPS), device GPS, species (English / मराठी / Botanical), measurements (Height, GBH, Clear Bole, Age), 3–5 comparison trees, and 4 quality ratings (`0/1/2`). Works offline via IndexedDB queue (`/sync`).
  - **Edit & Resubmit Returned Trees (`/trees/[id]`):** Fix details if an RFO returns a tree for correction.
  - **Record Seed Collection (`/seeds/collect`):** Create seasonal seed lots against **Approved Plus Trees** only.
  - **Report Saplings (`/saplings`):** Enter saplings raised against nursery seed issues (supports multiple revisions).

### 2) Forester (वनपाल) — *Range Level*
- **Data Scope:** Views all trees, collections, reminders, and seed stock across their **Range**.
- **What they do:**
  - Same field capabilities as Beat Guard (Tag Trees, Edit Returned Trees, Record Seed Lots, Report Saplings) plus monitoring all Beat records within their Range.
  - Cannot access trees from another Range (enforced by server API).

### 3) RFO (वनक्षेत्रपाल) — *Range Level*
- **Data Scope:** Full **Range** visibility.
- **What they do:**
  - **RFO Field Verification (`/queues/verify`):** Inspect tagged candidate trees, capture RFO's own field GPS, and **Verify** (forwards to DCF) or **Return** with mandatory reason. *(Hard rule: An RFO cannot verify a tree they tagged themselves.)*
  - **Issue Seed to Nursery (`/seeds/issue`):** Issue available seed stock from lots to nurseries with indent reference number (over-issuing beyond remaining stock is strictly blocked).
  - **Approve Field Staff (`/approvals/users`):** Approve, reject, or deactivate Beat Guards and Foresters in their Range, and approve Range transfer requests.
  - **Field Entry:** Can also tag candidate trees, collect seed, and report saplings.

### 4) ACF (सहाय्यक वनसंरक्षक) — *District / Sub-Division Level*
- **Data Scope:** Full **District** read-only visibility.
- **What they do:**
  - Monitor District Dashboard, Needs-Attention flags, Tree Register, Boundary Map, Seed Stock Ledger, Collection Calendar, and Reports/Exports.
  - **No tree verification or Plus Tree approval in Version 1.**
  - **Configurable Fallback User Approver (`/approvals/users`):** Can approve Beat Guards & Foresters in their district *only* when enabled in **Rules & Thresholds** (`acfFallbackApprover = true`).

### 5) DCF (उपवनसंरक्षक) — *District / Division Level*
- **Data Scope:** Full **District** authority.
- **What they do:**
  - **DCF Plus Tree Approval (`/queues/approve`):** Review RFO-verified trees and **Approve as Plus Tree** (if score is below district cut-off e.g. `70`, written justification is mandatory), **Reject** with reason, or **Withdraw Approval** with reason (blocks new seed lots on withdrawn trees).
  - **Issue Seed to Nursery (`/seeds/issue`)** & **Add Nurseries (`/nurseries`)** in their district.
  - **District Rules & Thresholds (`/admin/rules`):** Customize Plus Tree score cut-offs, comparison tree counts, spacing (100m), reminder days, and short-viability limits for their district (old tree scores remain preserved alongside recalculated scores).
  - **Approve Team (`/approvals/users`):** Approve/reject/deactivate RFOs, ACFs, Foresters, and Beat Guards in their district.

### 6) Administrator (`ADMIN`) — *State Level (All 36 Districts)*
- **Data Scope:** **All Maharashtra** — full **Add, Edit, and Remove** access across the entire system.
- **What they do:**
  - **User & Role Management (`/admin/users`):** Directly create users with any role (`BEAT_GUARD` → `ADMIN`), assign Email/Password/District/Range/Beat, edit roles/status, or remove accounts. *(Public self-registration is disabled by default so unauthorized users cannot register themselves.)*
  - **Species Master (`/admin/species`):** Manage 100 preloaded native Maharashtra species (Add, Edit, Deactivate/Activate, Remove; fuzzy trilingual search).
  - **Master Data & Boundaries (`/admin/master`):** Import official Division/Range/Beat GeoJSON boundaries, load demo data, or remove all sample records in one confirmed action.
  - **State Default Rules (`/admin/rules`):** Configure state-wide default thresholds and toggle `acfFallbackApprover` or `allowSelfRegistration`.
  - **Full Override Access:** Can also tag, edit, verify, approve, or delete trees, seed lots, nurseries, and seed issues across any district.

---

## 3. Role-to-Page Access Matrix

| Page / Module | Beat Guard | Forester | RFO | ACF | DCF | Admin |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Dashboard & Impact (`/`) | District | District | District | District | District | State |
| Tag Mother Tree (`/trees/capture`) | Yes | Yes | Yes | No | No | Yes |
| Tree Register (`/trees`) | Beat | Range | Range | District | District | State |
| Boundary Map (`/map`) | Beat | Range | Range | District | District | State |
| RFO Verification Queue (`/queues/verify`) | No | No | Yes | No | No | Yes |
| DCF Approval Queue (`/queues/approve`) | No | No | No | No | Yes | Yes |
| Collection Calendar (`/reminders`) | Range | Range | Range | District | District | State |
| Record Seed Lot (`/seeds/collect`) | Yes | Yes | Yes | No | No | Yes |
| Seed Stock & Ledger (`/seeds`) | Range | Range | Range | District | District | State |
| Issue Seed to Nursery (`/seeds/issue`) | No | No | Yes | No | Yes | Yes |
| Nursery Directory (`/nurseries`) | View | View | View | View | View+Add | Full CRUD |
| Sapling Reporting (`/saplings`) | Yes | Yes | Yes | No | Yes | Yes |
| Reports, Excel/CSV, PDF & QR (`/reports`) | Yes | Yes | Yes | Yes | Yes | Yes |
| User Approvals (`/approvals/users`) | No | No | Range | Fallback | District | State |
| Users & Roles Creation (`/admin/users`) | No | No | No | No | No | Yes |
| Species Master (`/admin/species`) | View | View | View | View | View | Full CRUD |
| Rules & Thresholds (`/admin/rules`) | No | No | No | No | District | State |
| Master Data & GeoJSON (`/admin/master`) | No | No | No | No | No | Yes |

---

## 4. Step-by-Step Senior Testing Checklist

### Test 1: Admin Controls & User Creation
1. Sign in as **`admin@gmail.com`** / **`admin123`**.
2. Open **Users & Roles (`/admin/users`)** → Create a new Beat Guard or RFO and verify they can immediately log in.
3. Open **Species Master (`/admin/species`)** → Search `साग` or `tectna` (typo-tolerant search) → Test Edit/Deactivate.
4. Click **मराठी / EN** in the top bar to verify instant bilingual switching across the app.

### Test 2: Pending User Restriction
1. Sign in as **`pending.guard@mahaforest.gov.in`** / **`Forest@123`**.
2. Observe the yellow Pending banner: only read-only Dashboard, Map, and Registers are accessible; capture/approval buttons are hidden and blocked.

### Test 3: Field Tree Tagging, GPS Rules & Scoring (`BEAT_GUARD` / `FORESTER`)
1. Sign in as **`guard.allapalli@mahaforest.gov.in`** / **`Forest@123`**.
2. Go to **Tag Mother Tree (`/trees/capture`)**:
   - Upload/capture a photo.
   - **Negative GPS test:** Enter `Lat: 28.61, Lng: 77.20` (Delhi) → Submit → Server rejects (*outside Maharashtra*).
   - **Valid GPS test:** Enter `Lat: 19.442, Lng: 80.032` (Allapalli, Gadchiroli) → Enter tree measurements & 3 comparison trees → Observe live **100-point Selection Score** → Submit.
3. **Offline test:** Turn off Wi-Fi/Data (or click **Save Offline Draft**), fill a tree form, save offline, check `/sync`, turn network back on and click **Sync All Pending**.

### Test 4: RFO Verification & Self-Verify Guard (`RFO`)
1. Sign in as **`rfo.allapalli@mahaforest.gov.in`** / **`Forest@123`**.
2. Open **RFO Verification (`/queues/verify`)** → Capture RFO GPS → Click **Verify** on the Beat Guard's tree (or test **Return** with a reason and log back in as Beat Guard to test **Edit & Resubmit** on `/trees/[id]`).
3. *Optional:* Tag a tree as RFO and verify the system blocks the same RFO from verifying their own tree.

### Test 5: DCF Approval & Threshold Justification (`DCF`)
1. Sign in as **`dcf.gadchiroli@mahaforest.gov.in`** / **`Forest@123`**.
2. Open **DCF Approval (`/queues/approve`)** → Approve the verified tree as a **Plus Tree**.
3. Open **District Rules (`/admin/rules`)** → Adjust a threshold and verify the change appears in the **Threshold Change Audit Log** (while previously approved trees keep their original submission score).
4. **Data Isolation test:** Notice Gadchiroli DCF cannot see Pune DCF's (`MH-PUN-2026-0001`) trees.

### Test 6: Complete Seed → Nursery → Sapling Chain
1. Sign in as **Beat Guard** (`guard.allapalli@mahaforest.gov.in`):
   - Open **Collection Calendar (`/reminders`)** → Check `Due Now` / `Starting Soon` / 12-Month Calendar → Click **Record Collection** on an approved tree.
   - Enter clean weight (kg) and 100g seed sample count → Verify auto-calculated `Estimated Seeds` & `Viable Seeds`.
2. Sign in as **RFO** (`rfo.allapalli@mahaforest.gov.in`):
   - Open **Issue to Nursery (`/seeds/issue`)** → Try issuing **more kg than available** → Server rejects over-issue. Issue a valid quantity to **Allapalli Central Nursery** → Open **Seed Lots (`/seeds`)** → Click **Ledger** to inspect running balance.
3. Open **Sapling Reports (`/saplings`)** → Submit a sapling count revision → Verify Dashboard KPIs update immediately.

### Test 7: Exports, QR Cards & PWA Install
1. Open **Exports & QR (`/reports`)** → Download **Excel (`.xlsx`)**, **CSV**, **Monthly PDF**, and preview **Printable QR Tree Cards**.
2. On Android Chrome or iPhone Safari (on HTTPS/Vercel), tap **Install App / अ‍ॅप इन्स्टॉल करा** to install as a standalone mobile app.
