import os
import joblib
import numpy as np
import warnings
from pydantic import BaseModel
from fastapi import FastAPI

# Suppress minor version discrepancy warnings from scikit-learn pickle
warnings.filterwarnings("ignore", category=UserWarning)

app = FastAPI()

class NumPyLSIClassifier:
    def __init__(self, npz_path):
        weights = np.load(npz_path)
        self.w_ih_l0 = weights['lstm.weight_ih_l0']
        self.w_hh_l0 = weights['lstm.weight_hh_l0']
        self.b_ih_l0 = weights['lstm.bias_ih_l0']
        self.b_hh_l0 = weights['lstm.bias_hh_l0']

        self.w_ih_l1 = weights['lstm.weight_ih_l1']
        self.w_hh_l1 = weights['lstm.weight_hh_l1']
        self.b_ih_l1 = weights['lstm.bias_ih_l1']
        self.b_hh_l1 = weights['lstm.bias_hh_l1']

        self.fc1_w = weights['head.0.weight']
        self.fc1_b = weights['head.0.bias']
        self.fc2_w = weights['head.3.weight']
        self.fc2_b = weights['head.3.bias']

        self.hidden_size = 64

    def _sigmoid(self, x):
        x = np.clip(x, -50, 50)
        return 1.0 / (1.0 + np.exp(-x))

    def forward(self, seq):
        # seq shape: (200, 9)
        seq_len = seq.shape[0]
        
        # Layer 0 states
        h0 = np.zeros(self.hidden_size, dtype=np.float32)
        c0 = np.zeros(self.hidden_size, dtype=np.float32)
        
        # Layer 1 states
        h1 = np.zeros(self.hidden_size, dtype=np.float32)
        c1 = np.zeros(self.hidden_size, dtype=np.float32)

        for t in range(seq_len):
            x_t = seq[t]

            # Layer 0 LSTM step
            gates_l0 = np.dot(self.w_ih_l0, x_t) + self.b_ih_l0 + np.dot(self.w_hh_l0, h0) + self.b_hh_l0
            i0, f0, g0, o0 = np.split(gates_l0, 4)
            i0 = self._sigmoid(i0)
            f0 = self._sigmoid(f0)
            g0 = np.tanh(g0)
            o0 = self._sigmoid(o0)
            c0 = f0 * c0 + i0 * g0
            h0 = o0 * np.tanh(c0)

            # Layer 1 LSTM step
            gates_l1 = np.dot(self.w_ih_l1, h0) + self.b_ih_l1 + np.dot(self.w_hh_l1, h1) + self.b_hh_l1
            i1, f1, g1, o1 = np.split(gates_l1, 4)
            i1 = self._sigmoid(i1)
            f1 = self._sigmoid(f1)
            g1 = np.tanh(g1)
            o1 = self._sigmoid(o1)
            c1 = f1 * c1 + i1 * g1
            h1 = o1 * np.tanh(c1)

        last = h1 # (64,)

        # Fully connected layer 1
        x = np.dot(self.fc1_w, last) + self.fc1_b
        x = np.maximum(x, 0) # ReLU

        # Fully connected layer 2
        logits = np.dot(self.fc2_w, x) + self.fc2_b

        # Softmax
        logits_stable = logits - np.max(logits)
        exp_logits = np.exp(logits_stable)
        probs = exp_logits / np.sum(exp_logits)
        
        return probs

# Load model and scaler
model = NumPyLSIClassifier('models/lsi_lstm.npz')
scaler = joblib.load('models/lsi_scaler.pkl')

class Window(BaseModel):
    data: list   # Expects a 200 × 9 array

@app.post('/predict')
def predict(w: Window):
    X = np.array(w.data, dtype=np.float32)         # Shape: [200, 9]
    X_scaled = scaler.transform(X)                 # Scale features
    
    probs = model.forward(X_scaled)
    
    classes = ['STABLE', 'NEUTRAL', 'CRITICAL']
    idx     = int(np.argmax(probs))
    
    return {
        'stateClass':    classes[idx],
        'confidence':    round(float(probs[idx]), 3),
        'probabilities': [float(p) for p in probs]
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)