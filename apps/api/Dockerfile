FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.12 /uv /usr/local/bin/uv
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

# Voices for /speak (Piper; decision 0016). Tamil: CC-BY-4.0, AI4Bharat Rasa data.
ADD https://huggingface.co/tinisoft/piper-ta_IN-rasa_female-medium/resolve/main/ta_IN-rasa_female-medium.onnx \
    https://huggingface.co/tinisoft/piper-ta_IN-rasa_female-medium/resolve/main/ta_IN-rasa_female-medium.onnx.json \
    /app/voices/
# Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati: rhasspy/piper-voices (see each MODEL_CARD).
ARG PV=https://huggingface.co/rhasspy/piper-voices/resolve/main
ADD $PV/te/te_IN/maya/medium/te_IN-maya-medium.onnx \
    $PV/te/te_IN/maya/medium/te_IN-maya-medium.onnx.json \
    $PV/kn/kn_IN/google/medium/kn_IN-google-medium.onnx \
    $PV/kn/kn_IN/google/medium/kn_IN-google-medium.onnx.json \
    $PV/ml/ml_IN/meera/medium/ml_IN-meera-medium.onnx \
    $PV/ml/ml_IN/meera/medium/ml_IN-meera-medium.onnx.json \
    $PV/bn/bn_BD/google/medium/bn_BD-google-medium.onnx \
    $PV/bn/bn_BD/google/medium/bn_BD-google-medium.onnx.json \
    $PV/mr/mr_IN/google/medium/mr_IN-google-medium.onnx \
    $PV/mr/mr_IN/google/medium/mr_IN-google-medium.onnx.json \
    $PV/gu/gu_IN/google/medium/gu_IN-google-medium.onnx \
    $PV/gu/gu_IN/google/medium/gu_IN-google-medium.onnx.json \
    /app/voices/

COPY app ./app
ENV PATH="/app/.venv/bin:$PATH" VOICES_DIR=/app/voices
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
