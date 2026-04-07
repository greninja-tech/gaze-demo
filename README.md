# AGG Gaze Estimation — Interactive Demo
**Paper:** "From Feature to Gaze: A Generalizable Replacement of Linear Layer" (CVPR 2024)

## Quick Start (Local)
```bash
cd gaze_app
pip install -r requirements.txt
python main.py
# Open http://localhost:8000
```

## Connect Real Model Results
After your AGG training finishes, copy `gaze_results.json` into this folder:
```bash
cp /kaggle/working/gaze_results.json ./gaze_app/
python main.py
```
The site auto-detects the file and shows **real model results** instead of paper reference values.

## Deploy to Render (Free)
1. Push this folder to a GitHub repo
2. Go to render.com → New Web Service
3. Build command: `pip install -r requirements.txt`
4. Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Done — live URL in ~2 minutes

## Deploy to Railway
```bash
# Install Railway CLI
npm install -g @railway/cli
railway login
railway init
railway up
```

## Deploy with Docker
```bash
docker build -t gaze-demo .
docker run -p 8000:8000 gaze-demo
```

## API Endpoints
| Endpoint | Method | Description |
|---|---|---|
| `/` | GET | Main website |
| `/api/predict` | POST | Predict gaze vectors |
| `/api/pgf_points` | GET | Feature space visualization data |
| `/api/results/summary` | GET | Model performance summary |
| `/api/results/samples` | GET | Per-sample predictions |
| `/api/paper_tables` | GET | Full paper table data |
| `/api/results/reload` | POST | Reload gaze_results.json |

## Structure
```
gaze_app/
├── main.py              ← FastAPI backend
├── requirements.txt
├── gaze_results.json    ← drop your real results here
├── templates/
│   └── index.html       ← full single-page app
└── static/
    └── js/
        └── app.js       ← Three.js + all interactivity
```
