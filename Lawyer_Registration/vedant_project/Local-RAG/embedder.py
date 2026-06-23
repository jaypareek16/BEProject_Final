import os

from sentence_transformers import SentenceTransformer

EMBEDDING_MODEL = os.environ.get("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
DEFAULT_ENCODE_BATCH_SIZE = int(os.environ.get("EMBEDDING_BATCH_SIZE", "64"))


class BareActsEmbedder:
    """Fast sentence-transformer embeddings for Bare Acts indexing and retrieval."""

    def __init__(self, model_name=None):
        self.model_name = model_name or EMBEDDING_MODEL
        self._model = None

    def _load(self):
        if self._model is None:
            print(f"Loading embedding model: {self.model_name}...")
            self._model = SentenceTransformer(self.model_name)
            print(f"Model loaded on device: {self._model.device}")
        return self._model

    def encode(self, texts, batch_size=None, show_progress=False):
        model = self._load()

        single = isinstance(texts, str)
        if single:
            texts = [texts]

        embeddings = model.encode(
            texts,
            batch_size=batch_size or DEFAULT_ENCODE_BATCH_SIZE,
            show_progress_bar=show_progress,
            convert_to_numpy=True,
        )

        if single:
            return embeddings[0].tolist()
        return [embedding.tolist() for embedding in embeddings]
