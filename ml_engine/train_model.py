import json
import os
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, confusion_matrix

# 1. Synthetic Training Dataset (1 = Fake/Scam Loan Message, 0 = Genuine/Safe Notification)
DATASET = [
    # --- SCAM / FAKE LOAN MESSAGES (Label = 1) ---
    ("Congratulations! Your instant loan of Rs 50,000 is approved without CIBIL check. Download app: http://fastcash-demo.xyz/loan.apk", 1),
    ("Bina kagaz, bina CIBIL 2 minute mein 1 lakh loan payein! Abhi click karein bit.ly/demo-loan-99", 1),
    ("URGENT: Your PM Mudra Loan of Rs 2,00,000 is sanctioned. Pay Rs 499 processing fee via UPI to release funds immediately.", 1),
    ("Instant cash loan upto 80000 in 5 mins. Zero interest for first month! Install APK now: http://rupee-now-demo.top/app.apk", 1),
    ("Aapka Rs 75,000 ka personal loan approve ho gaya hai. Processing charge Rs 999 pehle bhejein aur turant paise payein.", 1),
    ("Last chance! Pre-approved loan offer expires in 10 minutes. Verify Aadhaar and PAN on http://sbi-kyc-demo.xyz", 1),
    ("No documents required! Guaranteed loan approval even with low credit score. WhatsApp your OTP and Aadhaar to 98XXXXXX01.", 1),
    ("Dear customer your HDFC loan limit Rs 1.5L is ready. Click http://hdfc1oan-verify.click to claim before account block.", 1),
    ("Turant loan chahiye? Bina kisi janch ke 50,000 seedhe bank khate mein. Fee Rs 350 UPI karein abhi.", 1),
    ("RBI approved instant loan app! Download apk file and get Rs 30,000 in 3 minutes: http://192.168.1.50/cash.apk", 1),
    ("Special Diwali Offer: 0% interest loan upto 5 Lakh! No bank visit. Pay GST charge Rs 699 to activate link.", 1),
    ("Your KYC is pending for Mudra loan disbursement. Update immediately at tinyurl.com/demo-kyc-update or offer cancelled.", 1),
    ("Get quick salary advance Rs 25,000 without income proof. Click http://easyrupee-demo.buzz/install.apk", 1),
    ("Badhai ho! Aapka naam lucky loan list mein aaya hai. Rs 1000 registration fee bhejein aur 2 lakh payein.", 1),
    ("Alert: Your bank loan subsidy Rs 45000 waiting. Share debit card expiry and OTP to receive instant credit.", 1),
    ("Guaranteed instant cash! Zero paperwork, 100% approval. Tap http://loan-india-fast.tk/apply now.", 1),
    ("Bina CIBIL score check kiye loan milega aaj hi. Link kholein aur APK download karein: http://cashwala-demo.info/dl.apk", 1),
    ("Final Warning: Complete video KYC on unofficial link http://icici-help-demo.xyz else your loan file penalty Rs 2000.", 1),
    ("Aadhaar card par 50,000 ka loan turant lein, sirf 2% byaj. Pehle Rs 299 verification charge jama karein.", 1),
    ("Quick loan disbursal in 60 seconds! No salary slip needed. Download here: rb.gy/demo-fast-apk", 1),
    ("Aapki loan application select ho gayi hai, bina guarantor ke 3 lakh milega. Call/WhatsApp agent now for UPI fee.", 1),
    ("Get Rs 1,00,000 cash today! No verification, instant transfer. Click http://rbi-grant-demo.xyz/claim", 1),
    ("Offer ends tonight! Claim zero-fee personal loan by installing our VIP APK from http://vipcash-demo.top/vip.apk", 1),
    ("Sirf PAN card bhejein WhatsApp par aur 2 minute mein loan approve karwayein, bina CIBIL check.", 1),
    ("Pay refundable security deposit Rs 599 via UPI to unlock your sanctioned Rs 90,000 emergency loan.", 1),

    # --- GENUINE / SAFE MESSAGES (Label = 0) ---
    ("Dear Customer, your HDFC Bank Personal Loan EMI of Rs 8,450 for Account XX4321 is due on 05-Jan-2027. Please maintain sufficient balance.", 0),
    ("SBI Alert: Your home loan application #LN882910 has been received. Track status only via official YONO SBI app or sbi.co.in.", 0),
    ("Reminder: Never share your OTP, PIN, CVV or UPI password with anyone. Banks never ask for upfront fees to disburse loans.", 0),
    ("Your ICICI Bank loan account XX9012 statement for December is ready. View it securely inside the iMobile Pay app.", 0),
    ("Thank you for applying for a personal loan with Axis Bank. Our representative will contact you through our verified toll-free number.", 0),
    ("Dear Borrower, your EMI payment of Rs 12,300 was successfully received on 15-Dec-2026. Reference No: TXN998271.", 0),
    ("Bajaj Finserv Update: Check your pre-approved EMI limit safely by logging into the official Bajaj Finserv app.", 0),
    ("RBI Sachet Advisory: Verify whether a digital lending app is RBI-registered before sharing personal documents.", 0),
    ("Kotak Mahindra Bank: Your loan repayment schedule has been sent to your registered email ID ending with @example.com.", 0),
    ("Aapke SBI Loan khate XX1122 ki Rs 5,200 ki EMI safaltapoorvak jama ho gayi hai. Dhanyavaad.", 0),
    ("Priya grahak, apne loan ki sthiti janne ke liye kripya nazdeeki bank branch ya official bank app ka upyog karein.", 0),
    ("Your education loan disbursement for Semester 4 has been credited directly to your university account as per sanction terms.", 0),
    ("Important Security Tip: Do not install APK files sent over WhatsApp or SMS for instant loans.", 0),
    ("Your credit score update for December is available on your official banking portal. No action is required.", 0),
    ("Bank of Baroda: Your gold loan renewal due date is 20-Jan-2027. Please visit your home branch with original receipt.", 0),
    ("Your auto-debit mandate for Rs 6,500 loan installment is active. Ensure funds are available one day prior.", 0),
    ("Thank you for your interest in Canara Bank Mudra Scheme. Visit our nearest branch with KYC documents for eligibility check.", 0),
    ("Alert: Your monthly loan interest certificate for FY 2025-26 is ready for download inside netbanking.", 0),
    ("IndusInd Bank: We have updated our personal loan interest rate policy. Read full terms on indusind.com.", 0),
    ("Aapki loan request cancel ho gayi hai kyunki documents branch mein submit nahi hue. Adhik jankari ke liye branch jayein.", 0),
    ("Your Rs 15,000 EMI bounce charges have been waived as per your branch request. Check passbook for confirmation.", 0),
    ("Official Notice: Legitimate NBFCs disclose Key Fact Statement (KFS) and APR clearly before loan agreement.", 0),
    ("PNB Update: Your Kisan Credit Card renewal is due next month. Contact your local PNB branch officer.", 0),
    ("Your loan closure NOC for Account XX7781 has been dispatched to your registered postal address.", 0),
    ("Kripya dhyan dein: Koi bhi asli bank loan dene se pehle UPI se processing fee nahi maangta.", 0),
]

texts = [item[0] for item in DATASET]
labels = [item[1] for item in DATASET]

# 2. Split Dataset for Real Evaluation Metrics
X_train, X_test, y_train, y_test = train_test_split(
    texts, labels, test_size=0.25, random_state=42, stratify=labels
)

# 3. Train TF-IDF + Logistic Regression
vectorizer = TfidfVectorizer(
    lowercase=True,
    ngram_range=(1, 2),
    token_pattern=r"(?u)\b\w+\b",
    norm="l2",
    use_idf=True,
    smooth_idf=True,
    sublinear_tf=False,
)

X_train_vec = vectorizer.fit_transform(X_train)
X_test_vec = vectorizer.transform(X_test)

clf = LogisticRegression(C=2.0, max_iter=1000, random_state=42)
clf.fit(X_train_vec, y_train)

# 4. Evaluate Model Performance (Save these numbers for your PPT!)
y_pred = clf.predict(X_test_vec)
acc = round(float(accuracy_score(y_test, y_pred)) * 100, 2)
prec = round(float(precision_score(y_test, y_pred)) * 100, 2)
rec = round(float(recall_score(y_test, y_pred)) * 100, 2)
cm = confusion_matrix(y_test, y_pred).tolist()

print("\n=== MODEL EVALUATION METRICS (For PPT Slide 4) ===")
print(f"Accuracy : {acc}%")
print(f"Precision: {prec}%")
print(f"Recall   : {rec}%")
print(f"Confusion Matrix: {cm}")

# 5. Retrain on Full Synthetic Dataset for Final On-Device Export
X_full_vec = vectorizer.fit_transform(texts)
clf_full = LogisticRegression(C=2.0, max_iter=1000, random_state=42)
clf_full.fit(X_full_vec, labels)

vocab = vectorizer.vocabulary_
idfs = vectorizer.idf_
coefs = clf_full.coef_[0]
intercept = float(clf_full.intercept_[0])

features_export = {}
for term, idx in vocab.items():
    features_export[term] = {
        "idf": round(float(idfs[idx]), 6),
        "weight": round(float(coefs[idx]), 6),
    }

# Top 10 Scam Indicators for Verification
sorted_terms = sorted(features_export.items(), key=lambda x: x[1]["weight"], reverse=True)
print("\n=== TOP SCAM INDICATORS LEARNED BY AI ===")
for term, vals in sorted_terms[:10]:
    print(f"  + '{term}' -> weight: {vals['weight']}")

# 6. Export to Frontend JSON (Zero Cloud Dependency!)
output_path = os.path.join("..", "frontend", "src", "data", "model_weights.json")
os.makedirs(os.path.dirname(output_path), exist_ok=True)

export_payload = {
    "model_type": "TF-IDF (1,2-gram) + Logistic Regression (On-Device)",
    "metrics": {
        "accuracy": acc,
        "precision": prec,
        "recall": rec,
        "confusion_matrix": cm,
        "dataset_size": len(DATASET),
    },
    "intercept": round(intercept, 6),
    "features": features_export,
}

with open(output_path, "w", encoding="utf-8") as f:
    json.dump(export_payload, f, ensure_ascii=False, indent=2)

print(f"\nSUCCESS! Exported on-device AI model to: {output_path}")