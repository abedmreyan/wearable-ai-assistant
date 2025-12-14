#!/bin/bash
# Wearable AI Audio Processor - Quick Start Script

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}================================${NC}"
echo -e "${BLUE}  Wearable AI Audio Processor   ${NC}"
echo -e "${BLUE}================================${NC}"
echo

# Check Python
if ! command -v python3 &> /dev/null; then
    echo "Python 3 is required but not installed."
    exit 1
fi

# Create venv if needed
if [ ! -d "venv" ]; then
    echo -e "${YELLOW}Creating virtual environment...${NC}"
    python3 -m venv venv
fi

# Activate venv
source venv/bin/activate

# Install dependencies if needed
if [ ! -f "venv/.installed" ]; then
    echo -e "${YELLOW}Installing dependencies...${NC}"
    pip install -U pip
    pip install faster-whisper httpx fastapi uvicorn python-multipart pydantic pydantic-settings soundfile
    touch venv/.installed
fi

# Check .env file
if [ ! -f ".env" ]; then
    echo -e "${YELLOW}Creating .env file from template...${NC}"
    cp env.template .env
    echo -e "${YELLOW}⚠️  Edit .env to add your DeepSeek API key${NC}"
fi

# Get local IP address
if [[ "$OSTYPE" == "darwin"* ]]; then
    LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "localhost")
elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    LOCAL_IP=$(hostname -I | awk '{print $1}')
else
    LOCAL_IP="localhost"
fi

echo
echo -e "${GREEN}Starting server...${NC}"
echo
echo -e "Local URL:   ${GREEN}http://localhost:8000${NC}"
echo -e "Network URL: ${GREEN}http://${LOCAL_IP}:8000${NC}"
echo
echo -e "For ESP32, set BACKEND_URL to: ${YELLOW}http://${LOCAL_IP}:8000${NC}"
echo
echo -e "API Docs: http://localhost:8000/docs"
echo
echo "Press Ctrl+C to stop"
echo

# Start server
python -m uvicorn main:app --host 0.0.0.0 --port 8000

