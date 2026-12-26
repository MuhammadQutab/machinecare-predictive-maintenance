# MachineCare — Predictive Maintenance Assistant

Static GitHub Pages application. The dashboard uses the included synthetic `dashboard_data.json`. Predictions and chat call the n8n webhook URLs in `config.js`; the n8n workflows must be active and allow cross-origin requests from the published site. Do not add secrets to client-side files. GitHub Pages is public.

## Publish on GitHub Pages
1. Create a new public repository on GitHub.
2. Upload `index.html`, `style.css`, `app.js`, `scene.js`, `config.js` and `dashboard_data.json` to the repository root.
3. Open **Settings → Pages**, select **Deploy from a branch**, choose `main` and `/ (root)`, and save.
4. Wait for deployment and open the URL displayed in Pages settings.

## Test checklist
1. Open the site and switch between all three tabs on desktop and mobile.
2. Check the dashboard metrics, charts and reading selector against the supplied JSON.
3. Try both examples and the low/normal/high selectors; check range warnings.
4. Submit a prediction and verify its result, warnings, 3D status and local history.
5. Ask a question in chat, and check that a prediction's readings are included.
6. Reload, check history persists, clear it and test light/dark mode and keyboard navigation.

The app is a demonstration trained on synthetic data. It provides general guidance only; consult a qualified technician before any repair.
