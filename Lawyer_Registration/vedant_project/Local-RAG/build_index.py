# build_index.py

import re
import chromadb
from pathlib import Path
from PyPDF2 import PdfReader
from transformers import AutoTokenizer, AutoModel
import torch

def extract_text_from_pdf(pdf_path):
    """Extract text from a PDF file."""
    reader = PdfReader(pdf_path)
    text = ""
    for page in reader.pages:
        text += page.extract_text() + "\n"
    return text


def chunk_legal_text(text, max_tokens=500, overlap=50):
    """
    Splits text into chunks by legal sections, 
    then applies token-based chunking with overlap.
    """

    # Regex to detect "Section 3.", "3. ", etc.
    sections = re.split(r'(Section\s+\d+[A-Za-z]*\.*)', text)
    
    chunks = []
    for i in range(1, len(sections), 2):
        section_title = sections[i].strip()
        section_body = sections[i+1].strip() if i+1 < len(sections) else ""
        section_text = f"{section_title} {section_body}"

        # Split section into sentences to avoid cutting mid-sentence
        sentences = re.split(r'(?<=[.!?]) +', section_text)

        current_chunk = []
        current_len = 0

        for sentence in sentences:
            token_len = len(sentence.split())

            if current_len + token_len > max_tokens:
                # Save chunk
                chunk_text = " ".join(current_chunk)
                chunks.append(chunk_text)

                # Start new chunk with overlap
                overlap_sentences = current_chunk[-overlap:] if overlap < len(current_chunk) else current_chunk
                current_chunk = overlap_sentences + [sentence]
                current_len = sum(len(s.split()) for s in current_chunk)
            else:
                current_chunk.append(sentence)
                current_len += token_len

        if current_chunk:
            chunks.append(" ".join(current_chunk))

    # If no sections found, split by paragraphs
    if not chunks:
        paragraphs = text.split('\n\n')
        current_chunk = []
        current_len = 0
        
        for para in paragraphs:
            para = para.strip()
            if not para:
                continue
            token_len = len(para.split())
            
            if current_len + token_len > max_tokens:
                chunk_text = " ".join(current_chunk)
                chunks.append(chunk_text)
                current_chunk = [para]
                current_len = token_len
            else:
                current_chunk.append(para)
                current_len += token_len
        
        if current_chunk:
            chunks.append(" ".join(current_chunk))

    return chunks


class InLegalBERTEmbedder:
    """Wrapper for InLegalBERT model to generate embeddings."""
    
    def __init__(self, model_name="law-ai/InLegalBERT"):
        print(f"Loading InLegalBERT model: {model_name}...")
        self.tokenizer = AutoTokenizer.from_pretrained(model_name)
        self.model = AutoModel.from_pretrained(model_name)
        self.model.eval()
        
        # Use GPU if available
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model.to(self.device)
        print(f"Model loaded on device: {self.device}")
    
    def encode(self, texts, batch_size=8):
        """Generate embeddings for a list of texts."""
        embeddings = []
        
        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]
            
            # Tokenize
            encoded = self.tokenizer(
                batch,
                padding=True,
                truncation=True,
                max_length=512,
                return_tensors="pt"
            ).to(self.device)
            
            # Generate embeddings
            with torch.no_grad():
                outputs = self.model(**encoded)
                # Use mean pooling of the last hidden state
                batch_embeddings = outputs.last_hidden_state.mean(dim=1).cpu().numpy()
            
            embeddings.extend(batch_embeddings)
            
            if (i // batch_size + 1) % 10 == 0:
                print(f"Processed {i + len(batch)}/{len(texts)} chunks...")
        
        return embeddings


def build_index(bare_acts_folder="Bare Acts", persist_directory="bare_acts_index"):
    """Build index for all PDFs in the Bare Acts folder."""
    
    bare_acts_path = Path(bare_acts_folder)
    if not bare_acts_path.exists():
        raise ValueError(f"Folder '{bare_acts_folder}' not found!")
    
    # Find all PDF files
    pdf_files = list(bare_acts_path.glob("*.pdf"))
    if not pdf_files:
        raise ValueError(f"No PDF files found in '{bare_acts_folder}' folder!")
    
    print(f"Found {len(pdf_files)} PDF files:")
    for pdf in pdf_files:
        print(f"  - {pdf.name}")
    
    # Initialize InLegalBERT embedder
    embedder = InLegalBERTEmbedder()
    
    # Initialize ChromaDB
    print(f"\nInitializing ChromaDB at: {persist_directory}")
    client = chromadb.PersistentClient(path=persist_directory)
    collection = client.get_or_create_collection("bare_acts_collection")
    
    # Clear existing collection if rebuilding
    collection = client.get_or_create_collection("bare_acts_collection")
    
    all_chunks = []
    all_metadatas = []
    chunk_counter = 0
    
    # Process each PDF
    for pdf_path in pdf_files:
        act_name = pdf_path.stem  # Get filename without extension
        print(f"\n{'='*70}")
        print(f"Processing: {act_name}")
        print(f"{'='*70}")
        
        print("Extracting text...")
        text = extract_text_from_pdf(str(pdf_path))
        print(f"Extracted {len(text)} characters")
        
        print("Chunking text...")
        chunks = chunk_legal_text(text)
        print(f"Created {len(chunks)} chunks")
        
        # Prepare metadata for each chunk
        for i, chunk in enumerate(chunks):
            all_chunks.append(chunk)
            all_metadatas.append({
                "act_name": act_name,
                "chunk_id": chunk_counter,
                "chunk_index": i,
                "file_name": pdf_path.name
            })
            chunk_counter += 1
    
    print(f"\n{'='*70}")
    print(f"Total chunks across all acts: {len(all_chunks)}")
    print(f"{'='*70}")
    
    # Generate embeddings in batches
    print("\nGenerating embeddings using InLegalBERT...")
    embeddings = embedder.encode(all_chunks)
    
    # Convert to list format for ChromaDB
    embeddings_list = [emb.tolist() for emb in embeddings]
    
    # Store in ChromaDB
    print("\nStoring in ChromaDB...")
    batch_size = 100
    for i in range(0, len(all_chunks), batch_size):
        batch_chunks = all_chunks[i:i + batch_size]
        batch_embeddings = embeddings_list[i:i + batch_size]
        batch_metadatas = all_metadatas[i:i + batch_size]
        batch_ids = [f"chunk_{j}" for j in range(i, min(i + batch_size, len(all_chunks)))]
        
        collection.add(
            ids=batch_ids,
            embeddings=batch_embeddings,
            documents=batch_chunks,
            metadatas=batch_metadatas
        )
        
        if (i // batch_size + 1) % 10 == 0:
            print(f"Stored {min(i + batch_size, len(all_chunks))}/{len(all_chunks)} chunks...")
    
    print(f"\n{'='*70}")
    print("Index built successfully!")
    print(f"Total documents indexed: {len(all_chunks)}")
    print(f"Index location: {persist_directory}")
    print(f"{'='*70}")


if __name__ == "__main__":
    build_index()
