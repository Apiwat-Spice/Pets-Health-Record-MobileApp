# 🐾 Pet Health Record — Mobile App

A React Native (Expo) mobile application and Express API that lets pet owners track medical records, book vet appointments, and share privacy-controlled pet profiles via QR codes.

> **Part of the Pet Health Record Ecosystem**
> This repository is one of three connected applications sharing a unified **Supabase** database to serve pet owners, veterinary clinics, and public QR viewers:
>
> | Repository | Role | Users |
> | :--- | :--- | :--- |
> | [**Pets-Health-Record-MobileApp**](https://github.com/Apiwat-Spice/Pets-Health-Record-MobileApp) *(this repo)* | Mobile App + REST API | Pet Owners |
> | [**Pet-Health-Record-ClinicWebSite**](https://github.com/Apiwat-Spice/Pet-Health-Record-ClinicWebSite) | Clinic Management Web Portal | Vets & Clinic Staff |
> | [**Pet-Health-Record-QrGuestWebsite**](https://github.com/Apiwat-Spice/Pet-Health-Record-QrGuestWebsite) | Public QR Profile & PDF/Excel Export | Anyone scanning a pet's QR code |

---

## ✨ Features / Why Use It

Unlike standalone pet trackers that rely solely on manual owner entries, this app syncs directly with the clinic management portal so verified visit records, diagnoses, and appointment updates appear automatically on the owner's phone.

- **Unified Pet Health Dashboard**: View all registered pets, health charts (`PetCharts`), and complete clinic visit history in one place.
- **Privacy-Controlled QR Sharing**: Generate a unique QR code per pet linked to the [QR Guest Website](https://pet-health-record-qr-guest-website.vercel.app), toggle exactly which fields are publicly visible (`ShowQr`), and reset the QR code anytime.
- **Built-in QR Scanner**: Scan pet QR codes directly in-app using the device camera (`expo-camera` + `jsqr`).
- **Clinic Directory & Appointment Booking**: Browse clinics, check available date slots, book appointments, cancel, or confirm clinic-proposed reschedules.
- **Secure Email OTP Authentication**: Email verification, 6-digit OTP via Gmail/Nodemailer, bcrypt password hashing, JWT auth, and Expo SecureStore.
- **Cloud Pet Photos**: Upload pet profile images (up to 5 MB) handled via Multer and stored on Cloudinary.

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+ and **npm**
- **Expo Go** app on Android/iOS (or Android Emulator / iOS Simulator)
- A **Supabase** project with the shared Pet Health Record schema (`users`, `pet_owners`, `pets`, `clinics`, `appointments`, `visit_records`, `ShowQr`)
- **Cloudinary** account (for pet image uploads) and a **Gmail App Password** (for OTP emails)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/Apiwat-Spice/Pets-Health-Record-MobileApp.git
   cd Pets-Health-Record-MobileApp
   ```

2. **Install mobile app dependencies**
   ```bash
   npm install
   ```

3. **Install backend API dependencies**
   ```bash
   cd server
   npm install
   ```

4. **Configure environment variables**
   Create `server/.env` using the variables in the [Configuration](#-configuration) section below.

5. **Point the mobile app to your local backend**
   Check `src/config.js` and update `API_URL` if testing on a physical device (replace `10.0.2.2` with your machine's LAN IP):
   ```js
   export const API_URL = 'http://10.0.2.2:3000/api';
   export const GUEST_WEB_URL = 'https://pet-health-record-qr-guest-website.vercel.app';
   ```

6. **Run the backend server** (from `server/`)
   ```bash
   npm run dev
   # Server starts on http://localhost:3000
   ```

7. **Run the Expo mobile app** (in a second terminal from the project root)
   ```bash
   npm start
   # Or target a platform directly:
   npm run android
   npm run ios
   ```

---

## 💡 Usage

### Example 1: Updating QR Privacy Settings via the Mobile API

When a pet owner toggles visible fields on the **Pet QR** tab, the app calls `PUT /api/pets/showqr/:petId`, which immediately controls what visitors see on [Pet-Health-Record-QrGuestWebsite](https://github.com/Apiwat-Spice/Pet-Health-Record-QrGuestWebsite).

**Input (Request):**
```bash
curl -X PUT http://localhost:3000/api/pets/showqr/4 \
  -H "Content-Type: application/json" \
  -d '{
    "Pet_name": true,
    "Animal_type": true,
    "species": true,
    "weight": true,
    "Pet_owner_name": true,
    "email": false,
    "phone": false
  }'
```

**Output (Response `200 OK`):**
```json
{
  "message": "อัปเดตการตั้งค่า QR สำเร็จ",
  "data": {
    "pet_id": 4,
    "Pet_name": true,
    "Animal_type": true,
    "species": true,
    "weight": true,
    "Pet_owner_name": true,
    "email": false,
    "phone": false
  }
}
```

### Example 2: End-to-End Owner Workflow

1. **Input**: Sign in with email + password (or first-time Email OTP verification) -> open **Clinics** -> book an appointment for a pet -> open **Pet QR** tab and toggle public fields.
2. **Output**: Appointment appears in [Pet-Health-Record-ClinicWebSite](https://github.com/Apiwat-Spice/Pet-Health-Record-ClinicWebSite) for clinic staff, and scanning the generated QR opens the live guest profile at `${GUEST_WEB_URL}/guest/pet/<qr_code>`.

---

## ⚙️ Configuration

### Backend Environment Variables (`server/.env`)

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `SUPABASE_URL` | Yes | — | Shared Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | — | Supabase Service Role key for backend DB access |
| `JWT_SECRET` | Yes | — | Secret key used to sign and verify JWT tokens |
| `EMAIL_USER` | Yes | — | Gmail address used by Nodemailer to send OTP emails |
| `EMAIL_PASS` | Yes | — | Gmail App Password for `EMAIL_USER` |
| `CLOUDINARY_CLOUD_NAME` | Yes | — | Cloudinary cloud name for pet photo uploads |
| `CLOUDINARY_API_KEY` | Yes | — | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | — | Cloudinary API secret |

### Mobile Client Settings (`src/config.js`)

| Setting | Default | Description |
| :--- | :--- | :--- |
| `API_URL` | `http://10.0.2.2:3000/api` | Base URL for the Express backend (`10.0.2.2` maps to `localhost` on Android Emulator; use your LAN IP on physical devices) |
| `GUEST_WEB_URL` | `https://pet-health-record-qr-guest-website.vercel.app` | Base URL encoded into generated pet QR codes |

---

## 🤝 Contributing & License

### Contributing

1. Fork this repository.
2. Create a feature branch: `git checkout -b feat/your-feature`.
3. Commit your changes: `git commit -m "feat: describe your change"`.
4. Push to your branch and open a Pull Request.

If your change modifies shared Supabase tables or QR fields, please coordinate updates with [Pet-Health-Record-ClinicWebSite](https://github.com/Apiwat-Spice/Pet-Health-Record-ClinicWebSite) and [Pet-Health-Record-QrGuestWebsite](https://github.com/Apiwat-Spice/Pet-Health-Record-QrGuestWebsite).

### License

Distributed under the **MIT License**. See [LICENSE](./LICENSE) for details.
