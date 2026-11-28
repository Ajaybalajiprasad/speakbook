from fastapi import FastAPI

app = FastAPI(title="SpeakBook API")


@app.get("/api/v1/health")
def health() -> dict:
    return {"success": True, "data": {"status": "ok"}}
