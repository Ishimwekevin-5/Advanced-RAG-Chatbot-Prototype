export interface Document {
  id: string;
  name: string;
  content: string;
  tokens: number;
}

export class RAGEngine {
  private documents: Document[] = [];

  addDocument(doc: Document) {
    this.documents.push(doc);
  }

  getDocuments() {
    return this.documents;
  }

  removeDocument(id: string) {
    this.documents = this.documents.filter(d => d.id !== id);
  }

  // Simple keyword-based retrieval for the prototype
  retrieve(query: string, k: number = 3): string {
    const queryWords = query.toLowerCase().split(/\s+/);
    
    const scoredDocs = this.documents.map(doc => {
      let score = 0;
      const contentLower = doc.content.toLowerCase();
      queryWords.forEach(word => {
        if (contentLower.includes(word)) score++;
      });
      return { doc, score };
    });

    return scoredDocs
      .sort((a, b) => b.score - a.score)
      .slice(0, k)
      .map(sd => sd.doc.content)
      .join("\n\n---\n\n");
  }

  clear() {
    this.documents = [];
  }
}

export const ragEngine = new RAGEngine();
