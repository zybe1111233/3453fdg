export const pythonEngineCode = `
import os
import cv2
import json
import uuid
import time
import shutil
import numpy as np
import torch
import torchvision.transforms as transforms
from torchvision.models import resnet50, ResNet50_Weights
import faiss
from fastapi import FastAPI, BackgroundTasks, HTTPException, Request, Response, UploadFile, File, Form
from pydantic import BaseModel
from typing import List, Optional
import uvicorn

app = FastAPI()

@app.middleware("http")
async def add_cors_headers(request: Request, call_next):
    if request.method == "OPTIONS":
        response = Response()
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "POST, GET, OPTIONS, PUT, DELETE"
        response.headers["Access-Control-Allow-Headers"] = "*"
        response.headers["Access-Control-Allow-Private-Network"] = "true"
        return response
    
    response = await call_next(request)
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Video Matcher Engine is running"}

# --- Configuration ---
WORKSPACE_DIR = r"H:\\program\\bbb\\workspace"
DRAFT_DIR = r"G:\\剪影草稿\\JianyingPro Drafts"

try:
    os.makedirs(WORKSPACE_DIR, exist_ok=True)
except Exception:
    print(f"Warning: Could not create {WORKSPACE_DIR}. Falling back to local directory.")
    WORKSPACE_DIR = os.path.join(os.getcwd(), "workspace")
    os.makedirs(WORKSPACE_DIR, exist_ok=True)

try:
    os.makedirs(DRAFT_DIR, exist_ok=True)
except Exception:
    print(f"Warning: Could not create {DRAFT_DIR}. Falling back to local directory.")
    DRAFT_DIR = os.path.join(os.getcwd(), "JianyingPro_Drafts")
    os.makedirs(DRAFT_DIR, exist_ok=True)

CACHE_DIR = os.path.join(WORKSPACE_DIR, "feature_cache")
UPLOADS_DIR = os.path.join(WORKSPACE_DIR, "uploads")
MATERIALS_DB = os.path.join(WORKSPACE_DIR, "materials.json")

os.makedirs(CACHE_DIR, exist_ok=True)
os.makedirs(UPLOADS_DIR, exist_ok=True)

# --- Materials DB ---
def load_materials():
    if os.path.exists(MATERIALS_DB):
        with open(MATERIALS_DB, "r", encoding="utf-8") as f:
            return json.load(f)
    return []

def save_materials(materials):
    with open(MATERIALS_DB, "w", encoding="utf-8") as f:
        json.dump(materials, f, ensure_ascii=False, indent=4)

# --- GPU & Model Setup ---
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print(f"Using device: {device}")

weights = ResNet50_Weights.DEFAULT
model = resnet50(weights=weights)
model = torch.nn.Sequential(*list(model.children())[:-1]) # Remove classification layer
model = model.to(device)
model.eval()

preprocess = transforms.Compose([
    transforms.ToPILImage(),
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(mean=weights.transforms().mean, std=weights.transforms().std),
])

def extract_features(video_path, sample_rate=1):
    """Extracts ResNet50 features from a video."""
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError(f"Cannot open video: {video_path}")
    
    fps = cap.get(cv2.CAP_PROP_FPS)
    features = []
    timestamps = []
    
    frame_count = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break
            
        if frame_count % sample_rate == 0:
            frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            input_tensor = preprocess(frame_rgb).unsqueeze(0).to(device)
            
            with torch.no_grad():
                feature = model(input_tensor).squeeze().cpu().numpy()
            
            features.append(feature)
            timestamps.append(frame_count / fps)
            
        frame_count += 1
        
    cap.release()
    return np.array(features, dtype=np.float32), np.array(timestamps)

@app.get("/api/materials")
def get_materials():
    return load_materials()

@app.post("/api/materials/upload")
async def upload_material(name: str = Form(...), file: UploadFile = File(...)):
    mat_id = str(uuid.uuid4())
    file_ext = os.path.splitext(file.filename)[1]
    video_path = os.path.join(UPLOADS_DIR, f"{mat_id}{file_ext}")
    
    # Save uploaded file
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    print(f"Extracting features for {name} (this may take a while)...")
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS)
    if fps <= 0: fps = 30.0
    cap.release()
    
    sample_rate = max(1, int(fps)) # 1 frame per second
    features, timestamps = extract_features(video_path, sample_rate=sample_rate)
    
    if len(features) == 0:
        os.remove(video_path)
        raise HTTPException(status_code=400, detail="无法从原视频提取特征，视频可能太短或已损坏。")
        
    # Save features and timestamps
    np.save(os.path.join(CACHE_DIR, f"{mat_id}_features.npy"), features)
    np.save(os.path.join(CACHE_DIR, f"{mat_id}_timestamps.npy"), timestamps)
    
    # Update DB
    materials = load_materials()
    new_mat = {
        "id": mat_id,
        "name": name,
        "video_path": video_path,
        "created_at": int(time.time() * 1000)
    }
    materials.append(new_mat)
    save_materials(materials)
    
    return new_mat

class RenameRequest(BaseModel):
    name: str

@app.put("/api/materials/{mat_id}")
def rename_material(mat_id: str, req: RenameRequest):
    materials = load_materials()
    for mat in materials:
        if mat["id"] == mat_id:
            mat["name"] = req.name
            save_materials(materials)
            return mat
    raise HTTPException(status_code=404, detail="Material not found")

@app.delete("/api/materials/{mat_id}")
def delete_material(mat_id: str):
    materials = load_materials()
    materials = [m for m in materials if m["id"] != mat_id]
    save_materials(materials)
    
    # Cleanup files
    try:
        os.remove(os.path.join(CACHE_DIR, f"{mat_id}_features.npy"))
        os.remove(os.path.join(CACHE_DIR, f"{mat_id}_timestamps.npy"))
    except:
        pass
    return {"status": "success"}

@app.post("/api/upload_commentary")
async def upload_commentary(file: UploadFile = File(...)):
    file_ext = os.path.splitext(file.filename)[1]
    video_path = os.path.join(UPLOADS_DIR, f"commentary_{uuid.uuid4()}{file_ext}")
    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    return {"path": video_path}

def generate_jianying_draft(match_results):
    """Generates a Jianying draft folder and JSON files for multiple materials."""
    draft_id = str(uuid.uuid4()).upper()
    draft_folder = os.path.join(DRAFT_DIR, f"MatchProject_{draft_id[:8]}")
    os.makedirs(draft_folder, exist_ok=True)
    
    # Collect unique materials used in matches
    used_materials = {}
    for res in match_results:
        mat_id = res["material_id"]
        if mat_id not in used_materials:
            used_materials[mat_id] = res["video_path"]
            
    draft_materials_list = []
    material_objects = []
    for mat_id, path in used_materials.items():
        draft_materials_list.append(path)
        material_objects.append({
            "id": mat_id,
            "path": path,
            "type": "video"
        })
    
    meta_info = {
        "id": draft_id,
        "name": f"MatchProject_{draft_id[:8]}",
        "tm_draft_create": int(time.time() * 1000000),
        "tm_draft_modified": int(time.time() * 1000000),
        "draft_root_path": draft_folder,
        "draft_materials": [{"value": draft_materials_list}]
    }
    
    with open(os.path.join(draft_folder, "draft_meta_info.json"), "w", encoding="utf-8") as f:
        json.dump(meta_info, f, ensure_ascii=False, indent=4)
        
    draft_content = {
        "id": draft_id,
        "tracks": [
            {
                "id": str(uuid.uuid4()),
                "type": "video",
                "segments": [
                    {
                        "id": str(uuid.uuid4()),
                        "material_id": res["material_id"],
                        "source_timerange": {"start": int(res['start'] * 1000000), "duration": int(res['duration'] * 1000000)},
                        "target_timerange": {"start": int(res['commentary_time'] * 1000000), "duration": int(res['duration'] * 1000000)}
                    } for res in match_results
                ]
            }
        ],
        "materials": {
            "videos": material_objects
        }
    }
    
    with open(os.path.join(draft_folder, "draft_content.json"), "w", encoding="utf-8") as f:
        json.dump(draft_content, f, ensure_ascii=False, indent=4)
        
    return draft_folder

class MatchMultiRequest(BaseModel):
    material_ids: List[str]
    commentary_video: str

@app.post("/api/match_multi")
async def match_multi_videos(req: MatchMultiRequest):
    if not os.path.exists(req.commentary_video):
        raise HTTPException(status_code=400, detail="Commentary video not found.")
    if not req.material_ids:
        raise HTTPException(status_code=400, detail="No materials selected.")
        
    try:
        materials = load_materials()
        selected_mats = [m for m in materials if m["id"] in req.material_ids]
        
        if not selected_mats:
            raise HTTPException(status_code=400, detail="Selected materials not found in DB.")
            
        # 1. Load and combine features from all selected materials
        all_features = []
        all_meta = [] # Store mapping from feature index back to material and timestamp
        
        for mat in selected_mats:
            feat_path = os.path.join(CACHE_DIR, f"{mat['id']}_features.npy")
            ts_path = os.path.join(CACHE_DIR, f"{mat['id']}_timestamps.npy")
            if not os.path.exists(feat_path) or not os.path.exists(ts_path):
                continue
                
            feats = np.load(feat_path)
            ts = np.load(ts_path)
            all_features.append(feats)
            for t in ts:
                all_meta.append({
                    "material_id": mat["id"],
                    "video_path": mat["video_path"],
                    "timestamp": t
                })
                
        if not all_features:
            raise ValueError("No valid features found for selected materials.")
            
        combined_features = np.vstack(all_features)
        
        # Build temporary Faiss index for this combined set
        d = combined_features.shape[1]
        index = faiss.IndexFlatL2(d)
        
        use_gpu = False
        if torch.cuda.is_available() and hasattr(faiss, 'StandardGpuResources'):
            try:
                res = faiss.StandardGpuResources()
                index = faiss.index_cpu_to_gpu(res, 0, index)
                use_gpu = True
            except:
                pass
                
        index.add(combined_features)
        
        # 2. Extract features for commentary video
        print("Extracting features for commentary video...")
        cap = cv2.VideoCapture(req.commentary_video)
        fps = cap.get(cv2.CAP_PROP_FPS)
        if fps <= 0: fps = 30.0
        cap.release()
        
        sample_rate = max(1, int(fps))
        comm_features, comm_timestamps = extract_features(req.commentary_video, sample_rate=sample_rate)
        
        if len(comm_features) == 0:
            raise ValueError("无法从解说视频提取特征，视频可能太短或已损坏。")
        
        # 3. Search Faiss index
        print("Matching features using Faiss...")
        k = 1
        distances, indices = index.search(comm_features, k)
        
        # 4. Process results
        match_results = []
        duration_per_snippet = sample_rate / fps
        for i, idx in enumerate(indices):
            if idx[0] != -1:
                meta = all_meta[idx[0]]
                match_results.append({
                    "commentary_time": float(comm_timestamps[i]),
                    "original_time": float(meta["timestamp"]),
                    "distance": float(distances[i][0]),
                    "start": float(meta["timestamp"]),
                    "duration": float(duration_per_snippet),
                    "material_id": meta["material_id"],
                    "video_path": meta["video_path"]
                })
                
        # 5. Export to Jianying Draft
        print("Exporting to Jianying Draft...")
        draft_path = generate_jianying_draft(match_results)
        
        return {
            "status": "success",
            "draft_path": draft_path,
            "matches": match_results[:10]
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    print("Starting Video Matcher Local Engine...")
    print(f"Workspace Directory: {WORKSPACE_DIR}")
    uvicorn.run(app, host="127.0.0.1", port=8000)
`;
