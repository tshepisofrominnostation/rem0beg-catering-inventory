# 🍽️ Rem0Beg Catering Inventory Manager

> *Know exactly where every tent, chair, and fork is. Every single one.*

**Built by Tshepiso Freddy Thosago | Rem0Beg Solutions**

[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=for-the-badge&logo=javascript)](https://javascript.com)
[![Netlify](https://img.shields.io/badge/Live-Netlify-00C7B7?style=for-the-badge&logo=netlify)](https://rem0beg-catering.netlify.app)
[![Chart.js](https://img.shields.io/badge/Charts-Chart.js-FF6384?style=for-the-badge)](https://chartjs.org)

---

## 🌐 Live Demo

**👉 [https://rem0beg-catering.netlify.app](https://rem0beg-catering.netlify.app)**

**Demo Credentials:** `admin` / `admin123`

---

## 💡 What It Solves

Catering and events companies manage thousands of items — tents, chairs, cutlery, crockery, glassware — that leave the warehouse for events and must come back. Manual paper tracking leads to:

- Missing equipment discovered only at next booking
- No record of which client last had an item
- End-of-season stock counts that take days
- Lost revenue from unreturned or damaged items

Rem0Beg Catering Inventory Manager replaces paper registers with barcode/QR scanning, real-time status tracking, and automatic movement history.

---

## 🏗️ Architecture

```
Single-Page Application (Vanilla JS + HTML + CSS)
  - Zero framework overhead — loads instantly on any device
  - No server required — 100% client-side state management
  - Chart.js for inventory analytics
  - Responsive for desktop, tablet, and mobile
  - Print-to-PDF ready for reports
```

**Why vanilla JS for this?**
An inventory scanning terminal in a warehouse needs to load fast, work on low-spec tablets, and function on poor Wi-Fi. A React bundle adds 150KB before your code runs. Vanilla JS adds zero overhead — the right choice for the environment.

---

## 📋 Features

### 🔐 Login & Role System
- Secure login with role-based access (Admin, Manager, Warehouse Staff)
- Demo: `admin/admin123` | `manager/manager123` | `staff/staff123`

### 📊 Dashboard
- 5 live KPI cards: Total Items, In Store, Out on Hire, Missing, Returned Today
- Doughnut chart showing real-time inventory status breakdown
- Live activity feed of recent check-ins/check-outs
- Live clock

### 📦 Inventory Module
- Full item table: Code, Name, Description, Category, Qty Available, Qty Out, Status, Location
- Click any row to open detailed item view with movement history
- Category filter and live search
- Add new items via modal
- 10 demo items across 6 categories

### 📷 Scan Module
- Barcode scanner simulation
- QR code scanner simulation
- Manual item code entry (works with USB barcode scanners — they behave as keyboards)
- **Check-Out form:** Client, Event, Date, Quantity, Driver, Vehicle Reg, Staff Member
- **Check-In form:** Returned Qty, Damaged Qty, Missing Qty, Notes
- Real-time status update on scan

### 🏭 Warehouse Locations
- 9 storage bins (A01–H01 + add new)
- Each bin linked to a category

### 👥 Client Management
- Client cards with contact details
- Outstanding items indicator
- Rental count and revenue per client

### 📋 Reports
- Inventory Report, Missing Items Report, Damaged Items Report, Rental Report
- PDF and Excel export buttons
- Live rental summary table with overdue alerts

### 🔔 Notifications
- Overdue return alerts
- Missing items warnings
- Low stock notifications

### 🤖 AI Insights (Placeholder)
- Demand Forecasting — Q3 2026
- Inventory Trend Analysis — Q3 2026
- Predictive Stock Replenishment — Q4 2026
- Event Planning Recommendations — Q4 2026

---

## 📦 Demo Inventory Data

| Code | Item | Category | Location |
|------|------|----------|----------|
| TENT001 | 3x6 Tent | Tents | A01 |
| TENT002 | 5x10 Tent | Tents | A01 |
| CHAIR001 | Plastic Chair | Furniture | B01 |
| TABLE001 | Round Table | Furniture | C01 |
| PLATE001 | Dinner Plate | Crockery | E01 |
| FORK001 | Stainless Fork | Cutlery | D01 |
| KNIFE001 | Stainless Knife | Cutlery | D01 |
| SPOON001 | Dessert Spoon | Cutlery | D01 |
| GLASS001 | Wine Glass | Glassware | F01 |
| COOL001 | Cooler Box | Equipment | G01 |

---

## 💡 Interview Q&A

**"Why a SPA instead of a multi-page app?"**
> Inventory scanning requires fast state transitions — a staff member scans 200 chairs in 10 minutes. Page reloads would slow this down. SPA keeps all state in memory, transitions are instant, and the scanner (USB HID) never loses its input focus.

**"How does USB barcode scanning work without a special SDK?"**
> USB HID barcode scanners behave exactly like keyboards. They type the barcode string and press Enter. The browser's standard `keydown` event captures this. No special driver, no SDK, no permissions required — it just works in any browser.

**"How would you add a real database backend?"**
> Replace the in-memory `ITEMS` array with API calls to a Node.js/Express + PostgreSQL backend. Each `ITEMS.find()` becomes a `GET /api/items/:code`. The state management pattern stays identical — only the data source changes. I'd use Supabase for rapid deployment with built-in RLS for multi-branch isolation.

**"How would you scale this for a catering company with 3 warehouses?"**
> Add a `warehouse_id` field to every item and movement record. The login JWT contains the user's warehouse assignment. The inventory view filters by warehouse. Head office gets a cross-warehouse dashboard. Same architecture — just one extra foreign key.

**"How do you prevent the same item being checked out twice simultaneously?"**
> In a real backend: atomic PostgreSQL transaction with a `WHERE qty_available >= requested_qty` check inside the transaction boundary. The second concurrent request sees the updated qty and fails cleanly. Same pattern I implemented in Rem0Beg Pay.

---

## ⚙️ Local Setup

```bash
git clone https://github.com/tshepisofrominnostation/rem0beg-catering-inventory.git
cd rem0beg-catering-inventory

# It's a static HTML file — just open it
open index.html
# or
npx serve .
```

---

## 🗺️ Roadmap

- [x] Login + role system
- [x] Dashboard with KPIs and doughnut chart
- [x] Full inventory table with click-to-detail
- [x] Barcode/QR scan simulation + manual entry
- [x] Check-out and check-in forms
- [x] Warehouse bin management
- [x] Client management
- [x] Reports with export buttons
- [x] Notification system
- [x] AI insights placeholder
- [ ] Real backend (Node.js + PostgreSQL)
- [ ] Live camera barcode scanning (QuaggaJS)
- [ ] WhatsApp notifications for overdue returns
- [ ] PWA for offline warehouse use
- [ ] Multi-branch / multi-warehouse support

---

## 👤 About

**Developer:** Tshepiso Freddy Thosago | Rem0Beg Solutions  
**Portfolio:** [tshepiso-thosago.netlify.app](https://tshepiso-thosago.netlify.app)  
**GitHub:** [github.com/tshepisofrominnostation](https://github.com/tshepisofrominnostation)
