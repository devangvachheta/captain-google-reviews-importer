# Chrome Web Store Listing & Review Notes

Use the copy below when submitting **Captain Google Reviews Importer** to the Chrome Web Store.

---

## Single Purpose Description
Auto-scroll and extract publicly visible reviews from an open Google Maps business page so users can copy, download, or import them into their own WordPress site using Captain Social Review Pro.

---

## Store Description (Short & Full)

**Short description (<= 132 chars):**
Extract publicly visible Google Maps reviews from a business page as JSON or send them directly to your WordPress site.

**Detailed description:**
Captain Google Reviews Importer helps website owners export publicly visible reviews from a Google Maps business page they have open in Chrome.

How it works:
1. Open your business page on Google Maps.
2. Click the extension icon and choose how many reviews to load (10 to 500).
3. Click "Auto-Scroll & Extract Reviews" to gather the visible reviews locally in your browser.
4. Download as a `.json` file, copy the JSON, or click "Send to Open WordPress Tab" to pass the reviews directly into your WordPress dashboard (importing directly into WordPress requires Captain Social Review Pro).

Privacy-first:
- Everything runs locally in your browser.
- No external servers, no tracking, and no third-party data sharing.
- Does not require broad browsing history (`tabs`) permissions.

---

## Permission Justifications (for Chrome Web Store Review Form)

- **Host permissions (`https://www.google.com/*`, `https://maps.google.com/*`)**:
  Required to detect when the user is on a Google Maps business page and inject the on-demand review extraction script into the active Google Maps tab when the user clicks "Auto-Scroll & Extract Reviews".

- **`activeTab`**:
  Allows the extension to inspect the current active Google Maps tab (including regional Google domains such as `google.co.in` or `google.co.uk`) only when the user opens the extension popup, without requesting broad host permissions for all domains.

- **`scripting`**:
  Required to inject `content/extractor.js` into the user-initiated Google Maps tab to scroll and read visible review elements, and to dispatch a local `CustomEvent` (`captsrw-import-reviews`) to the user's open WordPress admin tab (`page=captain-social-review`) when the user clicks "Send to Open WordPress Tab".

- **Optional host permissions (`https://*/*`, `http://*/*`)**:
  Requested only on user interaction when clicking "Send to Open WordPress Tab", because users host WordPress on their own custom domains (or `localhost` during development). It is used solely to find the open WordPress admin tab (`page=captain-social-review`) and pass the extracted review JSON to it. Users who prefer not to grant this permission can use **Copy JSON** or **Download .json** instead.

- **Remote code**:
  No remote code is loaded or executed. All scripts are bundled locally inside the extension package.

---

## Privacy Policy URL
Host `PRIVACY.md` on GitHub or your website, for example:
`https://github.com/devangvachheta/captain-google-reviews-importer/blob/main/PRIVACY.md`

---

## Backup Distribution (GitHub ZIP)
Because Google Maps scraping tools can face Chrome Web Store policy reviews or takedowns under Google Maps Terms of Service, keep the GitHub direct ZIP download link active in **Captain Social Review** (`src/constants/pro.js`):
- Backup ZIP: `https://github.com/devangvachheta/captain-google-reviews-importer/archive/refs/heads/main.zip`
- Repository: `https://github.com/devangvachheta/captain-google-reviews-importer`

Note: When creating the `.zip` archive for Chrome Web Store upload, include only `manifest.json`, `popup.html`, `popup.css`, `popup.js`, `content/`, and `icons/` (exclude `.git/`, `PRIVACY.md`, and `STORE_LISTING.md`).
