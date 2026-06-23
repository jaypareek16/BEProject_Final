from flask import Flask, request, jsonify, Response, send_from_directory
from flask_cors import CORS
import json
import re
import os
from bare_acts_chatbot import (
    rag_fusion_retrieve,
    get_act_names,
    build_context,
    build_prompt,
    GEN_MODEL,
    TEMPERATURE,
    TOP_K
)
import requests
from embedder import BareActsEmbedder

app = Flask(__name__, static_folder='.')
CORS(app)

# Initialize embedder once
embedder = BareActsEmbedder()

def extract_sources_from_response(response_text: str) -> list:
    """Extract source citations from the response text."""
    sources = []
    seen = set()
    
    # Pattern 1: Source X | Act: Y | chunk_id=Z
    pattern1 = r'Source\s+(\d+).*?Act:\s*([^;|\]]+).*?chunk_id=(\d+)'
    matches1 = re.findall(pattern1, response_text, re.IGNORECASE)
    
    # Pattern 2: (see Source X; Act: Y; chunk_id=Z)
    pattern2 = r'\(see\s+Source\s+(\d+)[^)]*Act:\s*([^;)]+)[^)]*chunk_id=(\d+)\)'
    matches2 = re.findall(pattern2, response_text, re.IGNORECASE)
    
    all_matches = matches1 + matches2
    
    for match in all_matches:
        source_num, act_name, chunk_id = match
        act_name = act_name.strip().rstrip('.,;')
        key = (source_num.strip(), act_name)
        
        if key not in seen:
            seen.add(key)
            sources.append({
                'source_number': source_num.strip(),
                'act_name': act_name
            })
    
    return sources

def stream_ollama_response(model: str, prompt: str, temperature: float = TEMPERATURE):
    """Stream response from Ollama and yield JSON chunks."""
    url = f"http://127.0.0.1:11434/api/generate"
    headers = {"Content-Type": "application/json"}
    payload = {
        "model": model,
        "prompt": prompt,
        "temperature": temperature,
        "stream": True,
    }

    try:
        with requests.post(url, headers=headers, data=json.dumps(payload), stream=True, timeout=600) as r:
            r.raise_for_status()
            for line in r.iter_lines(decode_unicode=True):
                if not line:
                    continue
                try:
                    msg = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if "response" in msg:
                    yield f"data: {json.dumps({'type': 'token', 'content': msg['response']})}\n\n"
                if msg.get("done"):
                    yield f"data: {json.dumps({'type': 'done'})}\n\n"
                    break
    except requests.exceptions.RequestException as e:
        error_msg = f"Could not reach Ollama: {str(e)}. Make sure 'ollama serve' is running and the model '{model}' is available."
        yield f"data: {json.dumps({'type': 'error', 'content': error_msg})}\n\n"

@app.route('/api/chat', methods=['POST'])
def chat():
    try:
        data = request.json
        user_query = data.get('message', '').strip()
        
        if not user_query:
            return jsonify({'error': 'Message cannot be empty'}), 400
        
        # Retrieve documents using RAG-Fusion (silently, no printing)
        chunks, metas, avg_similarity = rag_fusion_retrieve(user_query, embedder, TOP_K, silent=True)
        
        if not chunks:
            return jsonify({
                'response': 'No results found in the index. Please ensure the index has been built.',
                'sources': [],
                'confidence': 0.0,
            })
        
        # Build context and prompt
        act_names = get_act_names(metas)
        ctx = build_context(chunks, metas)
        prompt = build_prompt(ctx, user_query, act_names)
        
        # Stream the response
        def generate():
            yield f"data: {json.dumps({'type': 'confidence', 'score': avg_similarity})}\n\n"
            full_response = ""
            error_occurred = False
            for chunk in stream_ollama_response(GEN_MODEL, prompt, TEMPERATURE):
                if chunk.startswith('data: '):
                    try:
                        data = json.loads(chunk[6:])
                        if data.get('type') == 'token':
                            full_response += data.get('content', '')
                            yield chunk
                        elif data.get('type') == 'done':
                            # Extract sources from the complete response
                            if not error_occurred:
                                sources = extract_sources_from_response(full_response)
                                yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"
                            yield chunk
                        elif data.get('type') == 'error':
                            error_occurred = True
                            yield chunk
                    except json.JSONDecodeError:
                        continue
            
            if not full_response and not error_occurred:
                yield f"data: {json.dumps({'type': 'error', 'content': 'No response received from the model.'})}\n\n"
        
        return Response(generate(), mimetype='text/event-stream')
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'})

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    if path in ['style.css', 'app.js']:
        return send_from_directory('.', path)
    return jsonify({'error': 'Not found'}), 404

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000, debug=False)

