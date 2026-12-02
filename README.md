# Mother Tree Seed Sourcing

**Maharashtra Forest Department — Mother Tree, Seed Lot & Nursery Traceability Platform**

Built with **Next.js (App Router, JavaScript/JSX)**, **Tailwind CSS (Fresh Light UI)**, **MongoDB + Mongoose**, **Cloudinary**, **Leaflet**, **PWA**, and **Capacitor (Android + iOS Native Wrappers)**.

## Quick Setup (Web & Vercel)

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example`:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/mother_tree_seed
   JWT_SECRET=your-32-char-random-secret
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   GOOGLE_TRANSLATE_API_KEY= # Optional
   ```

3. Seed Maharashtra 36 Districts, 100 Native Species & Demo Chain:
   ```bash
   npm run seed
   ```
   *(Default Admin login: `admin@gmail.com` / `admin123`.)*

4. Run locally or deploy to Vercel:
   ```bash
   npm run dev
   npm run build
   ```

## Native Android & iOS Apps (Capacitor)

1. Deploy the Next.js app to **Vercel** (HTTPS URL, e.g. `https://mother-tree-mh.vercel.app`).
2. Update `server.url` in `capacitor.config.json` to your live Vercel HTTPS URL.
3. Sync native projects:
   ```bash
   npm run cap:sync
   ```
4. **Android APK / AAB:** Run `npm run cap:android` (opens `android/` in Android Studio) → **Build → Build APK(s) / Generate Signed Bundle**.
5. **iOS IPA:** On macOS with Xcode, run `npm run cap:ios` (opens `ios/App/App.xcworkspace`) → **Product → Archive** (or build via Codemagic / Xcode Cloud).
