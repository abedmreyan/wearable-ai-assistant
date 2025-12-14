"""
Transcription using faster-whisper (open-source Whisper implementation).
Runs entirely locally without API calls.
"""
from __future__ import annotations  # Enable PEP 604 style unions in Python 3.9

import logging
from pathlib import Path
from typing import List, Optional, Union
from dataclasses import dataclass
from faster_whisper import WhisperModel

from config import settings

logger = logging.getLogger(__name__)


@dataclass
class TranscriptSegment:
    """A segment of transcribed audio."""
    start: float
    end: float
    text: str
    confidence: float


@dataclass 
class TranscriptionResult:
    """Complete transcription result."""
    text: str
    segments: List[TranscriptSegment]
    language: str
    duration: float


class Transcriber:
    """
    Local transcription using faster-whisper.
    
    Uses CTranslate2 for efficient inference on CPU/GPU.
    No API calls - runs entirely on local hardware.
    """
    
    _instance: Optional["Transcriber"] = None
    _model: Optional[WhisperModel] = None
    
    def __new__(cls):
        """Singleton pattern to avoid loading model multiple times."""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        """Initialize the Whisper model."""
        if self._model is None:
            logger.info(f"Loading Whisper model: {settings.whisper_model}")
            logger.info(f"Device: {settings.device}, Compute type: {settings.compute_type}")
            
            self._model = WhisperModel(
                settings.whisper_model,
                device=settings.device,
                compute_type=settings.compute_type,
            )
            logger.info("Whisper model loaded successfully")
    
    def transcribe(
        self,
        audio_path: str | Path,
        language: Optional[str] = None,
    ) -> TranscriptionResult:
        """
        Transcribe an audio file.
        
        Args:
            audio_path: Path to the audio file
            language: Optional language code (auto-detect if None)
            
        Returns:
            TranscriptionResult with full text and segments
        """
        logger.info(f"Transcribing: {audio_path}")
        
        segments, info = self._model.transcribe(
            str(audio_path),
            language=language,
            beam_size=5,
            vad_filter=True,  # Filter out non-speech
            vad_parameters=dict(
                min_silence_duration_ms=500,
                speech_pad_ms=400,
            ),
        )
        
        # Convert generator to list and build result
        segment_list = []
        full_text_parts = []
        
        for segment in segments:
            segment_list.append(TranscriptSegment(
                start=segment.start,
                end=segment.end,
                text=segment.text.strip(),
                confidence=segment.avg_logprob,
            ))
            full_text_parts.append(segment.text.strip())
        
        result = TranscriptionResult(
            text=" ".join(full_text_parts),
            segments=segment_list,
            language=info.language,
            duration=info.duration,
        )
        
        logger.info(f"Transcription complete: {len(segment_list)} segments, {info.duration:.1f}s")
        return result
    
    def transcribe_with_timestamps(
        self,
        audio_path: str | Path,
    ) -> List[dict]:
        """
        Transcribe with word-level timestamps for diarization alignment.
        
        Returns list of words with start/end times.
        """
        segments, _ = self._model.transcribe(
            str(audio_path),
            word_timestamps=True,
            beam_size=5,
        )
        
        words = []
        for segment in segments:
            if segment.words:
                for word in segment.words:
                    words.append({
                        "word": word.word.strip(),
                        "start": word.start,
                        "end": word.end,
                        "confidence": word.probability,
                    })
        
        return words


# Singleton instance
transcriber = Transcriber()

