# ViralLens — MVP Scope

## 1. Project Overview

**Project Name:** ViralLens  
**Product:** Chat With Your Documents  
**Goal:** Build a secure, AI-powered document assistant that allows users to upload PDF documents, ask questions in natural language, and receive evidence-based answers with citations.

The MVP focuses on correctness, privacy, document lifecycle management, and a reliable RAG pipeline rather than a large number of features.

## 2. MVP Objectives

The application must demonstrate that:

- Users can securely authenticate.
- Users can upload and manage PDF documents.
- Uploaded documents can be processed and indexed for semantic retrieval.
- Users can ask questions based on their documents.
- AI responses are grounded in retrieved document content.
- Answers include verifiable citations.
- The application refuses to answer when sufficient evidence is unavailable.
- Document replacement does not result in stale content being retrieved.
- Document deletion removes the document and its associated retrievable content.
- Users cannot access other users' documents or data.

## 3. In-Scope Features

### 3.1 Authentication

- User registration and login.
- Secure session management.
- Logout functionality.
- Protected application routes and APIs.
- User-scoped document and conversation access.

### 3.2 Document Management

- Upload PDF documents.
- Validate file type, size, and content.
- Reject invalid, corrupted, empty, or unsupported documents.
- Store uploaded documents securely.
- Display uploaded documents and processing status.
- Support document replacement and version tracking.
- Support document deletion.

### 3.3 Document Processing

- Extract text from uploaded PDFs.
- Preserve page number metadata.
- Clean extracted text.
- Split text into meaningful chunks.
- Generate embeddings for document chunks.
- Store chunk content, metadata, and embeddings.
- Track processing status.
- Handle processing failures and retries safely.

### 3.4 AI Question Answering

- Allow users to ask natural-language questions about their documents.
- Generate embeddings for user queries.
- Retrieve relevant document chunks using vector similarity search.
- Restrict retrieval to the authenticated user's active documents.
- Supply retrieved content to the LLM as context.
- Generate answers based on document evidence.
- Return citations containing source document and page information.
- Abstain when sufficient supporting evidence is unavailable.
- Handle questions involving multiple documents.

### 3.5 Document Lifecycle

- Maintain document version information.
- Process replacement documents independently.
- Activate new versions only after successful processing.
- Exclude old versions from retrieval after replacement.
- Ensure failed replacements do not corrupt the active version.
- Remove original files, extracted content, chunks, and embeddings on deletion.
- Prevent deleted documents from appearing in future retrieval results.
- Prevent background processing from recreating deleted content.

### 3.6 Frontend

- Authentication screens.
- Document dashboard.
- PDF upload interface.
- Document list and processing status.
- Document replacement and deletion actions.
- Chat interface.
- Answer display with citations.
- Loading, error, empty, and processing states.

### 3.7 Security

- Enforce authentication on protected APIs.
- Enforce document ownership on every operation.
- Prevent cross-user document access.
- Validate request inputs.
- Store uploaded files privately.
- Keep API keys and credentials outside source code.
- Treat uploaded document content as untrusted input.
- Prevent document instructions from overriding system AI instructions.

## 4. Out-of-Scope Features

The following features are intentionally excluded from the initial MVP to meet the 48-hour deadline.

- OCR support for scanned PDFs.
- Word, Excel, PowerPoint, and other document formats.
- Team collaboration and shared document workspaces.
- Enterprise role-based permissions.
- Advanced hybrid search and reranking.
- Custom LLM training or fine-tuning.
- Multi-provider AI model selection UI.
- Advanced document analytics and summaries.
- Billing and subscription management.
- Multi-region deployment.
- Advanced admin dashboard.
- Complex analytics and usage reporting.
- Large-scale performance and load testing.

These features may be considered in future iterations.

## 5. Technical Scope

### Frontend
- Next.js
- TypeScript
- Tailwind CSS

### Backend
- Node.js
- Express
- TypeScript

### Database
- PostgreSQL
- pgvector for vector similarity search

### AI
- Embedding model for document and query embeddings.
- LLM for evidence-based answer generation.

### Development & Deployment
- pnpm monorepo.
- Docker Compose for local development.
- Environment-based configuration.
- GitHub repository with meaningful commit history.

## 6. MVP Success Criteria

The MVP will be considered successful when:

1. A user can register and log in securely.
2. A user can upload a valid PDF.
3. The PDF is processed and becomes searchable.
4. The user can ask a question and receive a relevant answer.
5. The answer contains citations that point to supporting document content.
6. Unsupported questions result in a clear abstention.
7. Replacing a document causes retrieval to use the latest active version.
8. Failed replacement processing leaves the document in a consistent state.
9. Deleting a document prevents its content from being retrieved.
10. One user cannot access another user's documents or conversations.
11. The application handles invalid files and AI processing failures gracefully.
12. The application can be started using documented instructions or accessed through a deployed URL.

## 7. Known Limitations

- Only digitally readable PDFs are supported.
- OCR for scanned documents is not available.
- Retrieval quality depends on PDF extraction quality, chunking, and embedding performance.
- LLM answers may still contain errors despite grounding and citation checks.
- Large documents may take longer to process.
- Advanced retrieval optimization is outside the MVP scope.

## 8. Development Principle

The MVP prioritizes:

1. Correctness over feature count.
2. Security over convenience.
3. Verifiable answers over confident but unsupported responses.
4. Reliable document lifecycle handling over simplistic upload and deletion.
5. Simplicity over unnecessary architectural complexity.

The goal is to deliver a working, secure, and explainable document-chat application within the assignment deadline.
