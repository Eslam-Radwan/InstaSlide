# feature_builder.py
import numpy as np
import spacy
from sentence_transformers import SentenceTransformer

# Load models ONCE
nlp = spacy.load("en_core_web_sm")
transformer = SentenceTransformer("all-MiniLM-L6-v2")

# ---------- sentence length ----------
def sentence_length(sentence, max_len=50):
    return len(sentence.split()) / max_len

# ---------- POS counts ----------
def pos_counts(sentence):
    doc = nlp(sentence)
    counts = {"NOUN":0, "VERB":0, "ADJ":0, "ADV":0}
    for token in doc:
        if token.pos_ in counts:
            counts[token.pos_] += 1
    total = sum(counts.values()) + 1e-6
    return np.array([
        counts["NOUN"]/total,
        counts["VERB"]/total,
        counts["ADJ"]/total,
        counts["ADV"]/total
    ])

# ---------- full feature ----------
def build_sentence_feature(sentence, tfidf_vec):
    emb = transformer.encode(sentence)          # (384,)
    length = sentence_length(sentence)           # (1,)
    pos = pos_counts(sentence)                   # (4,)
    return np.concatenate([emb, [length], pos, tfidf_vec])
