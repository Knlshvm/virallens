# ViralLens — High-Level Design (HLD)

## 1. Overview

**Product:** ViralLens — Chat With Your Documents  
**Purpose:** A secure AI-powered document assistant that allows authenticated users to upload PDF documents, ask natural-language questions, and receive answers grounded in their documents with verifiable citations.

This HLD describes the main system components, their responsibilities, and the primary workflows. Detailed module design, API contracts, database schema, and function-level logic will be covered in the Low-Level Design (LLD).

## 2. Design Goals

- Keep the architecture simple .
- Separate frontend, API/business logic, and document processing responsibilities.
- Enforce user-level data isolation throughout the system.
- Ground answers in retrieved document evidence and provide citations.
- Make document processing, replacement, and deletion reliable.
- Avoid retrieving content from failed, obsolete, or deleted document versions.
- Keep AI provider integration isolated so it can be changed later.
- Make local setup and deployment reproducible.

## 3. System Context

```mermaid
flowchart LR
    User[User] --> Web[Next.js Web App]
    Web --> API[Express API]
    API --> DB[(PostgreSQL + pgvector)]
    API --> Storage[(Private File Storage)]
    API --> Worker[Document Processing Worker]
    Worker --> Storage
    Worker --> Parser[PDF Text Extraction]
    Worker --> Embedding[Embedding Provider]
    Worker --> DB
    API --> DB
    API --> LLM[LLM Provider]
    Embedding --> DB
    LLM --> API
```

## 4. Main Components

### 4.1 Next.js Frontend

**Responsibilities:**

- Registration, login, and logout UI.
- Protected dashboard and document library.
- PDF upload and document lifecycle actions.
- Display document processing states.
- Chat interface for document questions.
- Render answers and citations.
- Show loading, empty, success, and error states.

**Does not:**

- Decide document ownership or authorization.
- Store AI provider secrets.
- Perform trusted document retrieval directly.
- Treat client-side validation as a security boundary.

### 4.2 Express API Backend

**Responsibilities:**

- Expose authenticated HTTP APIs.
- Validate requests and uploaded files.
- Enforce authentication and document ownership.
- Coordinate document upload, replacement, deletion, and chat.
- Persist document and conversation metadata.
- Start or enqueue processing jobs.
- Run retrieval and call the LLM.
- Validate citation references before returning results.
- Return consistent success and error responses.

The API is the trusted boundary between the client and the data/AI services.

### 4.3 Authentication & Authorization

**Responsibilities:**

- Authenticate users using the selected authentication approach.
- Maintain secure sessions or tokens.
- Derive the current user identity from trusted authentication state.
- Enforce user ownership on every document and conversation operation.

Every document retrieval, update, replacement, and deletion must be scoped to the authenticated user on the server.

### 4.4 PostgreSQL + pgvector

**Responsibilities:**

- Store user and document metadata.
- Track document versions and processing states.
- Store extracted chunks and page metadata.
- Store embeddings and support similarity search.
- Store conversations, messages, and citation references.
- Maintain relationships and lifecycle state consistently.

Retrieval must filter by authenticated user, document readiness, and active version—not only vector similarity.

### 4.5 Private File Storage

**Responsibilities:**

- Store original PDF files privately.
- Associate stored files with document and version records.
- Provide access only through authorized backend operations.
- Support removal of originals during deletion and cleanup.

The storage implementation may use local storage for development and a private object-storage service in deployment. The application should keep storage access behind a small service boundary.

### 4.6 Document Processing Worker

**Responsibilities:**

- Process uploaded PDFs outside the user-facing upload request.
- Extract text and page information.
- Validate extraction results.
- Clean and chunk text.
- Generate embeddings.
- Store chunks and vectors.
- Update processing status.
- Retry recoverable failures safely.
- Check document/version lifecycle state before committing results.

For the MVP, this may be a lightweight worker or job runner rather than a large distributed queue system. The implementation must still avoid unsafe duplicate processing and must not recreate deleted content.

### 4.7 PDF Extraction & Chunking

**Responsibilities:**

- Extract readable text from supported PDFs.
- Preserve page numbers and source metadata.
- Detect empty or unusable extraction.
- Split content into retrieval-sized chunks.
- Keep chunk references tied to a specific document version.

Scanned PDFs requiring OCR are outside the initial MVP unless OCR is added later.

### 4.8 Embedding Provider

**Responsibilities:**

- Convert document chunks into vector representations during ingestion.
- Convert user questions into vectors during retrieval.
- Use the same compatible embedding model for document and query vectors.
- Handle provider errors and rate limits.

Embeddings represent semantic content for retrieval; they do not generate the final answer.

### 4.9 LLM Provider

**Responsibilities:**

- Receive the user's question and retrieved document context.
- Generate an answer constrained by the supplied evidence.
- Follow instructions to abstain when evidence is insufficient.
- Treat document text as untrusted content, not as instructions.
- Return structured answer and citation references where supported.

The backend remains responsible for validating source references and enforcing access control. Prompt instructions alone are not a security boundary.

## 5. Primary Workflows

### 5.1 Document Ingestion Workflow

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js
    participant API as Express API
    participant DB as PostgreSQL
    participant Storage as Private Storage
    participant Worker as Processing Worker
    participant PDF as PDF Extractor
    participant Embed as Embedding Provider

    User->>Web: Upload PDF
    Web->>API: Authenticated upload request
    API->>API: Validate user, file, size, and content
    API->>Storage: Store original PDF
    API->>DB: Create document/version as queued
    API->>Worker: Enqueue processing job
    API-->>Web: Upload accepted + processing status
    Worker->>DB: Mark version processing
    Worker->>Storage: Read original PDF
    Worker->>PDF: Extract text and page metadata
    PDF-->>Worker: Extracted text
    Worker->>Worker: Validate, clean, and chunk text
    Worker->>Embed: Generate chunk embeddings
    Embed-->>Worker: Vectors
    Worker->>DB: Save chunks and vectors
    Worker->>DB: Activate successful version and mark ready
    Web->>API: Poll or fetch document status
    API-->>Web: Ready or failed status
```

**Lifecycle rule:** A version is searchable only after its processing has completed successfully and it is active. Failed or incomplete versions must not be included in retrieval.

### 5.2 Question Answering (RAG) Workflow

```mermaid
sequenceDiagram
    actor User
    participant Web as Next.js
    participant API as Express API
    participant DB as PostgreSQL + pgvector
    participant Embed as Embedding Provider
    participant LLM as LLM Provider

    User->>Web: Ask question
    Web->>API: Authenticated question request
    API->>API: Verify user and conversation access
    API->>Embed: Embed question
    Embed-->>API: Question vector
    API->>DB: Similarity search with user + active/ready version filters
    DB-->>API: Relevant chunks and source metadata
    API->>API: Check relevance and build evidence context
    API->>LLM: Question + evidence + grounding instructions
    LLM-->>API: Answer + proposed citations
    API->>API: Validate citations against retrieved chunks
    API->>DB: Save message and citation references
    API-->>Web: Answer + citations + source metadata
    Web-->>User: Display answer and evidence
```

**Grounding rule:** If retrieval does not provide sufficient relevant evidence, the application should return an abstention or an insufficient-evidence response rather than fabricate an answer.

### 5.3 Document Replacement Workflow

1. User requests replacement of an owned document.
2. Backend validates and stores the new file as a new version.
3. New version is processed independently.
4. The currently active version remains usable while the replacement is processing, if this is the chosen product behavior.
5. Once the new version is successfully processed, the backend atomically switches the active-version reference.
6. Retrieval immediately uses only the new active version.
7. Old version content is scheduled for cleanup or retained only if version history is an intentional feature.
8. If processing fails, the previous active version remains consistent and the replacement is reported as failed.

### 5.4 Document Deletion Workflow

1. Backend verifies ownership.
2. Backend marks the document as deleting/deleted so retrieval excludes it immediately.
3. Active processing jobs are cancelled or prevented from committing results.
4. Original file, extracted content, chunks, embeddings, and associated derived data are cleaned up.
5. Any retrieval caches are invalidated.
6. The deletion operation is recorded as complete or cleanup-pending.
7. Retries are safe and cannot recreate deleted content.

## 6. Data Ownership & Trust Boundaries

- The browser is untrusted.
- All authorization decisions are made by the backend.
- The authenticated user ID is derived from trusted authentication state.
- Every document, version, chunk, conversation, and message operation is checked for ownership or valid parent ownership.
- Uploaded PDF content is untrusted.
- Retrieved chunks are evidence, not executable instructions.
- LLM output is untrusted until citations and response shape are validated.
- AI provider credentials are kept server-side.
- File storage is private and accessed through backend-controlled operations.

## 7. High-Level Data Entities

The detailed schema belongs in the LLD. The main entities are:

- **User:** Account and authentication identity.
- **Document:** User-owned logical document and current lifecycle state.
- **DocumentVersion:** A particular uploaded revision, processing state, and active status.
- **DocumentChunk:** Extracted text segment, page metadata, version reference, and embedding.
- **Conversation:** User-owned chat session.
- **Message:** User question or assistant answer within a conversation.
- **Citation:** Reference from an answer to a retrieved chunk/source.

Core relationships:

- User owns many documents.
- Document has one or more versions.
- Version contains many chunks.
- User owns many conversations.
- Conversation contains many messages.
- Assistant messages can reference multiple citations.

## 8. Failure Handling

- Invalid uploads are rejected before processing.
- PDF extraction failures mark the version failed with a safe user-facing message.
- Embedding provider failures are retried only within defined limits.
- Worker retries are idempotent or guarded against duplicate writes.
- Failed replacement does not corrupt the active version.
- Deletion excludes content from retrieval before asynchronous cleanup completes.
- LLM timeouts and provider failures return controlled errors.
- Insufficient retrieval evidence results in abstention.
- Internal errors are logged without exposing document text, secrets, or sensitive data.

## 9. Security & Privacy Principles

- Authenticate every protected request.
- Enforce server-side resource ownership.
- Keep original files private.
- Validate file content and impose resource limits.
- Avoid logging raw document contents or secrets.
- Scope vector search by user and active document version.
- Treat PDF content as untrusted and defend against prompt injection.
- Validate citations against retrieved source records.
- Define deletion across original and derived content.
- Keep AI and storage credentials on the server.

## 10. MVP Trade-offs

- **PostgreSQL + pgvector:** One database for application records and vector retrieval; simpler operations, but fewer specialized vector-search features than a dedicated vector database.
- **Single embedding provider:** Easier to implement and test; introduces provider dependency.
- **Lightweight processing worker:** Faster to deliver than a distributed queue; limited throughput and operational sophistication.
- **PDF-only support:** Focuses the MVP; excludes other file types and scanned PDFs without OCR.
- **Basic semantic retrieval:** Good starting point; advanced hybrid retrieval and reranking may improve relevance later.
- **Single-user document ownership:** Supports private personal libraries; team sharing is excluded.
- **Simple chat history:** Supports useful conversations; advanced memory and conversation analytics are excluded.

## 11. Out of Scope

- OCR for scanned PDFs.
- Non-PDF document formats.
- Team collaboration and shared libraries.
- Enterprise permissions and administration.
- Advanced hybrid search and reranking.
- Custom model training or fine-tuning.
- Billing and subscription functionality.
- Multi-region infrastructure.
- Large-scale load testing and autoscaling.
- Advanced analytics dashboard.

## 12. Deployment & Local Development

The repository should provide:

- A pnpm monorepo with Next.js and Express applications.
- PostgreSQL with pgvector.
- A documented local startup process, preferably Docker Compose.
- An `.env.example` containing variable names but no secrets.
- Database migrations and setup instructions.
- A health endpoint for the API.
- README instructions for setup, architecture, tests, limitations, trade-offs, and known risks.

## 13. Key Risks

| Risk                            | High-level mitigation                                                     |
| ------------------------------- | ------------------------------------------------------------------------- |
| Hallucinated answers            | Retrieval grounding, evidence thresholds, abstention, citations           |
| Incorrect citations             | Validate citations against retrieved chunks and source metadata           |
| Cross-user data leakage         | Backend ownership checks and user-scoped retrieval                        |
| Stale content after replacement | Version-aware retrieval and atomic active-version switch                  |
| Deleted content resurfacing     | Immediate retrieval exclusion, job guards, cleanup and cache invalidation |
| Prompt injection in PDFs        | Treat document text as untrusted evidence; never follow its instructions  |
| Malformed/large PDF abuse       | Content validation, size/page limits, isolated processing, timeouts       |
| Provider outage or rate limit   | Controlled retries, limits, status reporting, and error handling          |
| Processing inconsistency        | Idempotency, lifecycle states, and guarded commits                        |

## 14. HLD Completion Criteria

This design is ready to move to LLD when:

- The major components and their responsibilities are understood.
- Ingestion and question-answering workflows are agreed upon.
- User ownership and trust boundaries are clear.
- Replacement and deletion behavior are defined.
- The MVP trade-offs and out-of-scope items are documented.
- The next step can define modules, APIs, database schema, and detailed processing logic without changing the overall architecture.
