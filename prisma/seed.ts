/**
 * Seed: mirrors the design-handoff prototypes.
 *
 * Canon: "today" is Ashadh 29, 2083 BS (= 2026-07-13 AD), the tail of
 * fiscal year 2082/83. The prototype pairs Miti 2082-03-27 with AD
 * 2026-07-11, which is calendar-inconsistent; we keep every label format
 * (FY "2082/83", invoice SM-2082/83-004172, month names Magh→Ashadh) and
 * use the calendar-correct BS year 2083 for current-month mitis.
 *
 * The system is "adopted mid-year": the invoice counter starts where the
 * seeded history ends, and gap-free sequencing is enforced from there on.
 */
import "dotenv/config";
import { PrismaClient, Prisma, Tier, SaleType, LedgerTxn, DocKind } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { bsToAd, formatMiti, daysInBsMonth, type BsDate } from "../src/lib/bs-date";
import { vat13, amountInWords } from "../src/lib/money";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// deterministic RNG (mulberry32)
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(2083);
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

const FY = "2082/83";
const TODAY_BS: BsDate = { y: 2083, m: 3, d: 29 };
const TODAY_AD = bsToAd(TODAY_BS); // 2026-07-13

// Six chart months: Magh 2082 … Ashadh 2083, activity scaled per month
const MONTHS: { y: number; m: number; factor: number }[] = [
  { y: 2082, m: 10, factor: 0.726 }, // Magh
  { y: 2082, m: 11, factor: 0.781 }, // Falgun
  { y: 2082, m: 12, factor: 0.858 }, // Chaitra
  { y: 2083, m: 1, factor: 0.831 },  // Baishakh
  { y: 2083, m: 2, factor: 0.934 },  // Jestha
  { y: 2083, m: 3, factor: 1.0 },    // Ashadh (current, through day 29)
];

const CENTRAL = { name: "SajiloMed Central", pan: "610000001" };

type CatBrand = {
  key: string;
  brand: string;
  manufacturer: string;
  packSize: number;
  ratePaisa: number; // sale, per unit, pre-VAT
  costPaisa: number; // per unit
  dailyAvg: number;  // units/day at factor 1.0
  targetStock: number; // qtyOnHand today
  batchNo: string;
  expiry: string; // yyyy-mm-dd (AD)
  molecule: string;
  form: string;
  strength: string;
  rxClass: "OTC" | "Rx";
  category: string;
  blurb: string;
  genericLabel: string; // "Metformin 500mg"
};

// Catalog — auto-order brands use the prototype's exact avgs/stocks.
const CATALOG: CatBrand[] = [
  { key: "glycomet", brand: "Glycomet 500", manufacturer: "USV", packSize: 100, ratePaisa: 270, costPaisa: 215, dailyAvg: 18, targetStock: 60, batchNo: "MET8830", expiry: "2027-11-30", molecule: "Metformin", form: "tablet", strength: "500mg", rxClass: "Rx", category: "chronic", blurb: "diabetes", genericLabel: "Metformin 500mg" },
  { key: "okamet", brand: "Okamet 500", manufacturer: "Cipla", packSize: 100, ratePaisa: 260, costPaisa: 210, dailyAvg: 16, targetStock: 60, batchNo: "OKM2210", expiry: "2027-09-30", molecule: "Metformin", form: "tablet", strength: "500mg", rxClass: "Rx", category: "chronic", blurb: "diabetes", genericLabel: "Metformin 500mg" },
  { key: "amlopin", brand: "Amlopin 5", manufacturer: "Deurali-Janta", packSize: 100, ratePaisa: 320, costPaisa: 255, dailyAvg: 13, targetStock: 380, batchNo: "AML2291", expiry: "2027-03-31", molecule: "Amlodipine", form: "tablet", strength: "5mg", rxClass: "Rx", category: "chronic", blurb: "blood pressure", genericLabel: "Amlodipine 5mg" },
  { key: "amlovas", brand: "Amlovas 5", manufacturer: "Macleods", packSize: 100, ratePaisa: 330, costPaisa: 260, dailyAvg: 9, targetStock: 260, batchNo: "AMV1832", expiry: "2027-06-30", molecule: "Amlodipine", form: "tablet", strength: "5mg", rxClass: "Rx", category: "chronic", blurb: "blood pressure", genericLabel: "Amlodipine 5mg" },
  { key: "calpol", brand: "Calpol 500", manufacturer: "GSK", packSize: 200, ratePaisa: 180, costPaisa: 135, dailyAvg: 40, targetStock: 500, batchNo: "PCM2240", expiry: "2027-08-31", molecule: "Paracetamol", form: "tablet", strength: "500mg", rxClass: "OTC", category: "everyday", blurb: "fever & pain", genericLabel: "Paracetamol 500mg" },
  { key: "cetamol", brand: "Cetamol 500", manufacturer: "Lomus", packSize: 200, ratePaisa: 170, costPaisa: 130, dailyAvg: 55, targetStock: 740, batchNo: "CTM5501", expiry: "2027-05-31", molecule: "Paracetamol", form: "tablet", strength: "500mg", rxClass: "OTC", category: "everyday", blurb: "fever & pain", genericLabel: "Paracetamol 500mg" },
  { key: "jeevanjal", brand: "Jeevan Jal", manufacturer: "NPL", packSize: 50, ratePaisa: 1800, costPaisa: 1350, dailyAvg: 28, targetStock: 980, batchNo: "ORS1140", expiry: "2027-02-28", molecule: "ORS", form: "sachet", strength: "21g", rxClass: "OTC", category: "everyday", blurb: "rehydration", genericLabel: "ORS sachet" },
  { key: "zithrox", brand: "Zithrox 500", manufacturer: "Nepal Pharma", packSize: 50, ratePaisa: 800, costPaisa: 620, dailyAvg: 12, targetStock: 80, batchNo: "AZI3390", expiry: "2026-08-10", molecule: "Azithromycin", form: "tablet", strength: "500mg", rxClass: "Rx", category: "everyday", blurb: "antibiotic", genericLabel: "Azithromycin 500mg" },
  { key: "cetzine", brand: "Cetzine 10", manufacturer: "GSK", packSize: 100, ratePaisa: 220, costPaisa: 160, dailyAvg: 100, targetStock: 410, batchNo: "CET5521", expiry: "2026-08-05", molecule: "Cetirizine", form: "tablet", strength: "10mg", rxClass: "OTC", category: "everyday", blurb: "allergy", genericLabel: "Cetirizine 10mg" },
  { key: "drise", brand: "D-Rise 60K", manufacturer: "USV", packSize: 4, ratePaisa: 12000, costPaisa: 9500, dailyAvg: 60, targetStock: 60, batchNo: "VTD9011", expiry: "2026-10-01", molecule: "Vitamin D3", form: "capsule", strength: "60000 IU", rxClass: "OTC", category: "wellness", blurb: "wellness", genericLabel: "Vitamin D3 60K" },
  { key: "pantop", brand: "Pantop 40", manufacturer: "Aristo", packSize: 100, ratePaisa: 600, costPaisa: 545, dailyAvg: 105, targetStock: 220, batchNo: "PAN2255", expiry: "2026-10-05", molecule: "Pantoprazole", form: "tablet", strength: "40mg", rxClass: "Rx", category: "everyday", blurb: "acidity", genericLabel: "Pantoprazole 40mg" },
  { key: "amoxil", brand: "Amoxil 250", manufacturer: "GSK", packSize: 100, ratePaisa: 550, costPaisa: 470, dailyAvg: 115, targetStock: 300, batchNo: "AMX1170", expiry: "2026-09-05", molecule: "Amoxicillin", form: "capsule", strength: "250mg", rxClass: "Rx", category: "everyday", blurb: "antibiotic", genericLabel: "Amoxicillin 250mg" },
  { key: "levera", brand: "Levera 500", manufacturer: "Torrent", packSize: 30, ratePaisa: 2800, costPaisa: 2200, dailyAvg: 95, targetStock: 90, batchNo: "LEV0021", expiry: "2026-09-28", molecule: "Levetiracetam", form: "tablet", strength: "500mg", rxClass: "Rx", category: "rare", blurb: "epilepsy", genericLabel: "Levetiracetam 500mg" },
];

const CASH_CUSTOMERS = [
  "Ram Bhandari", "Sita Gurung", "Kabita Rai", "Dipesh Shrestha", "Mina Tamang",
  "Rajan KC", "Sunita Maharjan", "Hari Prasad Oli", "Gita Lama", "Nabin Adhikari",
  "Bimala Karki", "Suresh Manandhar", "Pramila Joshi", "Keshav Poudel", "Anita Basnet",
];
const CREDIT_PARTIES = [
  { name: "Hulas Traders", pan: "304558721" },
  { name: "Grande Clinic", pan: "305112390" },
  { name: "Om Sai Clinic", pan: "306770145" },
  { name: "Star Medical Hall", pan: "307221856" },
];
const DIRECT_SUPPLIERS = [
  { name: "Everest Pharma Distributors", pan: "302119887" },
  { name: "Kantipur Medi Supply", pan: "301884552" },
];

async function main() {
  console.log("Seeding SajiloMed…");
  const passwordHash = await bcrypt.hash("sajilomed123", 10);

  // ── Parties ──────────────────────────────────────────────────────
  const sagarmatha = await db.pharmacy.create({
    data: {
      name: "Sagarmatha Pharmacy Pvt. Ltd.",
      address: "New Baneshwor, Kathmandu, Nepal",
      pan: "601234567",
      ddaLicence: "04-1187",
      pharmacistName: "Pratima Adhikari",
      pharmacistNpc: "NPC-A-8841",
      anonCode: "A314",
      distanceKm: 0.8,
      deliveryMins: 55,
      subscription: { create: { tier: Tier.GOLD, pricePaisa: 249900 } },
    },
  });
  const medico = await db.pharmacy.create({
    data: {
      name: "New Baneshwor Medico",
      address: "Baneshwor Chowk, Kathmandu",
      pan: "602998811",
      ddaLicence: "04-2231",
      pharmacistName: "Rabin Shakya",
      pharmacistNpc: "NPC-A-9102",
      anonCode: "B807",
      distanceKm: 1.4,
      deliveryMins: 70,
      subscription: { create: { tier: Tier.PREMIUM, pricePaisa: 99900 } },
    },
  });
  const healthmart = await db.pharmacy.create({
    data: {
      name: "Himal HealthMart",
      address: "Shantinagar, Kathmandu",
      pan: "603445260",
      ddaLicence: "04-1954",
      pharmacistName: "Sarita Bhattarai",
      pharmacistNpc: "NPC-A-7756",
      anonCode: "C129",
      distanceKm: 2.1,
      deliveryMins: 85,
      subscription: { create: { tier: Tier.GENERAL } },
    },
  });

  const everest = await db.supplier.create({
    data: { name: "Everest Pharma Distributors", pan: "302119887", type: "WHOLESALER" },
  });
  const kantipur = await db.supplier.create({
    data: { name: "Kantipur Medi Supply", pan: "301884552", type: "WHOLESALER" },
  });
  const himalaya = await db.supplier.create({
    data: { name: "Himalaya Imports Pvt. Ltd.", pan: "303667214", type: "IMPORTER" },
  });
  const alpine = await db.supplier.create({
    data: { name: "Alpine Meditrade", pan: "308990417", type: "IMPORTER" },
  });

  const [, , , , customer] = await Promise.all([
    db.user.create({ data: { email: "admin@sajilomed.com", passwordHash, name: "SajiloMed Admin", role: "ADMIN" } }),
    db.user.create({ data: { email: "pharmacy@sagarmatha.com.np", passwordHash, name: "Pratima Adhikari", role: "PHARMACY", pharmacyId: sagarmatha.id } }),
    db.user.create({ data: { email: "supplier@everest.com.np", passwordHash, name: "Everest Sales Desk", role: "SUPPLIER", supplierId: everest.id } }),
    db.user.create({ data: { email: "supplier@kantipur.com.np", passwordHash, name: "Kantipur Sales Desk", role: "SUPPLIER", supplierId: kantipur.id } }),
    db.user.create({ data: { email: "anjali@example.com", passwordHash, name: "Anjali Karki", phone: "9841000000", role: "CUSTOMER" } }),
  ]);

  // ── Catalog ──────────────────────────────────────────────────────
  const productByGeneric = new Map<string, string>();
  const brandId = new Map<string, string>();
  for (const c of CATALOG) {
    let productId = productByGeneric.get(c.genericLabel);
    if (!productId) {
      const p = await db.product.create({
        data: { molecule: c.molecule, form: c.form, strength: c.strength, rxClass: c.rxClass, category: c.category, blurb: c.blurb },
      });
      productId = p.id;
      productByGeneric.set(c.genericLabel, productId);
    }
    const b = await db.brand.create({
      data: { productId, name: c.brand, manufacturer: c.manufacturer, packSize: c.packSize },
    });
    brandId.set(c.key, b.id);
  }

  // Marketplace stock at the two other pharmacies (compare card: 96 / 104 / 110 for Amlodipine ×30)
  const marketStock: { pharmacyId: string; key: string; rate: number; qty: number; batch: string }[] = [
    { pharmacyId: medico.id, key: "amlopin", rate: 347, qty: 420, batch: "AML7710" },
    { pharmacyId: healthmart.id, key: "amlopin", rate: 367, qty: 150, batch: "AML8825" },
    { pharmacyId: medico.id, key: "calpol", rate: 190, qty: 900, batch: "PCM7301" },
    { pharmacyId: healthmart.id, key: "cetamol", rate: 175, qty: 1200, batch: "CTM9915" },
    { pharmacyId: medico.id, key: "glycomet", rate: 285, qty: 300, batch: "MET7702" },
    { pharmacyId: healthmart.id, key: "okamet", rate: 265, qty: 500, batch: "OKM8830" },
    { pharmacyId: medico.id, key: "cetzine", rate: 230, qty: 600, batch: "CET7119" },
    { pharmacyId: healthmart.id, key: "cetzine", rate: 240, qty: 350, batch: "CET8240" },
    { pharmacyId: medico.id, key: "jeevanjal", rate: 1900, qty: 400, batch: "ORS7501" },
    { pharmacyId: medico.id, key: "drise", rate: 12500, qty: 80, batch: "VTD7203" },
    { pharmacyId: healthmart.id, key: "drise", rate: 13000, qty: 40, batch: "VTD8114" },
    { pharmacyId: healthmart.id, key: "levera", rate: 2950, qty: 60, batch: "LEV8501" },
  ];
  for (const s of marketStock) {
    const cat = CATALOG.find((c) => c.key === s.key)!;
    await db.batch.create({
      data: {
        pharmacyId: s.pharmacyId, brandId: brandId.get(s.key)!, batchNo: s.batch,
        expiry: new Date(cat.expiry), qtyOnHand: s.qty,
        costPaisa: Math.round(s.rate * 0.78), salePricePaisa: s.rate,
      },
    });
  }

  // ── Six months of history for Sagarmatha ─────────────────────────
  // We simulate forward, tracking per-brand stock movement, then insert
  // OPENING ledger rows sized so today's balance equals targetStock.
  type Move = { bs: BsDate; key: string; qtyIn: number; qtyOut: number; txn: LedgerTxn; refType: string; refLabel: string };
  const moves: Move[] = [];
  const totals = new Map<string, { in: number; out: number }>();
  const bump = (key: string, dIn: number, dOut: number) => {
    const t = totals.get(key) ?? { in: 0, out: 0 };
    t.in += dIn; t.out += dOut;
    totals.set(key, t);
  };

  type PendingSale = {
    bs: BsDate; customerName: string; customerAddr?: string; buyerPan?: string;
    type: SaleType; paymentMode: string; duePct: number; dueDaysAgo?: number;
    items: { key: string; qty: number }[];
  };
  const pendingSales: PendingSale[] = [];

  // Consumption per month per brand, split into invoices.
  for (const mo of MONTHS) {
    const days = mo.y === TODAY_BS.y && mo.m === TODAY_BS.m ? TODAY_BS.d : daysInBsMonth(mo.y, mo.m);
    // per-brand remaining units to sell this month
    const remaining = new Map<string, number>();
    for (const c of CATALOG) {
      remaining.set(c.key, Math.round(c.dailyAvg * days * mo.factor));
    }
    // walk days; a handful of invoices per day.
    // Days ≥25 of the current month are reserved for the canonical
    // prototype invoices so they end exactly at seq 4172.
    for (let d = 1; d <= days; d++) {
      const bs = { y: mo.y, m: mo.m, d };
      const isCanonWindow = mo.m === TODAY_BS.m && mo.y === TODAY_BS.y && d >= 25;
      if (isCanonWindow) continue;
      const perDay = 3 + Math.floor(rand() * 3);
      for (let i = 0; i < perDay; i++) {
        const nItems = 1 + Math.floor(rand() * 3);
        const items: { key: string; qty: number }[] = [];
        for (let k = 0; k < nItems; k++) {
          const c = pick(CATALOG);
          const rem = remaining.get(c.key)!;
          if (rem <= 0) continue;
          const share = Math.max(1, Math.round((c.dailyAvg / perDay) * (0.5 + rand())));
          const qty = Math.min(rem, share);
          remaining.set(c.key, rem - qty);
          items.push({ key: c.key, qty });
        }
        if (!items.length) continue;
        const credit = rand() < 0.18;
        const party = credit ? pick(CREDIT_PARTIES) : undefined;
        pendingSales.push({
          bs,
          customerName: party ? party.name : pick(CASH_CUSTOMERS),
          buyerPan: party?.pan,
          type: credit ? SaleType.CREDIT : SaleType.CASH,
          paymentMode: credit ? "credit" : rand() < 0.4 ? "eSewa / online" : "cash",
          duePct: 0, // filled below for a few
          items,
        });
      }
    }
    // leftovers → one bulk clinic sale mid-month
    const leftovers = CATALOG.filter((c) => (remaining.get(c.key) ?? 0) > 0).map((c) => ({ key: c.key, qty: remaining.get(c.key)! }));
    if (leftovers.length) {
      pendingSales.push({
        bs: { y: mo.y, m: mo.m, d: Math.min(20, days) },
        customerName: "Grande Clinic", buyerPan: CREDIT_PARTIES[1].pan,
        type: SaleType.CREDIT, paymentMode: "credit", duePct: 0,
        items: leftovers,
      });
    }
  }

  // Canonical last-six invoices (prototype): seq 4167–4172
  const canonical: PendingSale[] = [
    { bs: { y: 2083, m: 3, d: 25 }, customerName: "Ram Bhandari", type: SaleType.CASH, paymentMode: "cash", duePct: 0, items: [{ key: "cetzine", qty: 30 }, { key: "jeevanjal", qty: 5 }, { key: "calpol", qty: 20 }] },
    { bs: { y: 2083, m: 3, d: 25 }, customerName: "Sita Gurung", type: SaleType.CASH, paymentMode: "cash", duePct: 0, items: [{ key: "drise", qty: 4 }] },
    { bs: { y: 2083, m: 3, d: 26 }, customerName: "Grande Clinic", buyerPan: CREDIT_PARTIES[1].pan, type: SaleType.CREDIT, paymentMode: "credit", duePct: 1, dueDaysAgo: 6, items: [{ key: "drise", qty: 40 }, { key: "pantop", qty: 200 }, { key: "levera", qty: 40 }] },
    { bs: { y: 2083, m: 3, d: 26 }, customerName: "Hulas Traders", buyerPan: CREDIT_PARTIES[0].pan, type: SaleType.CREDIT, paymentMode: "credit", duePct: 1, dueDaysAgo: 9, items: [{ key: "zithrox", qty: 240 }, { key: "pantop", qty: 250 }, { key: "amoxil", qty: 128 }] },
    { bs: { y: 2083, m: 3, d: 27 }, customerName: "Bishnu Thapa", type: SaleType.CASH, paymentMode: "cash", duePct: 0, items: [{ key: "cetzine", qty: 10 }, { key: "jeevanjal", qty: 4 }, { key: "calpol", qty: 27 }] },
    { bs: { y: 2083, m: 3, d: 27 }, customerName: "Anjali Karki", customerAddr: "Baneshwor Height, Kathmandu", type: SaleType.CASH, paymentMode: "eSewa / online", duePct: 0, items: [{ key: "amlopin", qty: 30 }, { key: "glycomet", qty: 60 }] },
  ];
  // two extra overdue credit invoices so overdue spans 4 parties
  pendingSales.push(
    { bs: { y: 2083, m: 3, d: 12 }, customerName: "Om Sai Clinic", buyerPan: CREDIT_PARTIES[2].pan, type: SaleType.CREDIT, paymentMode: "credit", duePct: 1, dueDaysAgo: 20, items: [{ key: "levera", qty: 500 }, { key: "pantop", qty: 600 }] },
    { bs: { y: 2083, m: 3, d: 15 }, customerName: "Star Medical Hall", buyerPan: CREDIT_PARTIES[3].pan, type: SaleType.CREDIT, paymentMode: "credit", duePct: 1, dueDaysAgo: 16, items: [{ key: "amoxil", qty: 900 }, { key: "cetamol", qty: 800 }] },
  );
  pendingSales.push(...canonical);

  // chronological order, canonical six last
  const serial = (bs: BsDate) => bs.y * 10000 + bs.m * 100 + bs.d;
  pendingSales.sort((a, b) => serial(a.bs) - serial(b.bs));

  // Assign gap-free invoice numbers ending exactly at 4172.
  const LAST_SEQ = 4172;
  const firstSeq = LAST_SEQ - pendingSales.length + 1;

  const catByKey = new Map(CATALOG.map((c) => [c.key, c]));
  const batchIdByKey = new Map<string, string>(); // Sagarmatha batches, created below

  // Create Sagarmatha batches now (qtyOnHand = today's target).
  for (const c of CATALOG) {
    const b = await db.batch.create({
      data: {
        pharmacyId: sagarmatha.id, brandId: brandId.get(c.key)!, batchNo: c.batchNo,
        expiry: new Date(c.expiry), qtyOnHand: c.targetStock,
        costPaisa: c.costPaisa, salePricePaisa: c.ratePaisa,
      },
    });
    batchIdByKey.set(c.key, b.id);
  }

  console.log(`Creating ${pendingSales.length} invoices (${firstSeq}…${LAST_SEQ})…`);
  let seq = firstSeq;
  const saleIdBySeq = new Map<number, string>();
  const saleMetaBySeq = new Map<number, PendingSale>();
  for (const ps of pendingSales) {
    const subtotal = ps.items.reduce((s, it) => s + catByKey.get(it.key)!.ratePaisa * it.qty, 0);
    const vat = vat13(subtotal);
    const total = subtotal + vat;
    const dateAd = bsToAd(ps.bs);
    const due = ps.type === SaleType.CREDIT && ps.duePct > 0 ? total : 0;
    const sale = await db.sale.create({
      data: {
        pharmacyId: sagarmatha.id,
        fiscalYear: FY,
        seq,
        invoiceNo: `SM-${FY}-${String(seq).padStart(6, "0")}`,
        type: ps.type,
        customerName: ps.customerName,
        customerAddr: ps.customerAddr,
        buyerPan: ps.buyerPan,
        paymentMode: ps.paymentMode,
        mitiBs: formatMiti(ps.bs),
        dateAd,
        subtotalPaisa: subtotal,
        vatPaisa: vat,
        totalPaisa: total,
        duePaisa: due,
        dueDateAd: ps.dueDaysAgo ? new Date(TODAY_AD.getTime() - ps.dueDaysAgo * 86400000) : null,
        amountInWords: amountInWords(total),
        items: {
          create: ps.items.map((it) => {
            const c = catByKey.get(it.key)!;
            return {
              brandId: brandId.get(it.key)!,
              batchId: batchIdByKey.get(it.key)!,
              itemLabel: `${c.genericLabel} ${c.form}`,
              batchNo: c.batchNo,
              expiry: new Date(c.expiry),
              qty: it.qty,
              ratePaisa: c.ratePaisa,
              costPaisa: c.costPaisa,
            };
          }),
        },
      },
    });
    saleIdBySeq.set(seq, sale.id);
    saleMetaBySeq.set(seq, ps);
    for (const it of ps.items) bump(it.key, 0, it.qty);
    // aggregate ledger SALE rows per brand per day ("multiple")
    for (const it of ps.items) {
      const existing = moves.find((mv) => mv.txn === "SALE" && serial(mv.bs) === serial(ps.bs) && mv.key === it.key);
      if (existing) existing.qtyOut += it.qty;
      else moves.push({ bs: ps.bs, key: it.key, qtyIn: 0, qtyOut: it.qty, txn: LedgerTxn.SALE, refType: "Sale", refLabel: "multiple" });
    }
    seq++;
  }

  // ── Purchases: replenishment bills per month ─────────────────────
  console.log("Creating purchase bills…");
  let centralBillSeq = 4425; // SM-B/…
  let directBillSeq = 9860; // supplier bill numbers
  const purchaseBills: { bs: BsDate; fromBid: boolean; supplier: { name: string; pan: string }; items: { key: string; qty: number }[] }[] = [];
  for (const mo of MONTHS) {
    const isCurrent = mo.y === TODAY_BS.y && mo.m === TODAY_BS.m;
    const days = isCurrent ? TODAY_BS.d : daysInBsMonth(mo.y, mo.m);
    const nBills = isCurrent ? 47 : 10 + Math.floor(rand() * 3);
    const bidShare = isCurrent ? 31 / 47 : 0.55;
    // month replenishment per brand ≈ consumption
    const monthQty = new Map<string, number>();
    for (const c of CATALOG) monthQty.set(c.key, Math.round(c.dailyAvg * days * mo.factor));
    const perBill = Math.ceil(CATALOG.length / 4);
    for (let i = 0; i < nBills; i++) {
      const fromBid = rand() < bidShare;
      const items: { key: string; qty: number }[] = [];
      for (let k = 0; k < perBill; k++) {
        const c = pick(CATALOG);
        const rem = monthQty.get(c.key)!;
        if (rem <= 0) continue;
        const qty = Math.min(rem, Math.max(c.packSize, Math.round(rem / (nBills / 6)) ));
        monthQty.set(c.key, rem - qty);
        items.push({ key: c.key, qty });
      }
      if (!items.length) continue;
      purchaseBills.push({
        bs: { y: mo.y, m: mo.m, d: 1 + Math.floor(rand() * days) },
        fromBid,
        supplier: fromBid ? CENTRAL : pick(DIRECT_SUPPLIERS),
        items,
      });
    }
    // leftovers into one bulk bill
    const rest = CATALOG.filter((c) => (monthQty.get(c.key) ?? 0) > 0).map((c) => ({ key: c.key, qty: monthQty.get(c.key)! }));
    if (rest.length) {
      purchaseBills.push({ bs: { y: mo.y, m: mo.m, d: Math.min(8, days) }, fromBid: true, supplier: CENTRAL, items: rest });
    }
  }
  purchaseBills.sort((a, b) => serial(a.bs) - serial(b.bs));

  let purchase4471Id: string | null = null;
  for (const pb of purchaseBills) {
    const taxable = pb.items.reduce((s, it) => s + catByKey.get(it.key)!.costPaisa * it.qty, 0);
    const vat = vat13(taxable);
    const billNo = pb.fromBid ? `SM-B/${centralBillSeq++}` : `${pb.supplier.name.split(" ")[0].slice(0, 3).toUpperCase()}-${directBillSeq++}`;
    const p = await db.purchase.create({
      data: {
        pharmacyId: sagarmatha.id,
        billNo,
        supplierName: pb.supplier.name,
        supplierPan: pb.supplier.pan,
        fromBid: pb.fromBid,
        mitiBs: formatMiti(pb.bs),
        dateAd: bsToAd(pb.bs),
        taxablePaisa: taxable,
        vatPaisa: vat,
        totalPaisa: taxable + vat,
        items: {
          create: pb.items.map((it) => {
            const c = catByKey.get(it.key)!;
            return { brandId: brandId.get(it.key)!, batchNo: c.batchNo, expiry: new Date(c.expiry), qty: it.qty, costPaisa: c.costPaisa };
          }),
        },
      },
    });
    if (billNo === "SM-B/4471") purchase4471Id = p.id;
    for (const it of pb.items) {
      bump(it.key, it.qty, 0);
      moves.push({ bs: pb.bs, key: it.key, qtyIn: it.qty, qtyOut: 0, txn: LedgerTxn.PURCHASE, refType: "Purchase", refLabel: pb.fromBid ? billNo : billNo });
    }
  }

  // ── Sales returns + credit notes (RTN-29/30/31, CN-17/18/19) ─────
  console.log("Creating returns and credit notes…");
  const mkReturn = async (
    rtnSeq: number, cnSeq: number, bs: BsDate, saleSeq: number,
    reason: string, items: { key: string; qty: number }[],
  ) => {
    const saleId = saleIdBySeq.get(saleSeq);
    if (!saleId) throw new Error(`no seeded sale with seq ${saleSeq}`);
    const sale = await db.sale.findUniqueOrThrow({ where: { id: saleId } });
    const taxable = items.reduce((s, it) => s + catByKey.get(it.key)!.ratePaisa * it.qty, 0);
    const vat = vat13(taxable);
    const ret = await db.saleReturn.create({
      data: {
        pharmacyId: sagarmatha.id, fiscalYear: FY, seq: rtnSeq,
        returnNo: `RTN-${String(rtnSeq).padStart(6, "0")}`,
        saleId, reason, mitiBs: formatMiti(bs), dateAd: bsToAd(bs),
        amountPaisa: taxable + vat,
        items: {
          create: items.map((it) => ({
            brandId: brandId.get(it.key)!, batchId: batchIdByKey.get(it.key)!,
            qty: it.qty, ratePaisa: catByKey.get(it.key)!.ratePaisa,
          })),
        },
      },
    });
    await db.creditNote.create({
      data: {
        pharmacyId: sagarmatha.id, fiscalYear: FY, seq: cnSeq,
        cnNo: `CN-${FY}-${String(cnSeq).padStart(6, "0")}`,
        saleId, saleReturnId: ret.id, reason,
        issuedToName: sale.customerName, issuedToPan: sale.buyerPan,
        mitiBs: formatMiti(bs), dateAd: bsToAd(bs),
        taxablePaisa: taxable, vatPaisa: vat, totalPaisa: taxable + vat,
        items: {
          create: items.map((it) => {
            const c = catByKey.get(it.key)!;
            return { particulars: `${c.genericLabel} ${c.form}`, qty: it.qty, ratePaisa: c.ratePaisa, amountPaisa: c.ratePaisa * it.qty };
          }),
        },
      },
    });
    for (const it of items) {
      bump(it.key, it.qty, 0);
      moves.push({ bs, key: it.key, qtyIn: it.qty, qtyOut: 0, txn: LedgerTxn.SALE_RETURN, refType: "SaleReturn", refLabel: ret.returnNo });
    }
  };

  // pick two mid-month invoices for the older returns
  const seqKabita = [...saleMetaBySeq.entries()].find(([s, ps]) => ps.type === SaleType.CASH && s < 4150 && s > 4050 && ps.items.some((i) => i.key === "cetzine"))?.[0]
    ?? firstSeq + 40;
  const seqGrande = [...saleMetaBySeq.entries()].find(([s, ps]) => ps.customerName === "Grande Clinic" && s < 4100)?.[0] ?? firstSeq + 20;
  await mkReturn(29, 17, { y: 2083, m: 3, d: 19 }, seqGrande, "Damaged", [{ key: "levera", qty: 84 }]);
  await mkReturn(30, 18, { y: 2083, m: 3, d: 22 }, seqKabita, "Wrong item", [{ key: "cetzine", qty: 60 }]);
  await mkReturn(31, 19, { y: 2083, m: 3, d: 27 }, 4170, "Short-expiry batch returned", [{ key: "zithrox", qty: 40 }]);

  // ── Inventory ledger with running balances ───────────────────────
  console.log("Writing inventory ledger…");
  moves.sort((a, b) => serial(a.bs) - serial(b.bs));
  const openingBs: BsDate = { y: 2082, m: 10, d: 1 };
  for (const c of CATALOG) {
    const t = totals.get(c.key) ?? { in: 0, out: 0 };
    const opening = c.targetStock + t.out - t.in;
    if (opening < 0) throw new Error(`negative opening for ${c.key}: ${opening}`);
    let bal = opening;
    const rows: Prisma.InventoryLedgerCreateManyInput[] = [
      {
        pharmacyId: sagarmatha.id, brandId: brandId.get(c.key)!, batchId: batchIdByKey.get(c.key),
        txn: LedgerTxn.OPENING, refType: "Opening", refId: "-", refLabel: "—",
        qtyIn: 0, qtyOut: 0, balance: bal, mitiBs: formatMiti(openingBs), dateAd: bsToAd(openingBs),
      },
    ];
    for (const mv of moves) {
      if (mv.key !== c.key) continue;
      bal += mv.qtyIn - mv.qtyOut;
      rows.push({
        pharmacyId: sagarmatha.id, brandId: brandId.get(c.key)!, batchId: batchIdByKey.get(c.key),
        txn: mv.txn, refType: mv.refType, refId: "-", refLabel: mv.refLabel,
        qtyIn: mv.qtyIn, qtyOut: mv.qtyOut, balance: bal, mitiBs: formatMiti(mv.bs), dateAd: bsToAd(mv.bs),
      });
    }
    if (bal !== c.targetStock) throw new Error(`ledger drift for ${c.key}: ${bal} != ${c.targetStock}`);
    await db.inventoryLedger.createMany({ data: rows });
  }

  // ── Blind bidding: R-88 (Sagarmatha), R-91, R-93 + Gold offer ────
  console.log("Creating restock requests, bids, offers…");
  const hours = (h: number, m = 0) => new Date(TODAY_AD.getTime() + (h * 60 + m) * 60000);
  const r88 = await db.restockRequest.create({
    data: {
      reqNo: "R-88", pharmacyId: sagarmatha.id, tier: Tier.GOLD, closesAt: hours(4, 20),
      items: {
        create: [
          { productId: productByGeneric.get("Metformin 500mg")!, qty: 1000 },
          { productId: productByGeneric.get("Amlodipine 5mg")!, qty: 500 },
          { productId: productByGeneric.get("Paracetamol 500mg")!, qty: 2000 },
          { productId: productByGeneric.get("ORS sachet")!, qty: 1000 },
          { productId: productByGeneric.get("Azithromycin 500mg")!, qty: 400 },
          { productId: productByGeneric.get("Cetirizine 10mg")!, qty: 500 },
        ],
      },
    },
  });
  await db.bid.createMany({
    data: [
      { requestId: r88.id, supplierId: everest.id, bidderLabel: "A", totalPaisa: 4015000, creditTermsDays: 30, deliveryTime: "Next day · before 11am", financing: "0% BNPL · SajiloMed-backed", expiryMonths: 20 },
      { requestId: r88.id, supplierId: kantipur.id, bidderLabel: "B", totalPaisa: 4120000, deliveryTime: "Tomorrow", expiryMonths: 18 },
      { requestId: r88.id, supplierId: himalaya.id, bidderLabel: "C", totalPaisa: 4285000, deliveryTime: "2 days", expiryMonths: 15 },
    ],
  });
  await db.restockRequest.create({
    data: {
      reqNo: "R-91", pharmacyId: medico.id, tier: Tier.PREMIUM, closesAt: hours(12, 5),
      items: { create: [{ productId: productByGeneric.get("Paracetamol 500mg")!, brandId: brandId.get("calpol")!, brandRequired: true, qty: 5000 }] },
    },
  });
  await db.restockRequest.create({
    data: {
      reqNo: "R-93", pharmacyId: healthmart.id, tier: Tier.GENERAL, closesAt: hours(19, 40),
      items: { create: [{ productId: productByGeneric.get("Azithromycin 500mg")!, qty: 900 }] },
    },
  });
  await db.offer.create({
    data: {
      supplierId: alpine.id, pharmacyId: sagarmatha.id, brandId: brandId.get("drise")!,
      bidderLabel: "D", qty: 1000, unitPricePaisa: 7800,
      vsLastCostNote: "18% below your last cost",
      creditTermsDays: 45, deliveryTime: "2 days", financing: "3-installment · 0% interest", expiryMonths: 24,
    },
  });

  // One fully-cleared historical trade (R-87 → SM-B/4471 in the register)
  const r87 = await db.restockRequest.create({
    data: {
      reqNo: "R-87", pharmacyId: sagarmatha.id, tier: Tier.GOLD, status: "AWARDED",
      closesAt: bsToAd({ y: 2083, m: 3, d: 8 }),
      items: { create: [{ productId: productByGeneric.get("Amlodipine 5mg")!, qty: 500 }] },
    },
  });
  const wonBid = await db.bid.create({
    data: {
      requestId: r87.id, supplierId: everest.id, bidderLabel: "A", totalPaisa: 3646000,
      creditTermsDays: 30, deliveryTime: "Next day", financing: "0% BNPL · SajiloMed-backed", expiryMonths: 21, status: "ACCEPTED",
    },
  });
  const feePaisa = Math.round(3646000 * 0.025);
  const trade = await db.centralTrade.create({
    data: {
      bidId: wonBid.id,
      supplierId: everest.id,
      supplierDocNo: `SC-P-${FY}-009101`,
      leg1TaxablePaisa: 3646000 - feePaisa,
      leg1VatPaisa: vat13(3646000 - feePaisa),
      pharmacyId: sagarmatha.id,
      centralInvoiceNo: "SM-B/4471",
      leg2TaxablePaisa: 3646000,
      leg2VatPaisa: vat13(3646000),
      platformFeePaisa: feePaisa,
      vatStrategy: "FULL_MOR",
    },
  });
  if (purchase4471Id) {
    await db.purchase.update({ where: { id: purchase4471Id }, data: { centralTradeId: trade.id } });
  }

  // ── Counters pick up exactly after seeded history ────────────────
  await db.docCounter.createMany({
    data: [
      { scopeId: sagarmatha.id, kind: DocKind.INVOICE, fiscalYear: FY, next: LAST_SEQ + 1 },
      { scopeId: sagarmatha.id, kind: DocKind.CREDIT_NOTE, fiscalYear: FY, next: 20 },
      { scopeId: sagarmatha.id, kind: DocKind.SALE_RETURN, fiscalYear: FY, next: 32 },
      { scopeId: "CENTRAL", kind: DocKind.CENTRAL_INVOICE, fiscalYear: FY, next: centralBillSeq },
      { scopeId: "CENTRAL", kind: DocKind.CENTRAL_PURCHASE, fiscalYear: FY, next: 9102 },
    ],
  });

  // ── Customer-side ────────────────────────────────────────────────
  await db.carePlan.create({
    data: {
      userId: customer.id, phone: "9841000000",
      nextRefillAd: new Date(TODAY_AD.getTime() + 12 * 86400000),
      items: {
        create: [
          { brandId: brandId.get("amlopin")!, qtyPerMonth: 30 },
          { brandId: brandId.get("glycomet")!, qtyPerMonth: 60 },
        ],
      },
    },
  });
  await db.rareMedRequest.create({
    data: { medicine: "Levetiracetam 500mg", phone: "9803214455", status: "searching" },
  });

  const nSales = await db.sale.count();
  const nPurch = await db.purchase.count();
  const nLedger = await db.inventoryLedger.count();
  console.log(`Done. ${nSales} invoices, ${nPurch} purchase bills, ${nLedger} ledger rows.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
