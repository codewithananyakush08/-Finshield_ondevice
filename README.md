# FinShield Local (FIN07) — On-Device Fake-Loan Message, Link & PDF Inspector

**Hackathon:** Hackday 2.0 | **Domain:** FinTech for Social Good | **Challenge ID:** `FIN07`

FinShield Local is an **Offline-First Progressive Web App (PWA)** that helps first-time smartphone users detect fake loan SMS/WhatsApp offers, malicious `.apk` traps, spoofed bank URLs, and harmful PDFs—**100% locally inside the browser with 0 bytes uploaded to any cloud server**.

---

## Key Features
- **100% On-Device Hybrid Detection:** Runs a Python-trained `TF-IDF + Logistic Regression` classifier exported to JSON alongside deterministic regex & static URL forensics.
- **20 Indian Languages + Voice Readout:** Explains verdicts, warning signs, and safe next steps in 20 regional languages (English default) with browser Web Speech audio.
- **Zero-Click Static URL Forensics:** Uses **Levenshtein Edit Distance** (typosquatting detection like `hdfc1oan`), **Shannon Entropy**, `.apk` trap checks, and shortener detection—without ever opening or fetching links.
- **PDF & Binary File Forensics:** Inspects Magic Bytes (`%PDF-`, `PK`, `MZ`), double extensions (`.pdf.apk`), and dangerous PDF tags (`/JavaScript`, `/OpenAction`, `/Launch`, embedded `/URI`).
- **Offline Screenshot OCR:** Extracts and inspects text from WhatsApp/SMS loan screenshots locally via `Tesseract.js` (WASM).
- **Golden-Hour 1930 Incident Helper & Family Alerts:** Generates copy-ready `1930` / `cybercrime.gov.in` summaries, downloadable PNG alert cards, and an offline directory of verified banks & RBI Sachet.
- **Local Privacy Persistence:** Stores scan history and community ratings strictly inside browser `IndexedDB` (via `Dexie.js`).

---

## Tech Stack
- **Frontend & PWA:** React (Vite), Tailwind CSS, Lucide Icons, Service Worker (`sw.js`)
- **AI / ML Training:** Python, Scikit-learn (`TfidfVectorizer` + `LogisticRegression`), NumPy
- **On-Device Storage & OCR:** Dexie.js (`IndexedDB`), Tesseract.js (WASM), Web Speech API

---

## Project Structure
```text
finshield-ondevice/
├── ml_engine/
│   └── train_model.py          # Trains TF-IDF + Logistic Regression & exports weights
├── frontend/
│   ├── public/                 # manifest.json, sw.js, shield-icon.svg
│   └── src/
│       ├── components/         # HeroIllustration.jsx, TrustAndFeedback.jsx
│       ├── data/               # model_weights.json, translations.js, banks.js, samples.js
│       ├── db/                 # localDb.js (IndexedDB via Dexie)
│       ├── engine/             # analyzer.js (ML + URL + PDF), ocrEngine.js
│       └── utils/              # alertCard.js (WhatsApp/PNG/1930 summary)
└── .gitignore

## Install as Mobile / Desktop App (Offline PWA)
FinShield works as an installable Offline-First Progressive Web App on **https://finshield-ondevice.vercel.app**:

- **Android (Chrome):** Open the live URL $\rightarrow$ tap **⋮ (Menu)** $\rightarrow$ **Install app / Add to Home screen**.
- **iPhone (Safari):** Open the live URL $\rightarrow$ tap **Share (`↑`)** $\rightarrow$ **Add to Home Screen**.
- **Laptop (Chrome / Edge):** Click the **Install** icon on the right side of the address bar (or use the **Install App** button in the header).
- **Offline Use:** After the first load, the Service Worker caches the app, AI weights, and 20 languages so scanning continues even with mobile data/Wi-Fi turned off.
