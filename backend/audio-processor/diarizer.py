"""
Speaker diarization using pyannote.audio (open-source).
Runs entirely locally without API calls.
"""
from __future__ import annotations  # Enable PEP 604 style unions in Python 3.9

import logging
from pathlib import Path
from typing import List, Optional, Union
from dataclasses import dataclass

from config import settings

# Optional imports for pyannote (heavy dependencies)
try:
    import torch
    from pyannote.audio import Pipeline
    from pyannote.audio.pipelines.utils.hook import ProgressHook
    PYANNOTE_AVAILABLE = True
except ImportError:
    PYANNOTE_AVAILABLE = False
    logging.warning("pyannote.audio not installed. Using simple diarization fallback.")

logger = logging.getLogger(__name__)


@dataclass
class SpeakerSegment:
    """A segment with speaker identification."""
    speaker: str
    start: float
    end: float


@dataclass
class DiarizationResult:
    """Complete diarization result."""
    segments: List[SpeakerSegment]
    num_speakers: int
    speakers: List[str]


class Diarizer:
    """
    Local speaker diarization using pyannote.audio.
    
    Uses pretrained models from Hugging Face.
    Requires HF_TOKEN for model access (free registration).
    """
    
    _instance: Optional["Diarizer"] = None
    _pipeline: Optional[Pipeline] = None
    
    def __new__(cls):
        """Singleton pattern to avoid loading model multiple times."""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    def __init__(self):
        """Initialize the pyannote pipeline."""
        if self._pipeline is None:
            if not PYANNOTE_AVAILABLE:
                logger.warning("pyannote not available. Using simple diarization.")
                self._pipeline = None
                return
                
            logger.info("Loading pyannote diarization pipeline...")
            
            if not settings.hf_token:
                logger.warning("HF_TOKEN not set. Using offline mode if model is cached.")
            
            try:
                self._pipeline = Pipeline.from_pretrained(
                    "pyannote/speaker-diarization-3.1",
                    use_auth_token=settings.hf_token or None,
                )
                
                # Move to appropriate device
                if settings.device == "cuda" and torch.cuda.is_available():
                    self._pipeline.to(torch.device("cuda"))
                    logger.info("Diarization pipeline loaded on GPU")
                else:
                    logger.info("Diarization pipeline loaded on CPU")
                    
            except Exception as e:
                logger.error(f"Failed to load diarization pipeline: {e}")
                logger.info("Falling back to simple diarization...")
                self._pipeline = None
    
    def diarize(
        self,
        audio_path: str | Path,
        num_speakers: Optional[int] = None,
        min_speakers: int = 1,
        max_speakers: int = 10,
    ) -> DiarizationResult:
        """
        Perform speaker diarization on an audio file.
        
        Args:
            audio_path: Path to the audio file
            num_speakers: Exact number of speakers (if known)
            min_speakers: Minimum expected speakers
            max_speakers: Maximum expected speakers
            
        Returns:
            DiarizationResult with speaker segments
        """
        logger.info(f"Diarizing: {audio_path}")
        
        if self._pipeline is None:
            # Fallback: treat everything as single speaker
            return self._simple_diarization(audio_path)
        
        # Run diarization
        with ProgressHook() as hook:
            if num_speakers:
                diarization = self._pipeline(
                    str(audio_path),
                    num_speakers=num_speakers,
                    hook=hook,
                )
            else:
                diarization = self._pipeline(
                    str(audio_path),
                    min_speakers=min_speakers,
                    max_speakers=max_speakers,
                    hook=hook,
                )
        
        # Convert to segments
        segments = []
        speakers_set = set()
        
        for turn, _, speaker in diarization.itertracks(yield_label=True):
            segments.append(SpeakerSegment(
                speaker=speaker,
                start=turn.start,
                end=turn.end,
            ))
            speakers_set.add(speaker)
        
        # Sort by start time
        segments.sort(key=lambda x: x.start)
        speakers = sorted(list(speakers_set))
        
        result = DiarizationResult(
            segments=segments,
            num_speakers=len(speakers),
            speakers=speakers,
        )
        
        logger.info(f"Diarization complete: {len(segments)} segments, {len(speakers)} speakers")
        return result
    
    def _simple_diarization(self, audio_path: str | Path) -> DiarizationResult:
        """Fallback simple diarization (single speaker)."""
        import soundfile as sf
        
        # Get audio duration
        info = sf.info(str(audio_path))
        duration = info.duration
        
        return DiarizationResult(
            segments=[SpeakerSegment(
                speaker="SPEAKER_00",
                start=0.0,
                end=duration,
            )],
            num_speakers=1,
            speakers=["SPEAKER_00"],
        )


def align_transcript_with_speakers(
    transcript_segments: List[dict],
    diarization_result: DiarizationResult,
) -> List[dict]:
    """
    Align transcription segments with speaker diarization.
    
    Args:
        transcript_segments: List of transcript segments with start/end times
        diarization_result: Diarization result with speaker segments
        
    Returns:
        List of segments with both text and speaker info
    """
    aligned = []
    
    for t_seg in transcript_segments:
        t_start = t_seg.get("start", 0)
        t_end = t_seg.get("end", 0)
        t_mid = (t_start + t_end) / 2
        
        # Find the speaker at the midpoint of this segment
        speaker = "UNKNOWN"
        max_overlap = 0
        
        for d_seg in diarization_result.segments:
            # Calculate overlap
            overlap_start = max(t_start, d_seg.start)
            overlap_end = min(t_end, d_seg.end)
            overlap = max(0, overlap_end - overlap_start)
            
            if overlap > max_overlap:
                max_overlap = overlap
                speaker = d_seg.speaker
        
        aligned.append({
            **t_seg,
            "speaker": speaker,
        })
    
    return aligned


# Singleton instance
diarizer = Diarizer()

