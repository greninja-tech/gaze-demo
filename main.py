"""
AGG Gaze Estimation — FastAPI Backend
Paper: "From Feature to Gaze: A Generalizable Replacement of Linear Layer"
       CVPR 2024
"""

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import math, json, os
import numpy as np
from typing import Optional, List

app = FastAPI(title="AGG Gaze Estimation Demo", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="static"), name="static")

# ── Simulated Data (replace with real model output after training) ──────────

def make_unit(v):
    n = math.sqrt(sum(x**2 for x in v))
    return [x/n for x in v] if n > 1e-8 else [0,0,1]

def gaze_from_angles(yaw_deg, pitch_deg):
    y = math.radians(yaw_deg)
    p = math.radians(pitch_deg)
    x = math.cos(p) * math.sin(y)
    yy = math.sin(p)
    z = math.cos(p) * math.cos(y)
    return make_unit([x, yy, z])

def add_noise(v, sigma_deg):
    """Add angular noise of sigma_deg to a unit vector."""
    sigma = math.radians(sigma_deg)
    # Random perpendicular axis
    perp = [v[1]-v[2], v[2]-v[0], v[0]-v[1]]
    n = math.sqrt(sum(x**2 for x in perp))
    if n < 1e-8:
        perp = [1, 0, 0]
    else:
        perp = [x/n for x in perp]
    angle = np.random.normal(0, sigma)
    # Rodrigues rotation
    c, s = math.cos(angle), math.sin(angle)
    dot = sum(v[i]*perp[i] for i in range(3))
    cross = [v[1]*perp[2]-v[2]*perp[1], v[2]*perp[0]-v[0]*perp[2], v[0]*perp[1]-v[1]*perp[0]]
    rotated = [c*v[i] + s*cross[i] + (1-c)*dot*perp[i] for i in range(3)]
    return make_unit(rotated)

def angular_error(a, b):
    dot = max(-1.0, min(1.0, sum(a[i]*b[i] for i in range(3))))
    return math.degrees(math.acos(dot))

def simulate_pgf_points(n=80, seed=42):
    """Simulate PGF sphere points for visualization (before/after Isomap)."""
    np.random.seed(seed)
    # After Isomap: points on sphere surface with slight noise
    points_on_sphere = []
    for _ in range(n):
        yaw = np.random.uniform(-50, 50)
        pitch = np.random.uniform(-35, 35)
        v = gaze_from_angles(yaw, pitch)
        noise = [v[i] + np.random.normal(0, 0.05) for i in range(3)]
        nn = math.sqrt(sum(x**2 for x in noise))
        noise = [x/nn * np.random.uniform(0.85, 1.15) for x in noise]
        points_on_sphere.append({
            'x': noise[0], 'y': noise[1], 'z': noise[2],
            'yaw': yaw, 'pitch': pitch
        })
    # Before Isomap: same distribution but scattered in 3D (not spherical)
    points_scattered = []
    for p in points_on_sphere:
        sx = p['x'] * np.random.uniform(0.3, 1.8) + np.random.normal(0, 0.3)
        sy = p['y'] * np.random.uniform(0.3, 1.8) + np.random.normal(0, 0.3)
        sz = p['z'] * np.random.uniform(0.3, 1.8) + np.random.normal(0, 0.3)
        points_scattered.append({'x': sx, 'y': sy, 'z': sz, 'yaw': p['yaw'], 'pitch': p['pitch']})
    return points_on_sphere, points_scattered

# ── Load real results if available ──────────────────────────────────────────

RESULTS_FILE = "gaze_results.json"
_real_results = None

def load_real_results():
    global _real_results
    if os.path.exists(RESULTS_FILE):
        with open(RESULTS_FILE, encoding="utf-8") as f:
            _real_results = json.load(f)
    return _real_results

load_real_results()

# ── API Models ───────────────────────────────────────────────────────────────

class GazeRequest(BaseModel):
    yaw: float        # degrees
    pitch: float      # degrees
    fc_sigma: float = 8.5    # FC layer error std
    gpm_sigma: float = 7.2   # GPM error std

class BatchRequest(BaseModel):
    n_samples: int = 50
    seed: int = 42

# ── Routes ───────────────────────────────────────────────────────────────────

@app.get("/", response_class=HTMLResponse)
async def root():
    with open("templates/index.html", encoding="utf-8") as f:
        return f.read()

@app.post("/api/predict")
async def predict(req: GazeRequest):
    gt = gaze_from_angles(req.yaw, req.pitch)
    gpm_pred = add_noise(gt, req.gpm_sigma)
    fc_pred  = add_noise(gt, req.fc_sigma)
    gpm_err  = angular_error(gt, gpm_pred)
    fc_err   = angular_error(gt, fc_pred)
    return {
        "gt":       gt,
        "gpm_pred": gpm_pred,
        "fc_pred":  fc_pred,
        "gpm_err":  round(gpm_err, 2),
        "fc_err":   round(fc_err, 2),
        "improvement": round((fc_err - gpm_err) / fc_err * 100, 1) if fc_err > 0 else 0
    }

@app.get("/api/pgf_points")
async def pgf_points():
    on_sphere, scattered = simulate_pgf_points(80)
    return {"sphere": on_sphere, "scattered": scattered}

@app.get("/api/results/summary")
async def results_summary():
    if _real_results and 'summary' in _real_results:
        s = _real_results['summary']
        return {
            "source": "real",
            "fc_mean":    s['fc_mean'],
            "fc_std":     s['fc_std'],
            "gpm_mean":   s['gpm_mean'],
            "gpm_std":    s['gpm_std'],
            "improvement_pct": s['improvement_pct']
        }
    # Simulated paper-approximate results
    return {
        "source": "simulated",
        "fc_mean":  8.66, "fc_std":  0.53,
        "gpm_mean": 7.87, "gpm_std": 0.23,
        "improvement_pct": 9.12
    }

@app.get("/api/results/samples")
async def results_samples():
    if _real_results and 'samples' in _real_results:
        return {"source": "real", "samples": _real_results['samples'][:100]}
    # Generate simulated samples
    np.random.seed(99)
    samples = []
    for _ in range(100):
        yaw   = np.random.uniform(-50, 50)
        pitch = np.random.uniform(-35, 35)
        gt    = gaze_from_angles(yaw, pitch)
        gpm   = add_noise(gt, np.random.normal(7.5, 2.0))
        fc    = add_noise(gt, np.random.normal(9.0, 2.5))
        samples.append({
            "gt": gt, "gpm": gpm, "fc": fc,
            "gpm_err": round(angular_error(gt, gpm), 2),
            "fc_err":  round(angular_error(gt, fc),  2)
        })
    return {"source": "simulated", "samples": samples}

@app.post("/api/results/reload")
async def reload_results():
    load_real_results()
    return {"loaded": _real_results is not None, "file": RESULTS_FILE}

@app.get("/api/paper_tables")
async def paper_tables():
    return {
        "table1": {
            "title": "GPM vs FC Layer (Table 1)",
            "desc": "Simply replacing FC with GPM, no retraining",
            "rows": [
                {"model": "ResNet-18",       "setting": "DE→DM", "fc": 8.66, "gpm": 7.87, "δ": -9.10},
                {"model": "ResNet-18",       "setting": "DE→DD", "fc": 7.76, "gpm": 7.72, "δ": -0.52},
                {"model": "ResNet-50",       "setting": "DE→DM", "fc": 6.92, "gpm": 6.56, "δ": -5.20},
                {"model": "ResNet-50",       "setting": "DE→DD", "fc": 8.61, "gpm": 8.10, "δ": -5.92},
                {"model": "ResNet-18",       "setting": "DG→DM", "fc": 8.59, "gpm": 8.57, "δ": -0.23},
                {"model": "ResNet-50",       "setting": "DG→DD", "fc": 10.76,"gpm": 9.77, "δ": -9.20},
            ]
        },
        "table2": {
            "title": "Full AGG Framework (Table 2)",
            "desc": "Best results after Sphere-Oriented Training",
            "rows": [
                {"model": "ResNet-18+AGG", "setting": "DE→DM", "baseline": 8.64, "agg": 7.10, "pct": -17.82},
                {"model": "ResNet-18+AGG", "setting": "DE→DD", "baseline": 7.83, "agg": 7.07, "pct":  -9.71},
                {"model": "ResNet-18+AGG", "setting": "DG→DM", "baseline": 8.68, "agg": 7.87, "pct":  -9.33},
                {"model": "ResNet-18+AGG", "setting": "DG→DD", "baseline":12.35, "agg": 7.93, "pct": -35.79},
                {"model": "ResNet-50+AGG", "setting": "DE→DM", "baseline": 6.04, "agg": 5.91, "pct":  -2.15},
                {"model": "ResNet-50+AGG", "setting": "DE→DD", "baseline": 7.47, "agg": 6.75, "pct":  -9.64},
            ]
        },
        "table3": {
            "title": "SOTA Comparison (Table 3)",
            "rows": [
                {"method": "Full-Face",    "DE→DM": 12.35, "DE→DD": 30.15, "DG→DM": 11.13, "DG→DD": 14.42},
                {"method": "ADL",          "DE→DM":  7.23, "DE→DD":  8.02, "DG→DM": 11.36, "DG→DD": 11.86},
                {"method": "PureGaze",     "DE→DM":  7.08, "DE→DD":  7.48, "DG→DM":  9.28, "DG→DD":  9.32},
                {"method": "ResNet18+AGG", "DE→DM":  7.10, "DE→DD":  7.07, "DG→DM":  7.87, "DG→DD":  7.93},
                {"method": "ResNet50+AGG", "DE→DM":  5.91, "DE→DD":  6.75, "DG→DM":  9.20, "DG→DD": 11.36},
            ]
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
