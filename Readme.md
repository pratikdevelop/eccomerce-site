# Full-Stack E-Commerce Platform

A modern full-stack e-commerce web application built with **TypeScript**, **React (Vite)**, a custom **Node/Bun TypeScript server**, and **Firebase/Firestore**, featuring role-based access control and unit-tested database security rules.

🔗 **Live Demo:** [eccomerce-site.vercel.app](https://vercel.app)

---

## ✨ Key Features

- **Storefront & Product Discovery:** Responsive product catalog with browsing, filtering, and detailed product views.
- **Cart & Checkout Flow:** Real-time shopping cart state management and end-to-end order placement.
- **Authentication & User Accounts:** Secure user sign-up, login, and order history tracking via Firebase Authentication.
- **Database Security & Testing:** Custom Firestore security rules (`firestore.rules`) backed by automated rule unit tests (`firestore.rules.test.ts`) and documented in `security_spec.md`.
- **Custom Backend Server:** Dedicated TypeScript server (`server.ts`) for handling API logic and backend integrations.

---

## 🛠️ Tech Stack

- **Frontend:** React, TypeScript, Vite, CSS / Tailwind CSS *(update if using a specific UI library)*
- **Backend:** TypeScript, Node.js / Bun (`server.ts`)
- **Database & Auth:** Firebase Authentication, Cloud Firestore
- **Testing & Linting:** Firestore Rules Unit Testing (`firestore.rules.test.ts`), ESLint
- **Deployment:** Vercel

---

## 📂 Project Structure

```text
├── public/                     # Static assets
├── src/                        # Frontend React + TypeScript source code
├── server.ts                   # Custom TypeScript backend server
├── firestore.rules             # Production Firestore security rules
├── firestore.rules.test.ts     # Automated unit tests for security rules
├── security_spec.md            # Security architecture & access control spec
├── firebase-blueprint.json     # Firebase schema & resource configuration
├── vite.config.ts              # Vite build configuration
└── package.json                # Dependencies and scripts
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v18+) or **Bun**
- A **Firebase** project (with Firestore and Authentication enabled)

### 1. Clone the repository
```bash
git clone https://github.com
cd eccomerce-site
```

### 2. Install dependencies
```bash
bun install
# or
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and fill in your Firebase and server credentials:
```bash
cp .env.example .env
```

### 4. Run locally
```bash
bun run dev
# or
npm run dev
```

### 5. Run Firestore security rule tests
```bash
bun test
# or
npm test
```

---

## 🔒 Security Architecture

Unlike typical frontend-only demos, this project enforces data integrity at the database layer:
- **Access Control:** Users can only read/write their own cart and order documents.
- **Rule Verification:** All read/write permissions are validated using `firestore.rules.test.ts` (see [`security_spec.md`](./security_spec.md) for full details).

---

## 📌 Future Improvements
- [ ] Admin dashboard for inventory and order status management
- [ ] Online payment gateway integration ([Stripe / Razorpay])
- [ ] Product reviews, ratings, and search autocomplete

---

## 👤 Author

**Pratik Raut**
- GitHub: [@pratikdevelop](https://github.com)
