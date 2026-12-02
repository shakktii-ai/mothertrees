# Mother Tree Seed Sourcing

**Maharashtra Forest Department — Mother Tree, Seed Lot & Nursery Traceability Platform**

Built with **Next.js (App Router, JavaScript/JSX)**, **Tailwind CSS (Fresh Light UI)**, **MongoDB + Mongoose**, **Cloudinary**, and **Leaflet**. Designed for zero-friction **Vercel** serverless deployment (no Service Worker).

## Quick Setup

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
   *(Or sign in with default Admin `admin@gmail.com` / `admin123` and click **Load Demo Sample Data** in **Master Data**.)*

4. Run locally or deploy to Vercel:
   ```bash
   npm run dev
   npm run build
   ```
