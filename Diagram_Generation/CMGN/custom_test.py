import torch
import pickle
import networkx as nx
import matplotlib.pyplot as plt
import os
import sys
import re
import dgl
import numpy as np

# --- IMPORT HELPERS ---
try:
    from model_rl_gcn import Seq2Graph_rl_gcn
    
    # CHANGE THIS LINE: Import from your specific file
    from mind_map_generation import my_generate_mindmap
    
except ImportError as e:
    print(f"ERROR: Missing file. {e}")
    sys.exit()

from model_rl_gcn import Seq2Graph_rl_gcn 

# --- 1. CONFIGURATION ---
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

# --- 2. TEXT PROCESSOR ---
def process_custom_text(text, word2idx, max_sent_len=50, max_doc_len=50):
    text = text.replace("\n", " ").strip()
    raw_sents = re.split(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?|\!)\s', text)
    
    content_idx = []
    mask = []
    clean_sents = []
    
    print(f"\nProcessing {len(raw_sents)} sentences...")
    
    for sent in raw_sents:
        if len(sent.strip()) < 2: continue
        
        words = re.findall(r"[\w']+|[.,!?;]", sent.lower())
        if len(words) > max_sent_len: words = words[:max_sent_len]    
        clean_sents.append(words)
        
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
        
    while len(content_idx) < max_doc_len:
        dummy_sent = [0] * max_sent_len
        dummy_mask = [0.0] * max_sent_len
        content_idx.append(dummy_sent)
        mask.append(dummy_mask)
        clean_sents.append(["<PAD>"]) 
        
    if len(content_idx) > max_doc_len:
        content_idx = content_idx[:max_doc_len]
        mask = mask[:max_doc_len]
        clean_sents = clean_sents[:max_doc_len]

    return content_idx, mask, clean_sents

# --- 3. LOAD CUSTOM DATA ---
def load_custom_input():
    # ==========================================
    # PASTE YOUR TEXT HERE
    # ==========================================
    my_input_text = """
       There are several different programming techniques and paradigms used in software development. 
    One foundational programming is unstructured programming, which involves writing small and simple programs. 
    Another technique is procedural programming, which organizes blocks of code into procedures or functions within the main program. 
    To improve organization, developers use modular programming, where procedures of a common functionality are grouped together into separate modules. 
    Alternatively, object-oriented programming is a model organized around data and objects rather than logic and actions. 
    Finally, logic programming represents a declarative style where the programmer specifies what to compute, such as in Prolog and Haskell.
    """
    # ==========================================

    vocab_path = "labeled_data/train_data_0_5000/data_info.p"
    print(f"Loading vocabulary from {vocab_path}...")
    
    if not os.path.exists(vocab_path):
        print("CRITICAL ERROR: 'data_info.p' not found!")
        sys.exit()
        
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
        print(f"-> Vocabulary loaded! Size: {len(word2idx)}")
    except Exception as e:
        print(f"Error unpacking pickle: {e}")
        sys.exit()
    
    indices, sent_mask, clean_sents = process_custom_text(my_input_text, word2idx)
    
    try:
        g = dgl.graph(([], []))
        g.add_nodes(len(clean_sents))
    except:
        g = dgl.DGLGraph()
        g.add_nodes(len(clean_sents))
    
    return indices, sent_mask, clean_sents, g

# --- 4. VISUALIZATION ---
def draw_mind_map(pairs, output_file="mind_map_result.png"):
    G = nx.DiGraph() 
    print("\n" + "="*40)
    print(" GENERATED MIND MAP STRUCTURE")
    print("="*40)
    
    if len(pairs) == 0:
        print("Model predicted no connections.")
        return

    for parent_tokens, child_tokens in pairs:
        # Check if tokens are list (expected) or string (if rake returns string)
        if isinstance(parent_tokens, list):
            if "<PAD>" in parent_tokens: continue
            p_text = " ".join(parent_tokens) if len(parent_tokens) > 0 else "ROOT"
        else:
            p_text = str(parent_tokens)

        if isinstance(child_tokens, list):
            if "<PAD>" in child_tokens: continue
            c_text = " ".join(child_tokens) if len(child_tokens) > 0 else "ROOT"
        else:
            c_text = str(child_tokens)
        
        p_label = " ".join(p_text.split()[:4]) + "..." if len(p_text.split()) > 4 else p_text
        c_label = " ".join(c_text.split()[:4]) + "..." if len(c_text.split()) > 4 else c_text
        
        print(f"[{p_text}]  --->  [{c_text}]")
        G.add_edge(p_label, c_label)

    plt.figure(figsize=(12, 10))
    pos = nx.spring_layout(G, k=0.9, seed=42) 
    nx.draw(G, pos, with_labels=True, node_size=4500, node_color="#90EE90", 
            font_size=8, font_weight="bold", arrows=True, edge_color="#555555", width=1.5, alpha=0.95)
    plt.title("Custom Generated Mind Map", fontsize=16)
    plt.savefig(output_file, dpi=300)
    print(f"\n[SUCCESS] Image saved to: {output_file}")
    plt.show()


# --- 1. SETUP & IMPORTS ---
try:
    from model_rl_gcn import Seq2Graph_rl_gcn
    # We import the generator from your fixed evaluations.py
    from evaluations import my_generate_mindmap
except ImportError as e:
    print(f"ERROR: Missing file. {e}")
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

# --- 2. TEXT PROCESSOR ---
def process_custom_text(text, word2idx, max_sent_len=50, max_doc_len=50):
    text = text.replace("\n", " ").strip()
    # Split by sentence delimiters
    raw_sents = re.split(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?|\!)\s', text)
    
    content_idx = []
    mask = []
    clean_sents = []
    
    # print(f"DEBUG: Found {len(raw_sents)} raw sentences.")
    
    for sent in raw_sents:
        if len(sent.strip()) < 2: continue
        
        words = re.findall(r"[\w']+|[.,!?;]", sent.lower())
        if len(words) > max_sent_len: words = words[:max_sent_len]    
        
        # Store as LIST OF WORDS (required for later)
        clean_sents.append(words)
        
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
    if valid_len > max_doc_len: valid_len = max_doc_len

    while len(content_idx) < max_doc_len:
        content_idx.append([0] * max_sent_len)
        mask.append([0.0] * max_sent_len)
        clean_sents.append(["<PAD>"]) 
        
    if len(content_idx) > max_doc_len:
        content_idx = content_idx[:max_doc_len]
        mask = mask[:max_doc_len]
        clean_sents = clean_sents[:max_doc_len]

    return content_idx, mask, clean_sents, valid_len

# --- 3. INPUT LOADER ---
def load_custom_input():
    # === YOUR INPUT TEXT ===
    my_input_text = """
    There are several different programming techniques used in software development. 
    One of these programming techniques is unstructured programming, which involves writing simple programs. 
    Another programming technique is procedural programming, which organizes blocks of code into functions. 
    To improve this ,modular programming technique is used to group separate modules. 
    Alternatively, the object-oriented programming technique is a model organized around data and objects. 
    Finally, the logic programming technique represents a declarative style.
    """
    # =======================

    # Use absolute path for safety
    vocab_path = r"D:\CMGN\labeled_data\train_data_0_5000\data_info.p"
    print(f"Loading vocabulary...")
    
    if not os.path.exists(vocab_path):
        print("CRITICAL ERROR: 'data_info.p' not found!")
        sys.exit()
        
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
        sys.exit()
    
    indices, sent_mask, clean_sents, valid_len = process_custom_text(my_input_text, word2idx)
    
    try:
        g = dgl.graph(([], []))
        g.add_nodes(50) # Standardize to 50 nodes
    except:
        g = dgl.DGLGraph()
        g.add_nodes(50)
    
    return indices, sent_mask, clean_sents, g, valid_len

# --- 4. DRAWING ---
def draw_mind_map(pairs, output_file="mind_map_result.png"):
    G = nx.DiGraph() 
    print("\n" + "="*40)
    print(" GENERATED MIND MAP STRUCTURE")
    print("="*40)
    
    if len(pairs) == 0:
        print("Model predicted no connections (Try lowering threshold).")
        return

    for parent_tokens, child_tokens in pairs:
        # Handle list vs string
        if isinstance(parent_tokens, list):
            if "<PAD>" in parent_tokens: continue
            p_text = " ".join(parent_tokens)
        else:
            p_text = str(parent_tokens)

        if isinstance(child_tokens, list):
            if "<PAD>" in child_tokens: continue
            c_text = " ".join(child_tokens)
        else:
            c_text = str(child_tokens)
        
        # Truncate for display
        p_label = " ".join(p_text.split()[:4]) + "..." if len(p_text.split()) > 4 else p_text
        c_label = " ".join(c_text.split()[:4]) + "..." if len(c_text.split()) > 4 else c_text
        
        print(f"[{p_label}]  --->  [{c_label}]")
        G.add_edge(p_label, c_label)

    plt.figure(figsize=(12, 10))
    pos = nx.spring_layout(G, k=0.9, seed=42) 
    nx.draw(G, pos, with_labels=True, node_size=3000, node_color="#ADD8E6", 
            font_size=9, font_weight="bold", arrows=True, edge_color="#555555", width=1.5, alpha=0.9)
    plt.title("Generated Mind Map", fontsize=16)
    plt.savefig(output_file, dpi=300)
    print(f"\n[SUCCESS] Image saved to: {output_file}")
    plt.show()

# --- 5. RUN ---
def run():
    device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")
    config = Config()
    
    indices, sent_mask, clean_sents, graph, valid_len = load_custom_input()
    graph = graph.to(device)

    print("Initializing model...")
    model = Seq2Graph_rl_gcn(config, 50, 50).to(device) 
    
    # Path to your weights
    model_path = r"D:\CMGN\results_2\gcn_20230809_test.pkl"
    
    if not os.path.exists(model_path):
        print(f"ERROR: Weights file not found: {model_path}")
        return
    model.load_state_dict(torch.load(model_path, map_location=device), strict=False)
    model.eval()
    
    # Patch Encoder
    original_encoder = model.sentence_encoder
    def patched_encoder(contents, contents_mask):
        while contents.dim() > 2: contents = contents.squeeze(0)
        while contents_mask.dim() > 2: contents_mask = contents_mask.squeeze(0)
        return original_encoder(contents, contents_mask)
    model.sentence_encoder = patched_encoder

    print("Preparing Tensors...")
    content_tensor = torch.LongTensor([indices]).to(device)   # Add batch dim
    mask_tensor = torch.FloatTensor([sent_mask]).to(device)   # Add batch dim
    
    # Correct Seq Mask
    seq_mask_list = [1.0] * valid_len + [0.0] * (50 - valid_len)
    seq_mask = torch.FloatTensor([seq_mask_list]).to(device)

    # Correct Dummy Label (Matches valid_len to avoid crash)
    dummy_label = torch.zeros((valid_len, valid_len), dtype=torch.float).to(device)

    # --- THE FIXED BATCH STRUCTURE ---
    batch = (
        ["custom_id"],      # 0
        content_tensor,     # 1
        mask_tensor,        # 2
        [None],             # 3 (Abstract)
        [dummy_label],      # 4 (Label - THE MATRIX GOES HERE)
        [valid_len],        # 5 (Length - THE INTEGER GOES HERE)
        seq_mask,           # 6
        [clean_sents],      # 7
        [None]              # 8
    )
    
    maps = [graph]
    def dummy_crit(inp, target): return torch.tensor(0.0).to(device)

    print("Running Inference...")
    try:
        with torch.no_grad():
            _, adj = model.inference(batch, dummy_crit, maps, phase="testing")
        
        prob_matrix = adj[0].cpu().detach().numpy()
        print("-> Success! Building Tree...")
        
        # Convert list-of-words back to sentences for the generator
        real_text_sents = [] 
        for s in clean_sents:
            if s[0] != "<PAD>": 
                real_text_sents.append(" ".join(s))
        
        real_prob_matrix = prob_matrix[:, :valid_len][:valid_len, :]
        
        force_star_graph = True  # Set to False if you want deep branches!
        if force_star_graph:
            for i in range(1, valid_len):
                real_prob_matrix[0, i] = 100.0  
                real_prob_matrix[i, 0] = 100.0  
                for j in range(1, valid_len):
                    if i != j:
                        real_prob_matrix[i, j] = -100.0

        # Generate Mind Map
        # Note: We use a low threshold (0.2) and small length limit (3) for custom text
        pairs, word_pairs = my_generate_mindmap(real_text_sents, real_prob_matrix, 15, 0.2, 3)
        
        draw_mind_map(word_pairs)

    except Exception as e:
        print(f"-> Failed: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    run()