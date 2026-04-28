# Stitch Stories — Master Dashboard Setup Guide
**Last Updated:** March 2026
**Spreadsheet:** [Stitch Stories — Master Dashboard Data](https://docs.google.com/spreadsheets/d/1sBNnm2qVhuG1CvIYAQIFxzDeLFkLOzmeZCn9b1THNvs)
**Apps Script Project ID:** `1Vv1UCefqd5T4bA4QRDuoSlM-EdDSQ3YmzWTL-gcKYRzUJtOkoy5DVCzV`

---

## Table of Contents
1. [Architecture Overview](#1-architecture-overview)
2. [Data Sources & Coupler.io Syncs](#2-data-sources--couplerío-syncs)
3. [Critical Column Schemas](#3-critical-column-schemas)
4. [COMBINED Tab Formula](#4-combined-tab-formula)
5. [DASHBOARD_METRICS Reference](#5-dashboard_metrics-reference)
6. [Apps Script Functions](#6-apps-script-functions)
7. [Looker Studio Report Setup](#7-looker-studio-report-setup)
8. [Known Issues & Fixes](#8-known-issues--fixes)
9. [Maintenance Checklist](#9-maintenance-checklist)
10. [Troubleshooting Guide](#10-troubleshooting-guide)

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│              DATA SOURCES (auto-synced via Coupler.io)  │
│  Shopify Orders  │  Google Ads  │  Meta Ads             │
│  Shopify Customers                                      │
└────────────────────────┬────────────────────────────────┘
                         │ Raw data lands in tabs:
                         ▼
┌─────────────────────────────────────────────────────────┐
│         GOOGLE SHEET: Master Dashboard Data             │
│  Tabs: Shopify_Orders │ Google_Ads │ Meta_Ads           │
│        Shopify_Customers │ Logic_Store1/2/3             │
│        COMBINED (unified order log)                     │
│        DASHBOARD_METRICS (KPI summary)                  │
└─────────────────────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────┐
│         LOOKER STUDIO: Stitch Stories — Live Dashboard  │
│  Page 1: Executive Summary                              │
│  Page 2: Revenue & Orders                               │
│  Page 3: Marketing / Ad Spend                           │
│  Page 4: Customer Insights                              │
│  Page 5: Channel Comparison                             │
└─────────────────────────────────────────────────────────┘
```

**Sync Schedule:** Coupler.io refreshes all data sources daily at 7:00 AM IST.

---

## 2. Data Sources & Coupler.io Syncs

### Shopify Orders
- **Source:** Shopify store `stitch-stories-8967.myshopify.com`
- **Destination tab:** `Shopify_Orders`
- **Coupler.io dataflow:** Shopify → Google Sheets
- **Fields exported:** Store, Order ID, Order Name, Date, Currency, Financial Status, Fulfillment Status, Discount Code, Tags, Total, Subtotal, Discount Amount

### Google Ads
- **Source:** Google Ads account (Customer ID: 9772353792)
- **Destination tab:** `Google_Ads`
- **Coupler.io dataflow:** Google Ads → Google Sheets
- **IMPORTANT:** Coupler.io adds ~10 metadata columns BEFORE the actual metrics. See Section 3 for exact mapping.

### Meta Ads
- **Source:** Meta Ads Manager account
- **Destination tab:** `Meta_Ads`
- **Coupler.io dataflow:** Meta Ads → Google Sheets

### Shopify Customers
- **Source:** Shopify store `stitch-stories-8967.myshopify.com`
- **Destination tab:** `Shopify_Customers`

### Offline Stores (Logic POS)
- **Tabs:** `Logic_Store1`, `Logic_Store2`, `Logic_Store3`
- **Data entry:** Manual or Logic POS export
- **Required columns:** Date (A), Order ID (B), Customer (C), Revenue (L)

---

## 3. Critical Column Schemas

THESE SCHEMAS ARE CRITICAL. Formulas in DASHBOARD_METRICS and COMBINED depend on exact column positions.

### Shopify_Orders
- A: Store Name
- B: Order ID (numeric)
- C: Order Name (e.g. "#5505")
- D: Order Date (datetime) — USE D, NOT C FOR DATES
- E: Currency
- F: Financial Status
- G: Fulfillment Status
- H: Discount Code
- I: Tags
- J: Order Total / Net Revenue (used for GMV)
- K: Subtotal
- L: Discount Amount

### Google_Ads (Coupler.io shifts all metric columns right by ~10)
- A: Account Name
- B: Customer ID
- C: Date
- D: Campaign Name
- E: Type Code ("TsBE") — NOT Spend
- F: Campaign ID (~21 billion) — NOT Impressions
- G: Status
- H: Start Date
- I: End Date
- J: Budget
- K: Spend / Cost (INR) — USE FOR AD SPEND
- L: CPC
- M: Cost per Conversion
- N: Impressions — USE FOR IMPRESSIONS
- O: Clicks — USE FOR CLICKS
- P: CTR
- Q: Conversions
- R: View-through Conversions
- NOTE: Conversion Value is NOT EXPORTED by Coupler.io

### Meta_Ads
- A: Date
- B: Campaign Name
- C: Ad Set Name
- D: Ad Name
- E: Spend (INR) — USE FOR META SPEND
- F: Impressions
- G: Reach
- H: Clicks
- I: CTR
- J: CPC
- K: CPM
- L: Conversions
- M: Conversion Value (currently 0)
- N: ROAS

---

## 4. COMBINED Tab Formula

Paste this into COMBINED!A2. Then format column A as Date Time.

=IFERROR(QUERY({IFERROR(FILTER({Shopify_Orders!D2:D,IF(Shopify_Orders!A2:A<>"","Shopify Online",""),Shopify_Orders!G2:G,Shopify_Orders!B2:B,Shopify_Orders!E2:E,Shopify_Orders!H2:H,Shopify_Orders!I2:I,IF(Shopify_Orders!A2:A<>"",1,0),Shopify_Orders!K2:K,Shopify_Orders!L2:L,Shopify_Orders!J2:J,Shopify_Orders!F2:F},Shopify_Orders!A2:A<>""),{"","","","","","","","","","","",""});IFERROR(FILTER({Logic_Store1!A2:A,IF(Logic_Store1!A2:A<>"","Logic Store 1",""),IF(Logic_Store1!A2:A<>"","Offline - Store 1",""),Logic_Store1!B2:B,Logic_Store1!C2:C,Logic_Store1!E2:E,Logic_Store1!F2:F,Logic_Store1!H2:H,Logic_Store1!J2:J,Logic_Store1!K2:K,Logic_Store1!L2:L,Logic_Store1!M2:M},Logic_Store1!A2:A<>""),{"","","","","","","","","","","",""});IFERROR(FILTER({Logic_Store2!A2:A,IF(Logic_Store2!A2:A<>"","Logic Store 2",""),IF(Logic_Store2!A2:A<>"","Offline - Store 2",""),Logic_Store2!B2:B,Logic_Store2!C2:C,Logic_Store2!E2:E,Logic_Store2!F2:F,Logic_Store2!H2:H,Logic_Store2!J2:J,Logic_Store2!K2:K,Logic_Store2!L2:L,Logic_Store2!M2:M},Logic_Store2!A2:A<>""),{"","","","","","","","","","","",""});IFERROR(FILTER({Logic_Store3!A2:A,IF(Logic_Store3!A2:A<>"","Logic Store 3",""),IF(Logic_Store3!A2:A<>"","Offline - Store 3",""),Logic_Store3!B2:B,Logic_Store3!C2:C,Logic_Store3!E2:E,Logic_Store3!F2:F,Logic_Store3!H2:H,Logic_Store3!J2:J,Logic_Store3!K2:K,Logic_Store3!L2:L,Logic_Store3!M2:M},Logic_Store3!A2:A<>""),{"","","","","","","","","","","",""})},"SELECT * WHERE Col1 IS NOT NULL ORDER BY Col1 DESC",0),"No data yet")

---

## 5. DASHBOARD_METRICS Reference

### Revenue & Orders (Rows 4-17)
Row 5 — Total GMV All Channels: =IFERROR(SUM(Shopify_Orders!J2:J)+SUM(Logic_Store1!L2:L)+SUM(Logic_Store2!L2:L)+SUM(Logic_Store3!L2:L),0)
Row 6 — Shopify Online: =IFERROR(SUM(Shopify_Orders!J2:J),0)
Row 7 — Logic Store 1: =IFERROR(SUM(Logic_Store1!L2:L),0)
Row 8 — Logic Store 2: =IFERROR(SUM(Logic_Store2!L2:L),0)
Row 9 — Logic Store 3: =IFERROR(SUM(Logic_Store3!L2:L),0)
Row 10 — Total Orders: =IFERROR(COUNTA(Shopify_Orders!B2:B)+COUNTA(Logic_Store1!B2:B)+COUNTA(Logic_Store2!B2:B)+COUNTA(Logic_Store3!B2:B),0)
Row 11 — Shopify Orders: =IFERROR(COUNTA(Shopify_Orders!B2:B),0)
Row 12 — Offline Orders: =IFERROR(COUNTA(Logic_Store1!B2:B)+COUNTA(Logic_Store2!B2:B)+COUNTA(Logic_Store3!B2:B),0)
Row 13 — AOV Shopify: =IFERROR(B6/B11,0)
Row 14 — AOV Offline: =IFERROR((B7+B8+B9)/B12,0)
Row 15 — AOV Blended: =IFERROR(B5/B10,0)
Row 16 — Total Discounts: =IFERROR(SUM(Shopify_Orders!L2:L),0)
Row 17 — Discount Pct: =IFERROR(B16/B6,0)

### Ad Spend & ROAS (Rows 19-31)
Row 20 — Meta Spend: =IFERROR(SUM(Meta_Ads!E2:E),0)
Row 21 — Meta Revenue Attributed: =IFERROR(SUM(Meta_Ads!M2:M),0)
Row 22 — Meta ROAS: =IFERROR(B21/B20,0)
Row 23 — Google Ads Spend: =IFERROR(SUM(Google_Ads!K2:K),0)  [Col K = Spend, NOT Col E]
Row 24 — Google Conversion Value: =0  [Not in export — update when tracking configured]
Row 25 — Google ROAS: =IFERROR(B24/B23,0)
Row 26 — Blended Ad Spend: =B20+B23
Row 27 — Blended ROAS: =IFERROR((B21+B24)/(B20+B23),0)
Row 28 — Meta Impressions: =IFERROR(SUM(Meta_Ads!F2:F),0)
Row 29 — Meta Clicks: =IFERROR(SUM(Meta_Ads!H2:H),0)
Row 30 — Google Impressions: =IFERROR(SUM(Google_Ads!N2:N),0)  [Col N, NOT F]
Row 31 — Google Clicks: =IFERROR(SUM(Google_Ads!O2:O),0)  [Col O, NOT G]

### Customers (Rows 33-37)
Row 34 — Total Unique Customers: =IFERROR(COUNTA(Shopify_Customers!A2:A),0)
Row 35 — Repeat Customers: =IFERROR(COUNTIF(Shopify_Customers!B2:B,">1"),0)
Row 36 — Repeat Rate Pct: =IFERROR(B35/B34,0)
Row 37 — New Customers: =IFERROR(B34-B35,0)

---

## 6. Apps Script Functions

Access via: Extensions > Apps Script

- setupDashboard(): Full rebuild from scratch. WARNING: clears and rewrites DASHBOARD_METRICS.
- buildMetricsStructure(ss): Writes labels and headers.
- buildMetricsFormulas(ss): Writes all IFERROR formulas to column B.
- formatDashboard(ss): Applies INR, percentage, and ROAS number formats.
- restoreCombinedFormula(): Logs guidance for restoring COMBINED!A2 formula.
- diagGoogleAds(): Diagnostic — logs all Google_Ads column headers and row 2 values.

---

## 7. Looker Studio Report: Stitch Stories — Live Dashboard

### Connecting Data
1. Go to lookerstudio.google.com
2. Create blank report > Add data > Google Sheets
3. Allow popups for lookerstudio.google.com in Chrome (required for OAuth)
4. Authorize Google Sheets access
5. Select spreadsheet: Stitch Stories — Master Dashboard Data

### 5 Report Pages

Page 1 — Executive Summary:
- Scorecards: Total GMV, Total Orders, AOV, Blended Spend, Blended ROAS
- Time series: Revenue over time (COMBINED tab)
- Donut: Revenue by channel

Page 2 — Revenue & Orders:
- Time series: Orders by date
- Bar chart: Revenue by channel
- Table: Order details (COMBINED tab)
- Scorecards: Discounts, Discount %

Page 3 — Marketing / Ad Spend:
- Scorecards: Meta Spend, Google Spend, Blended Spend
- Bar: Impressions by platform
- Bar: Clicks by platform
- Note: ROAS=0 until conversion value tracking is configured

Page 4 — Customer Insights:
- Scorecards: Total Customers, Repeat Rate %
- Pie: New vs Repeat customers
- Table: Top customers

Page 5 — Channel Comparison:
- Side-by-side: Shopify Online vs Offline stores
- Stacked bar: GMV by channel over time

---

## 8. Known Issues & Fixes

Issue 1: COMBINED!A showing order names instead of dates
- Cause: Formula used Shopify_Orders!C2:C (Order Name) not D2:D (datetime)
- Fix: Replace C2:C with D2:D in COMBINED formula. Format col A as Date Time.

Issue 2: DASHBOARD_METRICS B19 showing #VALUE! error
- Cause: setValue("VALUE") in Apps Script interprets as error token
- Fix: Copy B4, then Ctrl+Shift+V (paste values only) onto B19

Issue 3: Google Ads showing trillions
- Cause: Formula used col E (Campaign IDs ~21B) not col K (Spend)
- Fix: Use K2:K for spend, N2:N for impressions, O2:O for clicks

Issue 4: Google Ads ROAS = 0
- Cause: Conversion Value column not exported by Coupler.io
- Fix: Set up Google Ads conversion value tracking, then update B24 formula

Issue 5: Meta ROAS = 0
- Cause: Meta Ads!M column exports as 0
- Fix: Configure conversion value in Meta Events Manager

---

## 9. Maintenance Checklist

Daily (automated):
- Coupler.io syncs at 7 AM IST
- COMBINED and DASHBOARD_METRICS auto-recalculate

Weekly (manual):
- Verify total GMV looks reasonable
- Check for #REF! or #VALUE! errors
- Run diagGoogleAds() to confirm column schema unchanged
- Check Coupler.io sync history for failures

Monthly:
- Export DASHBOARD_METRICS snapshot for month-over-month comparison
- Review Coupler.io plan limits
- Update Looker Studio date range filters

If Coupler.io changes export format:
1. Run diagGoogleAds() to see new column layout
2. Update B23, B30, B31 formulas with correct column letters
3. Update Looker Studio calculated fields if needed

---

## 10. Troubleshooting Guide

DASHBOARD_METRICS shows #REF! errors:
- Check if raw data tab was deleted or renamed

Coupler.io sync fails:
- Go to coupler.io > Your dataflows > check errors
- Re-authorize access to Shopify/Google Ads/Meta Ads

COMBINED tab shows "No data yet":
- Shopify_Orders tab is empty — Coupler.io sync failed

Totals look wrong after Coupler.io update:
1. Run diagGoogleAds() to check if columns shifted
2. Update affected formulas

Google Ads impressions/clicks showing impossible numbers:
- Column schema shifted — run diagGoogleAds() and update:
  B23: SUM(Google_Ads!K2:K) for Spend
  B30: SUM(Google_Ads!N2:N) for Impressions
  B31: SUM(Google_Ads!O2:O) for Clicks

---

## Appendix: Tab Summary

| Tab | Purpose | Updated By |
|-----|---------|------------|
| DASHBOARD_METRICS | KPI summary | Auto (formulas) |
| COMBINED | Unified order log | Auto (QUERY formula) |
| Shopify_Orders | Raw Shopify orders | Coupler.io daily 7AM |
| Shopify_Customers | Customer list | Coupler.io daily 7AM |
| Google_Ads | Raw Google Ads data | Coupler.io daily 7AM |
| Meta_Ads | Raw Meta Ads data | Coupler.io daily 7AM |
| Logic_Store1 | Offline Store 1 | Manual |
| Logic_Store2 | Offline Store 2 | Manual |
| Logic_Store3 | Offline Store 3 | Manual |

Generated by Claude Code • Stitch Stories Dashboard Project • March 2026
