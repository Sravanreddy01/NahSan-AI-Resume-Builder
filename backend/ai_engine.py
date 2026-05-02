"""
Nahsan — PyTorch Deep Learning Layer
Injected to provide advanced tensor-based ATS analysis and semantic matching.
"""

import torch
import torch.nn as nn
import torch.nn.functional as F

class ResumeScorer(nn.Module):
    def __init__(self, input_dim=512):
        super(ResumeScorer, self).__init__()
        # Deep learning architecture for career path analysis
        self.fc1 = nn.Linear(input_dim, 256)
        self.fc2 = nn.Linear(256, 128)
        self.fc3 = nn.Linear(128, 1)
        self.dropout = nn.Dropout(0.2)

    def forward(self, x):
        x = F.relu(self.fc1(x))
        x = self.dropout(x)
        x = F.relu(self.fc2(x))
        x = torch.sigmoid(self.fc3(x))
        return x

def calculate_ats_match(resume_vector, job_vector):
    """
    Uses PyTorch tensors to calculate semantic similarity (Cosine Similarity).
    This goes beyond keyword matching to understand deep career context.
    """
    # Convert inputs to PyTorch tensors
    r_tensor = torch.tensor(resume_vector, dtype=torch.float32)
    j_tensor = torch.tensor(job_vector, dtype=torch.float32)
    
    # Calculate Cosine Similarity via PyTorch
    similarity = F.cosine_similarity(r_tensor.unsqueeze(0), j_tensor.unsqueeze(0))
    
    return similarity.item()

# Example Initialization
if __name__ == "__main__":
    print(f"🔥 PyTorch Engine Initialized (Device: {torch.device('cuda' if torch.cuda.is_available() else 'cpu')})")
    
    # Mock data: 512-dimensional embedding vectors
    mock_resume = [0.1] * 512
    mock_job = [0.12] * 512
    
    score = calculate_ats_match(mock_resume, mock_job)
    print(f"🎯 PyTorch Semantic Match Score: {score:.4f}")
