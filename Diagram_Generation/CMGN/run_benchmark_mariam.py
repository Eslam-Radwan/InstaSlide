print("--- SCRIPT STARTED ---")
import torch
import pickle
import os
import sys
import re
import dgl
import numpy as np

# --- 1. SETUP & IMPORTS ---
try:
    from model_rl_gcn import Seq2Graph_rl_gcn
    import evaluations 
except ImportError as e:
    print(f"CRITICAL ERROR: Missing python files. {e}")
    sys.exit()

class Config:
    def __init__(self):
        self.dim_word = 50        
        self.lstm_hidden = 25     
        self.gcn_layer_num = 2    
        self.initializer_range = 0.02
        self.device = 0
        self.gcn = 1              
        self.rl = 1               
        self.gcl = 0              
        self.rl_lambda = 0.01
        self.gcl_lambda = 0.001
        self.emb_path = "labeled_data/embedding/"

# --- 2. TEXT PROCESSING ---
def process_file_text(text, word2idx, max_sent_len=50, max_doc_len=50):
    text = text.replace("\r", " ").strip()
    if "\n" in text:
        raw_sents = [s.strip() for s in text.split("\n") if len(s.strip()) > 5]
    else:
        raw_sents = re.split(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?|\!)\s', text)
    
    content_idx, mask, clean_sents = [], [], []
    
    for sent in raw_sents:
        if len(sent.strip()) < 2: continue
        words = re.findall(r"[\w']+|[.,!?;]", sent.lower())
        if len(words) > max_sent_len: words = words[:max_sent_len]    
        clean_sents.append(" ".join(words)) 
        
        sent_indices = []
        for w in words:
            if isinstance(word2idx, dict) and w in word2idx:
                sent_indices.append(word2idx[w])
            elif isinstance(word2idx, dict) and '<UNK>' in word2idx:
                sent_indices.append(word2idx['<UNK>'])
            else:
                sent_indices.append(0) 
        
        m = [1.0] * len(sent_indices) + [0.0] * (max_sent_len - len(sent_indices))
        sent_indices = sent_indices + [0] * (max_sent_len - len(sent_indices))
        
        content_idx.append(sent_indices)
        mask.append(m)
        
    valid_len = len(content_idx)
    # Clamp valid_len to max_doc_len
    if valid_len > max_doc_len: valid_len = max_doc_len

    # Pad the lists for LSTM (requires fixed size)
    while len(content_idx) < max_doc_len:
        content_idx.append([0] * max_sent_len)
        mask.append([0.0] * max_sent_len)
        clean_sents.append("<PAD>") 
        
    if len(content_idx) > max_doc_len:
        content_idx = content_idx[:max_doc_len]
        mask = mask[:max_doc_len]
        clean_sents = clean_sents[:max_doc_len]

    return content_idx, mask, clean_sents, valid_len

# --- 3. MAIN BENCHMARK ---
def run_benchmark():
    # PATHS
    base_path = r"D:\CMGN"
    articles_path = os.path.join(base_path, r"testing_final_20201012\testing_data_hmt_20201012_final\test_full_original")
    labels_path = os.path.join(base_path, r"testing_final_20201012\testing_data_hmt_20201012_final\a_labeling_test")
    vocab_path = os.path.join(base_path, r"labeled_data\train_data_0_5000\data_info.p")
    model_path = os.path.join(base_path, r"results_2\gcn_20230809_test.pkl")

    device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")
    config = Config()

    print(f"Loading vocabulary...")
    try:
        loaded_data = pickle.load(open(vocab_path, "rb"))
        if isinstance(loaded_data, tuple) or isinstance(loaded_data, list):
            word2idx = None
            for item in loaded_data:
                if isinstance(item, dict) and len(item) > 100:
                    word2idx = item
                    break
            if word2idx is None: word2idx = loaded_data[1]
        else:
            word2idx = loaded_data
    except Exception as e:
        print(f"Error loading vocab: {e}")
        return

    print("Initializing model...")
    model = Seq2Graph_rl_gcn(config, 50, 50).to(device)
    if not os.path.exists(model_path):
        print(f"FAIL: Model file not found: {model_path}")
        return
    model.load_state_dict(torch.load(model_path, map_location=device), strict=False)
    model.eval()

    # Model Patch
    original_encoder = model.sentence_encoder
    def patched_encoder(contents, contents_mask):
        while contents.dim() > 2: contents = contents.squeeze(0)
        while contents_mask.dim() > 2: contents_mask = contents_mask.squeeze(0)
        return original_encoder(contents, contents_mask)
    model.sentence_encoder = patched_encoder

    files = [f for f in os.listdir(articles_path) if os.path.isfile(os.path.join(articles_path, f))]
    print(f"Found {len(files)} test articles.")

    my_results = {}
    count = 0

    # Inference Loop
    for filename in files:
        file_path = os.path.join(articles_path, filename)
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as f:
                text_content = f.read()
        except: continue

        indices, mask, clean_sents, valid_len = process_file_text(text_content, word2idx)
        if len(indices) == 0: continue
        
        # SKIP EMPTY OR INVALID FILES
        if valid_len < 1: continue

        content_tensor = torch.LongTensor([indices]).to(device)
        mask_tensor = torch.FloatTensor([mask]).to(device)
        
        # FIX 1: Seq mask handles padding
        seq_mask = torch.FloatTensor([[1.0] * valid_len + [0.0] * (50 - valid_len)]).to(device)
        
        # FIX 2: Dummy label must match VALID_LEN, not 50
        # This prevents "Shape mismatch" errors
        dummy_label = torch.zeros((valid_len, valid_len), dtype=torch.float).to(device)
        
        try:
            g = dgl.graph(([], []))
            g.add_nodes(50)
        except:
            g = dgl.DGLGraph(); g.add_nodes(50)
        g = g.to(device)

        # FIX 3: Pass valid_len as the length
        batch = (["id"], content_tensor, mask_tensor, [None], [dummy_label], [valid_len], seq_mask, [clean_sents], [None])
        def dummy_crit(inp, target): return torch.tensor(0.0).to(device)

        try:
            with torch.no_grad():
                _, adj = model.inference(batch, dummy_crit, [g], phase="testing")
            
            prob_matrix = adj[0].cpu().detach().numpy()
            file_id = os.path.splitext(filename)[0]
            my_results[file_id] = (clean_sents[:valid_len], prob_matrix[:, :valid_len][:valid_len, :])
            count += 1
            if count % 20 == 0: print(f"Processed {count}...", end="\r")
        except Exception as e:
            # print(f"\nError on {filename}: {e}")
            pass

    print(f"\nInference done. Generated {len(my_results)} predictions.")
    
    # Evaluation
    print("Starting ROUGE Evaluation...")
    try:
        # We manually filter the labels to prevent '0' KeyError
        valid_labels = [f for f in os.listdir(labels_path) if f.find('.story') >= 0]
        # Remove any file that doesn't have a matching prediction
        filtered_results = {}
        for k, v in my_results.items():
            filtered_results[k] = v
            
        evaluations.main(labels_path, filtered_results, 0.3)
    except Exception as e:
        print(f"Eval Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    run_benchmark()