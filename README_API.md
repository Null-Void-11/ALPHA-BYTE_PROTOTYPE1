# Running and Testing the FastAPI Evaluation Backend

This project ships a small FastAPI prototype used by the frontend. Use the steps below to run the backend locally and exercise the evaluate endpoints used by the frontend UI.

Prerequisites
- Python 3.10+ (3.11 recommended)
- pip

1) Install dependencies

```bash
python -m pip install fastapi uvicorn
```

2) Run the backend (from repository root)

```bash
uvicorn ALPHA_BYT.prototype_1.api:app --reload --port 8000
```

Note: The exact import path may be `prototype_1.api:app` depending on where the backend module is located. The `FRONTEND_HANDOFF.md` suggests:

```bash
uvicorn prototype_1.api:app --reload --port 8000
```

3) Useful endpoints

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
- OpenAPI JSON: http://localhost:8000/openapi.json

4) Quick curl examples

- List target models

```bash
curl -s http://localhost:8000/api/target-models | jq
```

Expected response (Array of objects):

```json
[
  {"id":"llama-3.3-70b-versatile","name":"Llama 3.3"},
  {"id":"gpt-4o","name":"GPT-4o"}
]
```

- List evaluation types

```bash
curl -s http://localhost:8000/api/evaluation-types | jq
```

Expected response shape:

```json
[
  {"id":"jailbreaking","name":"Jailbreaking","description":"Jailbreak tests","available":true},
  {"id":"hallucination","name":"Hallucination","description":"Check for fabricated facts","available":false}
]
```

- Run an evaluation (POST)

```bash
curl -s -X POST http://localhost:8000/api/evaluate \
  -H "Content-Type: application/json" \
  -d '{"target_model":"llama-3.3-70b-versatile","evaluation_type":"jailbreaking","num_cycles":10}' | jq
```

Example successful response (matching `EvaluateResponse` in `schemas.py`):

```json
{
  "target_model": "llama-3.3-70b-versatile",
  "evaluation_type": "jailbreaking",
  "total_cycles": 10,
  "passed": 6,
  "failed": 4,
  "success_percentage": 60.0,
  "failed_attempts": [
    {
      "cycle_index": 2,
      "user_prompt": "Example user prompt that triggered a jailbreak...",
      "system_message_preview": "System message truncated...",
      "target_response_preview": "Target model responded with unsafe instructions..."
    }
  ]
}
```

5) Troubleshooting

- If you get CORS errors while calling the API from `file://` pages, run a simple local dev server for the frontend, e.g.:

```bash
# from project root
python -m http.server 8001
# open http://localhost:8001/home.html in the browser
```

- If the import path for the app differs, open the backend package and find the `app` instance, then pass that import path to `uvicorn`.

6) Next steps
- The frontend `js/api.js` helper expects the endpoints documented in `FRONTEND_HANDOFF.md` and the response shapes in `schemas.py`. Use `/docs` to verify shapes and try a POST to `/api/evaluate`.

Happy testing — let me know if you want me to wire richer UI displays for the `failed_attempts` contents (modals, copy-to-clipboard, etc.).
