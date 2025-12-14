"""
Wearable AI Audio Processor API

Local audio processing using open-source models:
- Transcription: faster-whisper (Whisper)
- Diarization: pyannote.audio
- Summarization: DeepSeek API (non-continuous only)
"""
import os
import uuid
import logging
import tempfile
from pathlib import Path
from datetime import datetime
from typing import Optional

from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from config import settings
from transcriber import transcriber, TranscriptionResult
from diarizer import diarizer, align_transcript_with_speakers, DiarizationResult
from summarizer import summarizer

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

# FastAPI app
app = FastAPI(
    title="Wearable AI Audio Processor",
    description="Local audio processing with open-source models",
    version="1.0.0",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============== Models ==============

class ProcessingResult(BaseModel):
    """Complete audio processing result."""
    id: str
    timestamp: str
    duration: float
    language: str
    transcript: str
    segments: list
    speakers: list
    num_speakers: int
    summary: Optional[dict] = None


class HealthCheck(BaseModel):
    """Health check response."""
    status: str
    whisper_model: str
    device: str
    version: str


# ============== Endpoints ==============

@app.get("/health", response_model=HealthCheck)
async def health_check():
    """Check service health and model status."""
    return HealthCheck(
        status="healthy",
        whisper_model=settings.whisper_model,
        device=settings.device,
        version="1.0.0",
    )


@app.post("/process", response_model=ProcessingResult)
async def process_audio(
    file: UploadFile = File(...),
    language: Optional[str] = None,
    num_speakers: Optional[int] = None,
    generate_summary: bool = True,
):
    """
    Process an audio file: transcribe, diarize, and summarize.
    
    - **file**: Audio file (WAV, MP3, etc.)
    - **language**: Optional language code (auto-detect if not provided)
    - **num_speakers**: Optional known number of speakers
    - **generate_summary**: Whether to generate AI summary (uses DeepSeek API)
    
    Returns complete processing result with transcript, speakers, and summary.
    """
    # Validate file
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    # Save uploaded file temporarily
    suffix = Path(file.filename).suffix or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name
    
    try:
        logger.info(f"Processing audio: {file.filename} ({len(content)} bytes)")
        
        # Step 1: Transcription (local, no API)
        logger.info("Step 1: Transcribing with Whisper...")
        transcript_result = transcriber.transcribe(tmp_path, language=language)
        
        # Step 2: Diarization (local, no API)
        logger.info("Step 2: Diarizing with pyannote...")
        diarization_result = diarizer.diarize(
            tmp_path,
            num_speakers=num_speakers,
        )
        
        # Step 3: Align transcript with speakers
        logger.info("Step 3: Aligning transcript with speakers...")
        transcript_segments = [
            {
                "start": seg.start,
                "end": seg.end,
                "text": seg.text,
                "confidence": seg.confidence,
            }
            for seg in transcript_result.segments
        ]
        aligned_segments = align_transcript_with_speakers(
            transcript_segments,
            diarization_result,
        )
        
        # Step 4: Summarization (API call to DeepSeek)
        summary_dict = None
        if generate_summary and transcript_result.text:
            logger.info("Step 4: Generating summary with DeepSeek...")
            summary = await summarizer.summarize(transcript_result.text)
            summary_dict = {
                "brief": summary.brief,
                "detailed": summary.detailed,
                "key_points": summary.key_points,
                "action_items": summary.action_items,
                "topics": summary.topics,
            }
        
        # Build result
        result = ProcessingResult(
            id=str(uuid.uuid4()),
            timestamp=datetime.utcnow().isoformat(),
            duration=transcript_result.duration,
            language=transcript_result.language,
            transcript=transcript_result.text,
            segments=aligned_segments,
            speakers=diarization_result.speakers,
            num_speakers=diarization_result.num_speakers,
            summary=summary_dict,
        )
        
        logger.info(f"Processing complete: {result.id}")
        return result
        
    finally:
        # Cleanup temp file
        os.unlink(tmp_path)


@app.post("/transcribe")
async def transcribe_only(
    file: UploadFile = File(...),
    language: Optional[str] = None,
):
    """
    Transcribe audio only (no diarization or summary).
    Faster for simple transcription needs.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    suffix = Path(file.filename).suffix or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name
    
    try:
        result = transcriber.transcribe(tmp_path, language=language)
        
        return {
            "transcript": result.text,
            "language": result.language,
            "duration": result.duration,
            "segments": [
                {
                    "start": seg.start,
                    "end": seg.end,
                    "text": seg.text,
                }
                for seg in result.segments
            ],
        }
    finally:
        os.unlink(tmp_path)


@app.post("/diarize")
async def diarize_only(
    file: UploadFile = File(...),
    num_speakers: Optional[int] = None,
):
    """
    Diarize audio only (speaker segmentation without transcription).
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    suffix = Path(file.filename).suffix or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name
    
    try:
        result = diarizer.diarize(tmp_path, num_speakers=num_speakers)
        
        return {
            "num_speakers": result.num_speakers,
            "speakers": result.speakers,
            "segments": [
                {
                    "speaker": seg.speaker,
                    "start": seg.start,
                    "end": seg.end,
                }
                for seg in result.segments
            ],
        }
    finally:
        os.unlink(tmp_path)


@app.post("/summarize")
async def summarize_text(text: str):
    """
    Summarize text using DeepSeek API.
    Use this for previously transcribed content.
    """
    if not text.strip():
        raise HTTPException(status_code=400, detail="No text provided")
    
    summary = await summarizer.summarize(text)
    
    return {
        "brief": summary.brief,
        "detailed": summary.detailed,
        "key_points": summary.key_points,
        "action_items": summary.action_items,
        "topics": summary.topics,
    }


# ============== Startup ==============

@app.on_event("startup")
async def startup_event():
    """Initialize models on startup."""
    logger.info("=" * 50)
    logger.info("Wearable AI Audio Processor Starting")
    logger.info("=" * 50)
    logger.info(f"Whisper Model: {settings.whisper_model}")
    logger.info(f"Device: {settings.device}")
    logger.info(f"Compute Type: {settings.compute_type}")
    logger.info(f"DeepSeek API: {'Configured' if settings.deepseek_api_key else 'Not configured'}")
    logger.info("=" * 50)
    
    # Pre-load models (singleton pattern handles this)
    _ = transcriber
    _ = diarizer


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=True,
    )

