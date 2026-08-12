from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import joblib
import os
from datetime import datetime
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Savannah Cloud ML Threat Detection", version="1.0.0")

# Global model and scaler
isolation_forest = None
scaler = None
model_path = "/app/models/isolation_forest.pkl"
scaler_path = "/app/models/scaler.pkl"

class RequestFeatures(BaseModel):
    ip: str
    user_agent: str
    path: str
    method: str
    content_length: int
    header_count: int
    query_param_count: int
    request_rate_per_minute: float
    failed_requests_per_minute: float
    unique_paths_per_minute: float
    time_since_last_request: float
    geographic_distance: float
    user_agent_entropy: float
    path_entropy: float
    contains_sql_injection: bool
    contains_xss: bool
    contains_path_traversal: bool
    contains_command_injection: bool

class ThreatAssessment(BaseModel):
    is_malicious: bool
    risk_score: float
    risk_level: str
    confidence: float
    detected_threats: List[str]
    features_used: List[str]

class TrainingData(BaseModel):
    features: List[List[float]]
    labels: Optional[List[int]] = None

@app.on_event("startup")
async def load_models():
    """Load pre-trained models on startup"""
    global isolation_forest, scaler
    
    try:
        if os.path.exists(model_path):
            isolation_forest = joblib.load(model_path)
            logger.info(f"Loaded Isolation Forest model from {model_path}")
        else:
            logger.warning(f"Model not found at {model_path}, initializing new model")
            isolation_forest = IsolationForest(
                n_estimators=100,
                contamination=0.1,
                random_state=42,
                n_jobs=-1
            )
        
        if os.path.exists(scaler_path):
            scaler = joblib.load(scaler_path)
            logger.info(f"Loaded scaler from {scaler_path}")
        else:
            logger.warning(f"Scaler not found at {scaler_path}, initializing new scaler")
            scaler = StandardScaler()
            
    except Exception as e:
        logger.error(f"Error loading models: {e}")
        # Initialize with defaults
        isolation_forest = IsolationForest(
            n_estimators=100,
            contamination=0.1,
            random_state=42,
            n_jobs=-1
        )
        scaler = StandardScaler()

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "model_loaded": isolation_forest is not None,
        "scaler_loaded": scaler is not None,
        "timestamp": datetime.utcnow().isoformat()
    }

@app.post("/assess", response_model=ThreatAssessment)
async def assess_threat(features: RequestFeatures):
    """
    Assess a request for potential threats using ML models
    """
    if isolation_forest is None or scaler is None:
        raise HTTPException(status_code=503, detail="Models not loaded")
    
    try:
        # Extract features
        feature_vector = extract_feature_vector(features)
        
        # Scale features
        scaled_features = scaler.transform([feature_vector])
        
        # Predict using Isolation Forest
        prediction = isolation_forest.predict(scaled_features)[0]
        anomaly_score = isolation_forest.score_samples(scaled_features)[0]
        
        # Convert anomaly score to risk score (0-1)
        risk_score = float(1 / (1 + np.exp(-anomaly_score)))
        
        # Determine risk level
        if risk_score > 0.8:
            risk_level = "critical"
        elif risk_score > 0.6:
            risk_level = "high"
        elif risk_score > 0.4:
            risk_level = "medium"
        else:
            risk_level = "low"
        
        # Detect specific threats
        detected_threats = []
        if features.contains_sql_injection:
            detected_threats.append("sql_injection")
        if features.contains_xss:
            detected_threats.append("xss")
        if features.contains_path_traversal:
            detected_threats.append("path_traversal")
        if features.contains_command_injection:
            detected_threats.append("command_injection")
        if features.request_rate_per_minute > 100:
            detected_threats.append("rate_limit_exceeded")
        if features.failed_requests_per_minute > 10:
            detected_threats.append("brute_force")
        if features.geographic_distance > 1000:
            detected_threats.append("impossible_travel")
        
        # Combine ML prediction with rule-based detection
        is_malicious = prediction == -1 or len(detected_threats) > 0
        
        # Calculate confidence based on ensemble
        confidence = 0.7 if prediction == -1 else 0.3
        if len(detected_threats) > 0:
            confidence = max(confidence, 0.8)
        
        return ThreatAssessment(
            is_malicious=is_malicious,
            risk_score=risk_score,
            risk_level=risk_level,
            confidence=confidence,
            detected_threats=detected_threats,
            features_used=list(RequestFeatures.__fields__.keys())
        )
        
    except Exception as e:
        logger.error(f"Error assessing threat: {e}")
        raise HTTPException(status_code=500, detail=f"Assessment failed: {str(e)}")

@app.post("/batch-assess")
async def batch_assess_threats(features_list: List[RequestFeatures]):
    """
    Assess multiple requests for threats (batch processing)
    """
    if isolation_forest is None or scaler is None:
        raise HTTPException(status_code=503, detail="Models not loaded")
    
    try:
        results = []
        for features in features_list:
            result = await assess_threat(features)
            results.append(result)
        
        return {
            "total_assessed": len(results),
            "malicious_count": sum(1 for r in results if r.is_malicious),
            "results": results
        }
        
    except Exception as e:
        logger.error(f"Error in batch assessment: {e}")
        raise HTTPException(status_code=500, detail=f"Batch assessment failed: {str(e)}")

@app.post("/train")
async def train_model(data: TrainingData):
    """
    Train or retrain the model with new data
    """
    global isolation_forest, scaler
    
    try:
        if not data.features:
            raise HTTPException(status_code=400, detail="No training data provided")
        
        X = np.array(data.features)
        
        # Fit scaler
        scaler.fit(X)
        
        # Scale features
        X_scaled = scaler.transform(X)
        
        # Train model
        isolation_forest.fit(X_scaled)
        
        # Save models
        os.makedirs("/app/models", exist_ok=True)
        joblib.dump(isolation_forest, model_path)
        joblib.dump(scaler, scaler_path)
        
        logger.info(f"Model trained with {len(X)} samples")
        
        return {
            "status": "success",
            "samples_trained": len(X),
            "model_saved": model_path,
            "scaler_saved": scaler_path
        }
        
    except Exception as e:
        logger.error(f"Error training model: {e}")
        raise HTTPException(status_code=500, detail=f"Training failed: {str(e)}")

@app.post("/update-baseline")
async def update_baseline(features_list: List[RequestFeatures]):
    """
    Update the baseline with normal traffic data
    """
    try:
        # Extract features
        feature_vectors = [extract_feature_vector(f) for f in features_list]
        
        # Add to training data
        X = np.array(feature_vectors)
        
        # Retrain with new baseline data
        result = await train_model(TrainingData(features=feature_vectors.tolist()))
        
        return {
            "status": "success",
            "baseline_samples": len(feature_vectors),
            "result": result
        }
        
    except Exception as e:
        logger.error(f"Error updating baseline: {e}")
        raise HTTPException(status_code=500, detail=f"Baseline update failed: {str(e)}")

def extract_feature_vector(features: RequestFeatures) -> List[float]:
    """
    Convert RequestFeatures to a numerical feature vector
    """
    return [
        features.content_length,
        features.header_count,
        features.query_param_count,
        features.request_rate_per_minute,
        features.failed_requests_per_minute,
        features.unique_paths_per_minute,
        features.time_since_last_request,
        features.geographic_distance,
        features.user_agent_entropy,
        features.path_entropy,
        float(features.contains_sql_injection),
        float(features.contains_xss),
        float(features.contains_path_traversal),
        float(features.contains_command_injection),
    ]

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
