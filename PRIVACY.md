# Privacy Policy — Captain Google Reviews Importer

**Effective Date:** December 2, 2026

Captain Google Reviews Importer ("the Extension") is a free companion browser extension for the **Captain Social Review** WordPress plugin. Your privacy is important to us. This policy explains what data the Extension accesses and how it is handled.

## 1. Data Accessed
When you explicitly click **Auto-Scroll & Extract Reviews** on a Google Maps business page, the Extension reads only the publicly visible review information currently displayed in your browser tab, including:
- Business name, address, photo URL, and Maps URL
- Reviewer display name, avatar URL, star rating, review text, relative date, and review link

## 2. How Data Is Used
All extracted review data stays **100% local inside your browser**:
- You can copy the JSON to your clipboard, download it as a `.json` file, or send it directly to your own open **WordPress admin tab** (`page=captain-social-review`) via a local browser event (`CustomEvent`).
- The Extension **does not** collect, store remotely, sell, or transmit any user data, browsing history, Google account information, or extracted reviews to our servers or any third party.

## 3. Permissions Used
- **`activeTab` & `scripting`**: Used only after you click the extension icon and start extraction on a Google Maps business page, or when you click **Send to Open WordPress Tab** to pass the extracted JSON to your open WordPress dashboard.
- **Host permissions (`https://www.google.com/*`, `https://maps.google.com/*`)**: Used solely to detect and extract reviews from Google Maps business pages.
- **Optional host permissions (`https://*/*`, `http://*/*`)**: Requested at runtime only when you click **Send to Open WordPress Tab**, so the Extension can locate your open WordPress dashboard tab and pass the extracted reviews directly into your own site. You can deny this permission and still use **Copy JSON** or **Download .json** offline.

## 4. Third-Party Services & Tracking
- No analytics, telemetry, ads, cookies, or tracking scripts are used.
- No data is sent to any external API or third-party server.

## 5. Contact
For questions or support, please visit the project repository:
https://github.com/devangvachheta/captain-google-reviews-importer
