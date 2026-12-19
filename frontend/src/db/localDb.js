import Dexie from "dexie";

export const db = new Dexie("FinShieldOnDeviceDB");

db.version(2).stores({
  scans: "++id, timestamp, verdict, riskScore, language",
  ruleCache: "key, updatedAt",
  reviews: "++id, timestamp, rating",
});

const SAMPLE_REVIEWS = [
  { id: -1, name: "Ramesh K. (Jaipur)", rating: 5, comment: "Hindi voice explanation se turant samajh aa gaya ki APK link fake tha.", tag: "Sample" },
  { id: -2, name: "Ananya S. (Pune)", rating: 5, comment: "Checked a suspicious Mudra loan PDF locally without uploading anywhere.", tag: "Sample" },
  { id: -3, name: "Vikram T. (Patna)", rating: 4, comment: "1930 report summary aur verified bank list bahut kaam aayi.", tag: "Sample" },
  { id: -4, name: "Meena D. (Chennai)", rating: 5, comment: "Tamil support and offline mode worked smoothly on my phone.", tag: "Sample" },
];

export async function saveLocalScan(scanRecord) {
  await db.scans.add({
    timestamp: new Date().toISOString(),
    preview: scanRecord.preview.slice(0, 120),
    riskScore: scanRecord.riskScore,
    verdict: scanRecord.verdict,
    flagsCount: scanRecord.flags.length,
    language: scanRecord.language,
  });
  const total = await db.scans.count();
  if (total > 15) {
    const oldest = await db.scans.orderBy("id").limit(total - 15).toArray();
    await db.scans.bulkDelete(oldest.map((item) => item.id));
  }
}

export async function getLocalHistory() {
  return db.scans.orderBy("id").reverse().limit(8).toArray();
}

export async function clearLocalHistory() {
  return db.scans.clear();
}

export async function saveUserReview({ name, rating, comment }) {
  await db.reviews.add({
    name: name.trim() || "Verified Local User",
    rating,
    comment: comment.trim(),
    tag: "Live User",
    timestamp: new Date().toISOString(),
  });
}

export async function getLatestFiveReviews() {
  const local = await db.reviews.orderBy("id").reverse().limit(5).toArray();
  return [...local, ...SAMPLE_REVIEWS].slice(0, 5);
}