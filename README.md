# My Media Library — Prototype (v3)

**No Payments**: This prototype collects no billing info and integrates with no payment providers.

## Local run
```bash
# Terminal A — backend
cd backend
npm install
npm start   # http://localhost:3000

# Terminal B — frontend
cd ../frontend
python3 -m http.server 8080
# open http://localhost:8080
```
## Google App Engine (flex) deploy (backend)
```bash
cd backend
# Edit app.yaml -> set SESSION_SECRET, FRONTEND_ORIGIN
gcloud app deploy
```
Then upload `frontend/` to a GCS website bucket and change `API()` in `frontend/app.js` to your App Engine URL.
Build: 2025-10-21T23:50:20.459202
